import { contactForViewer } from "./circle-view";
import { gameActionState, parseLookingFor, visibleBoardPosts } from "./game-status";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { MEMBER_ROLES, profileNames, requireRole, tickGroupOffers, type Role } from "./access.server";
import { awayGamesForTeam, ensureFreshSchedule, syncTeamGames, syncTeams } from "./schedule.server";
import { requestOrigin } from "./origin.server";
import { groupMembers, notify } from "./notifications.server";
import { colorsFromRow, type TeamColors } from "./team-colors";
import { homeDraftCards } from "./home-drafts";
import { seatLine } from "./seat-line";
import { splitDues, currentSeason, SPORTS, balancedAssign, draftOrder, randomAssign, groupPeopleSchema, splitRosterReady, assignmentReady, prefsEditable, canEditPreferences, validPlannedSize, scheduledDraftDue, draftScheduleAlert, type AssignGame, type Preference, type Sport } from "./rules";

const uuid = z.string().uuid();
export type PlanType = "full" | "subset";
export type AssignMethod = "manual" | "auto" | "draft" | "random";

function code() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
}

function scheduleError(e: unknown): string {
  const m = e instanceof Error ? e.message : "";
  if (m === "SCHEDULE_NOT_CONFIGURED") return "The schedule service isn't connected yet.";
  if (m === "SCHEDULE_PLAN") return "This season's teams aren't available on the current schedule plan yet.";
  return "Couldn't reach the schedule service. Try again in a bit.";
}

/** Answers lock the moment an admin starts handing games out, so the split uses one stable set. */
async function requireAssignmentStarted(groupId: string) {
  const { data } = await db.from("groups").select("assign_started_at").eq("id", groupId).single();
  if (!data?.assign_started_at) throw new Error("Start assignment in the Preferences tab before handing games out");
}

/** Throws if the admin hasn't opened the split yet, or the members haven't finished answering. */
async function requireAnswersLocked(groupId: string) {
  const { data: g } = await db.from("groups").select("assign_started_at, pref_deadline").eq("id", groupId).single();
  if (!g) throw new Error("Group not found");
  if (g.assign_started_at) return;
  const { data: members } = await db.from("group_members").select("share_weight, prefs_submitted_at").eq("group_id", groupId);
  const submitted = (members ?? []).filter((m) => Number(m.share_weight) > 0).map((m) => !!m.prefs_submitted_at);
  if (!assignmentReady(submitted, g.pref_deadline)) {
    throw new Error(submitted.length ? "Wait for everyone to finish answering, or set an answer deadline that has passed" : "Nobody has a share in this group yet");
  }
  const { error } = await db.from("groups").update({ assign_started_at: new Date().toISOString() }).eq("id", groupId);
  if (error) throw new Error("Couldn't start handing games out");
}

async function groupListForUser(userId: string) {
  const { data: roleRows, error } = await db
    .from("group_roles")
    .select("group_id, role, groups(id, name, season, assign_method, draft_scheduled_at, draft_start_error, teams(name, logo, code, league_id, primary_color, secondary_color, pill_border_color, pill_background_color, pill_text_color), packages(section, row_label))")
    .eq("user_id", userId);
  if (error) throw new Error("Couldn't load your groups");
  type Listed = { id: string; name: string; season: string; assignMethod: AssignMethod; draftScheduledAt: string | null; draftStartError: string | null; team: string | null; logo: string | null; leagueId: number | null; colors: TeamColors | null; section: string | null; row: string | null; roles: Role[] };
  const groupsMap = new Map<string, Listed>();
  for (const r of roleRows ?? []) {
    const g = r.groups as unknown as {
      id: string; name: string; season: string; assign_method: AssignMethod; draft_scheduled_at: string | null; draft_start_error: string | null;
      teams: { name: string; logo: string | null; code: string | null; league_id: number | null; primary_color: string | null; secondary_color: string | null; pill_border_color: string | null; pill_background_color: string | null; pill_text_color: string | null } | null;
      packages: { section: string; row_label: string } | { section: string; row_label: string }[] | null;
    };
    const pkg = Array.isArray(g.packages) ? g.packages[0] : g.packages;
    const cur = groupsMap.get(r.group_id) ?? {
      id: g.id, name: g.name, season: g.season, assignMethod: g.assign_method, draftScheduledAt: g.draft_scheduled_at, draftStartError: g.draft_start_error,
      team: g.teams?.name ?? null, logo: g.teams?.logo ?? null, leagueId: g.teams?.league_id ?? null, colors: colorsFromRow(g.teams), section: pkg?.section || null, row: pkg?.row_label || null, roles: [],
    };
    cur.roles.push(r.role as Role);
    groupsMap.set(r.group_id, cur);
  }
  return [...groupsMap.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Season dues each group still expects from this person (dues minus recorded dues payments). */
async function duesOwedForUser(userId: string, groupIds?: string[]) {
  let q = db.from("group_members").select("group_id, dues_cents, groups(name)").eq("user_id", userId).gt("dues_cents", 0);
  if (groupIds) q = q.in("group_id", groupIds);
  const { data: rows } = await q;
  if (!rows?.length) return [];
  const { data: paid } = await db
    .from("ledger_entries")
    .select("group_id, amount_cents")
    .eq("from_user", userId)
    .eq("reason", "dues")
    .in("group_id", rows.map((r) => r.group_id));
  return rows
    .map((r) => {
      const paidCents = (paid ?? []).filter((p) => p.group_id === r.group_id).reduce((a, p) => a + p.amount_cents, 0);
      return { groupId: r.group_id, groupName: (r.groups as unknown as { name: string } | null)?.name ?? "Group", owedCents: r.dues_cents - paidCents };
    })
    .filter((r) => r.owedCents > 0);
}

export const getGroups = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => groupListForUser(context.userId));

/** Home screen: groups, my upcoming seats, offers to me, and handoff steps waiting on me. */
export const getHome = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => {
    const me = context.userId;
    const groups = await groupListForUser(me);
    const groupIds = groups.map((g) => g.id);
    // Offer clock checks run alongside Home's reads instead of in front of them.
    const tickP = context.emulating ? Promise.resolve() : tickGroupOffers(groupIds, requestOrigin());

    const draftsNow = Date.now();
    const draftGroups = groups.filter((group) => group.roles.some((role) => MEMBER_ROLES.includes(role)));
    const draftGroupIds = draftGroups.map((group) => group.id);
    const readDraftStatuses = async () => draftGroupIds.length
      ? (await db.from("drafts").select("group_id, status").in("group_id", draftGroupIds)).data ?? []
      : [];
    let draftRows = await readDraftStatuses();
    let draftStatus = new Map(draftRows.map((draft) => [draft.group_id, draft.status]));
    const needsStartCheck = draftGroups.some((group) => {
      const status = draftStatus.get(group.id);
      return group.assignMethod === "draft" && status !== "open" && status !== "complete" && scheduledDraftDue(group.draftScheduledAt, draftsNow);
    });
    if (needsStartCheck && !context.emulating) {
      await db.rpc("tick_scheduled_drafts");
      draftRows = await readDraftStatuses();
      draftStatus = new Map(draftRows.map((draft) => [draft.group_id, draft.status]));
    }
    const drafts = homeDraftCards(draftGroups.map((group) => ({
      groupId: group.id,
      groupName: group.name,
      teamName: group.team,
      leagueId: group.leagueId,
      colors: group.colors,
      assignMethod: group.assignMethod,
      scheduledAt: group.draftScheduledAt,
      draftStatus: draftStatus.get(group.id) ?? null,
    })), draftsNow);

    const nowIso = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
    const { data: holdings } = await db
      .from("seat_holdings")
      .select("group_id, seat, team_game_id, team_games!inner(id, starts_at, opponent_name, opponent_logo, moved_at, status)")
      .eq("holder_id", me)
      .gte("team_games.starts_at", nowIso);
    const gamesMap = new Map<string, { groupId: string; gameId: string; startsAt: string; opponent: string; logo: string | null; moved: boolean; seats: string[] }>();
    for (const h of holdings ?? []) {
      const g = h.team_games as unknown as { id: string; starts_at: string; opponent_name: string; opponent_logo: string | null; moved_at: string | null };
      const key = `${h.group_id}:${g.id}`;
      const cur = gamesMap.get(key) ?? { groupId: h.group_id, gameId: g.id, startsAt: g.starts_at, opponent: g.opponent_name, logo: g.opponent_logo, moved: !!g.moved_at, seats: [] };
      cur.seats.push(h.seat);
      gamesMap.set(key, cur);
    }
    const byGroup = new Map(groups.map((g) => [g.id, g]));
    const oppNames = [...new Set([...gamesMap.values()].map((g) => g.opponent))];
    const { data: oppRows } = oppNames.length
      ? await db.from("teams").select("name, league_id, code, primary_color, secondary_color, pill_border_color, pill_background_color, pill_text_color").in("name", oppNames)
      : { data: [] };
    const oppColors = new Map((oppRows ?? []).map((t) => [`${t.league_id}:${t.name}`, colorsFromRow(t)]));
    const [{ data: myOpenOffers }, { data: myPosts }, { data: mySwapItems }] = await Promise.all([
      db.from("offers").select("team_game_id, holder_id, status, group_id").eq("holder_id", me).eq("status", "open"),
      db.from("trade_posts").select("team_game_id, user_id, group_id").eq("user_id", me).eq("status", "open"),
      db.from("trade_items").select("team_game_id, holder_id, trades!inner(group_id, status)").eq("holder_id", me).eq("trades.status", "pending"),
    ]);
    const actionOf = (groupId: string, gameId: string) => gameActionState({
      gameId,
      holderId: me,
      offers: (myOpenOffers ?? []).filter((o) => o.group_id === groupId),
      posts: (myPosts ?? []).filter((p) => p.group_id === groupId).map((p) => ({ gameId: p.team_game_id, userId: p.user_id })),
      swaps: (mySwapItems ?? []).filter((i) => (i.trades as unknown as { group_id: string }).group_id === groupId).map((i) => ({ gameId: i.team_game_id, holderId: i.holder_id })),
    });
    const { data: friendGiven } = await db.from("handoffs").select("offer_id, friend_name, offers(group_id, team_game_id)").eq("seller_id", me).eq("given_to_friend", true).neq("status", "lapsed");
    const myGames = [...gamesMap.values()]
      .map((g) => {
        const grp = byGroup.get(g.groupId);
        return {
          ...g,
          action: actionOf(g.groupId, g.gameId),
          givenToFriend: (friendGiven ?? []).find((h) => h.offers?.group_id === g.groupId && h.offers?.team_game_id === g.gameId)?.friend_name ?? null,
          groupName: grp?.name ?? "",
          homeName: grp?.team ?? "",
          leagueId: grp?.leagueId ?? null,
          homeColors: grp?.colors ?? null,
          awayColors: oppColors.get(`${grp?.leagueId}:${g.opponent}`) ?? null,
        };
      })
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    const { data: pkgRows } = groupIds.length
      ? await db.from("packages").select("group_id, section, row_label, extras").in("group_id", groupIds)
      : { data: [] as { group_id: string; section: string; row_label: string; extras: string }[] };
    const pkgByGroup = new Map((pkgRows ?? []).map((p) => [p.group_id, { section: p.section, row: p.row_label, extras: p.extras }]));
    const seatsFor = (groupId: string, seats: string[]) => seatLine(pkgByGroup.get(groupId), seats);
    const { data: tierRows } = await db.from("offer_tiers").select("offer_id, opened_at").contains("user_ids", [me]);
    const offerIds = [...new Set((tierRows ?? []).map((t) => t.offer_id))];
    let offersToMe: { id: string; groupId: string; opponent: string; startsAt: string; seats: number; seatLine: string; priceCents: number; holder: string; claimed: boolean }[] = [];
    if (offerIds.length) {
      const { data: offers } = await db
        .from("offers")
        .select("id, group_id, current_tier, seats, price_cents, holder_id, team_games(starts_at, opponent_name), claims(user_id)")
        .in("id", offerIds)
        .eq("status", "open");
      const names = await profileNames((offers ?? []).map((o) => o.holder_id));
      offersToMe = (offers ?? [])
        .filter((o) => (tierRows ?? []).some((t) => t.offer_id === o.id && t.opened_at !== null))
        .map((o) => {
          const g = o.team_games as unknown as { starts_at: string; opponent_name: string };
          return {
            id: o.id,
            groupId: o.group_id,
            opponent: g.opponent_name,
            startsAt: g.starts_at,
            seats: o.seats.length,
            seatLine: seatsFor(o.group_id, o.seats),
            priceCents: o.price_cents,
            holder: names.get(o.holder_id)?.name ?? "",
            claimed: (o.claims as { user_id: string }[]).some((c) => c.user_id === me),
          };
        })
        .filter((o) => new Date(o.startsAt).getTime() > Date.now());
    }

    const { data: hs } = await db
      .from("handoffs")
      .select("id, offer_id, group_id, status, buyer_id, seller_id, sender_id, given_to_friend, amount_cents, pay_deadline, offers(seats, team_games(starts_at, opponent_name))")
      .or(`buyer_id.eq.${me},seller_id.eq.${me},sender_id.eq.${me}`)
      .not("status", "in", "(complete,lapsed)");
    const tasks = (hs ?? []).filter((h) => !h.given_to_friend || h.seller_id === me).map((h) => {
      const offer = h.offers as unknown as { seats: string[]; team_games: { starts_at: string; opponent_name: string } };
      const g = offer.team_games;
      const need =
        (h.status === "awaiting_payment" && h.buyer_id === me && "Pay for your tickets") ||
        (h.status === "payment_sent" && h.seller_id === me && "Confirm you got paid") ||
        (h.status === "awaiting_transfer" && h.sender_id === me && "Send the tickets") ||
        (h.status === "transferred" && h.buyer_id === me && "Accept your tickets") ||
        null;
      return { id: h.id, offerId: h.offer_id, groupId: h.group_id, seatLine: seatsFor(h.group_id, offer.seats), opponent: g.opponent_name, startsAt: g.starts_at, need, status: h.status };
    });

    const { data: myOffers } = await db
      .from("offers")
      .select("id, group_id, status, seats, team_games(starts_at, opponent_name), claims(id)")
      .eq("holder_id", me)
      .in("status", ["open", "awarded"]);
    const { data: pendingTrades } = await db
      .from("trades")
      .select("id, group_id, proposer_id, recipient_id, created_at, cash_cents, trade_items(holder_id, team_games(starts_at, opponent_name))")
      .or(`recipient_id.eq.${me},proposer_id.eq.${me}`)
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    const tradeNames = await profileNames([
      ...new Set((pendingTrades ?? []).flatMap((t) => [t.proposer_id, t.recipient_id])),
    ]);

    await tickP;
    return {
      groups,
      drafts,
      isFriendOnly: groups.length > 0 && groups.every((g) => g.roles.every((r) => r === "friend")),
      myGames,
      offersToMe,
      tasks,
      duesDue: await duesOwedForUser(me),
      tradeTasks: (pendingTrades ?? []).map((t) => {
        const incoming = t.recipient_id === me;
        const otherId = incoming ? t.proposer_id : t.recipient_id;
        const items = (t.trade_items ?? []) as unknown as {
          holder_id: string;
          team_games: { starts_at: string; opponent_name: string };
        }[];
        const gamesFrom = (holderId: string) => items
          .filter((item) => item.holder_id === holderId)
          .map((item) => ({ opponent: item.team_games.opponent_name, startsAt: item.team_games.starts_at }))
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        return {
          id: t.id,
          groupId: t.group_id,
          incoming,
          other: tradeNames.get(otherId)?.name ?? "A member",
          createdAt: t.created_at,
          cashCents: t.cash_cents,
          giving: gamesFrom(me),
          receiving: gamesFrom(otherId),
        };
      }),
      myOffers: (myOffers ?? []).map((o) => {
        const g = o.team_games as unknown as { starts_at: string; opponent_name: string };
        return { id: o.id, groupId: o.group_id, seatLine: seatsFor(o.group_id, o.seats), status: o.status, seats: o.seats.length, opponent: g.opponent_name, startsAt: g.starts_at, claims: o.claims.length };
      }),
    };
  });

export const listTeams = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ sport: z.enum(["mlb", "nba", "nhl"]) }).parse(d))
  .handler(async ({ data }) => {
    const sport = data.sport as Sport;
    const season = currentSeason(sport);
    const league = SPORTS[sport].league;
    const read = () => db.from("teams").select("id, name, logo").eq("season", season).eq("league_id", league).order("name");
    let { data: teams } = await read();
    if (!teams?.length) {
      try {
        await syncTeams(sport, season);
      } catch (e) {
        return { season, teams: [], error: scheduleError(e) };
      }
      ({ data: teams } = await read());
    }
    return { season, teams: teams ?? [], error: null as string | null };
  });

/** The home games a group's plan covers: all of them, or the ones it ticked. */
async function planGameRows(groupId: string): Promise<AssignGame[]> {
  const { data: g } = await db.from("groups").select("team_id, plan_type").eq("id", groupId).single();
  if (!g?.team_id) return [];
  const { data: games } = await db
    .from("team_games")
    .select("id, starts_at, opponent_name")
    .eq("team_id", g.team_id)
    .order("starts_at");
  const shape = (rows: { id: string; starts_at: string; opponent_name: string }[]) =>
    rows.map((r) => ({ id: r.id, startsAt: r.starts_at, opponentName: r.opponent_name }));
  if (g.plan_type !== "subset") return shape(games ?? []);
  const { data: sel } = await db.from("group_games").select("team_game_id").eq("group_id", groupId);
  const keep = new Set((sel ?? []).map((s) => s.team_game_id));
  return shape((games ?? []).filter((x) => keep.has(x.id)));
}

/** Home games for a team, for the game picker before a group exists. */
export const listTeamGames = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ teamId: uuid }).parse(d))
  .handler(async ({ data }) => {
    await ensureFreshSchedule(data.teamId);
    const { data: games } = await db
      .from("team_games")
      .select("id, starts_at, opponent_name, opponent_logo, status, game_type")
      .eq("team_id", data.teamId)
      .order("starts_at");
    return { games: games ?? [] };
  });

export const createGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(1).max(60),
        teamId: uuid,
        planType: z.enum(["full", "subset"]).default("full"),
        assignMethod: z.enum(["manual", "auto", "draft", "random"]).default("manual"),
        selectedGameIds: z.array(uuid).max(300).default([]),
        people: groupPeopleSchema,
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: identity } = await context.supabase.auth.getUser();
    if (data.people.invitees.some((i) => i.email === identity.user?.email?.toLowerCase())) throw new Error("You are already included; invite the other people");
    const { data: team } = await db.from("teams").select("season").eq("id", data.teamId).single();
    if (!team) throw new Error("Pick a team from the list");
    let scheduleWarning: string | null = null;
    try {
      await syncTeamGames(data.teamId);
    } catch (e) {
      scheduleWarning = scheduleError(e);
    }
    let chosen: string[] = [];
    if (data.planType === "subset") {
      const { data: own } = await db
        .from("team_games")
        .select("id")
        .eq("team_id", data.teamId)
        .in("id", data.selectedGameIds.length ? data.selectedGameIds : ["00000000-0000-0000-0000-000000000000"]);
      chosen = (own ?? []).map((x) => x.id);
      if (!chosen.length) throw new Error("Tick at least one game for your plan");
    }
    const { data: g, error } = await db
      .from("groups")
      .insert({
        name: data.name,
        team_id: data.teamId,
        season: team.season,
        member_code: code(),
        created_by: context.userId,
        plan_type: data.planType,
        assign_method: data.assignMethod,
        split_people_count: data.people.peopleCount,
      })
      .select("id")
      .single();
    if (error || !g) throw new Error("Couldn't create the group");
    await db.from("group_members").insert({ group_id: g.id, user_id: context.userId, share_weight: 1, color: 0 });
    await db.from("group_roles").insert(["owner", "admin", "member"].map((role) => ({ group_id: g.id, user_id: context.userId, role: role as Role })));
    await db.from("packages").insert({ group_id: g.id });
    if (chosen.length) await db.from("group_games").insert(chosen.map((id) => ({ group_id: g.id, team_game_id: id })));
    if (data.people.invitees.length) {
      const { error: inviteError } = await db.from("group_invites").insert(data.people.invitees.map((i) => ({ group_id: g.id, name: i.name, email: i.email })));
      if (inviteError) scheduleWarning = "Your group was created, but invitations couldn't be saved. Share the member link from Setup.";
    }
    return { id: g.id, scheduleWarning };
  });

/** Change the plan (full season vs ticked games) and how games get handed out. */
export const savePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: uuid,
        planType: z.enum(["full", "subset"]),
        assignMethod: z.enum(["manual", "auto", "draft", "random"]),
        selectedGameIds: z.array(uuid).max(300),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: g } = await db.from("groups").select("team_id").eq("id", data.groupId).single();
    if (!g?.team_id) throw new Error("Pick a team first");
    let chosen: string[] = [];
    if (data.planType === "subset") {
      const { data: own } = await db
        .from("team_games")
        .select("id")
        .eq("team_id", g.team_id)
        .in("id", data.selectedGameIds.length ? data.selectedGameIds : ["00000000-0000-0000-0000-000000000000"]);
      chosen = (own ?? []).map((x) => x.id);
      if (!chosen.length) throw new Error("Tick at least one game for your plan");
    }
    await db.from("groups").update({ plan_type: data.planType, assign_method: data.assignMethod }).eq("id", data.groupId);
    await db.from("group_games").delete().eq("group_id", data.groupId);
    if (chosen.length) await db.from("group_games").insert(chosen.map((id) => ({ group_id: data.groupId, team_game_id: id })));
    return { ok: true, count: chosen.length };
  });

/** Hands out whole games (every seat together) by the chosen method. Re-running replaces the split. */
export const applySplit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ groupId: uuid, method: z.enum(["auto", "random"]), seed: z.number().int().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const [{ data: pkg }, { data: members }, games] = await Promise.all([
      db.from("packages").select("seats").eq("group_id", data.groupId).single(),
      db.from("group_members").select("user_id, share_weight").eq("group_id", data.groupId),
      planGameRows(data.groupId),
    ]);
    await requireAnswersLocked(data.groupId);
    const seats = pkg?.seats ?? [];
    if (!seats.length) throw new Error("Add your seats in Setup first");
    const roster = (members ?? [])
      .filter((m) => Number(m.share_weight) > 0)
      .map((m) => ({ id: m.user_id, shareWeight: Number(m.share_weight) }));
    if (!roster.length) throw new Error("Give at least one member a share first");
    const { data: plan } = await db.from("groups").select("split_people_count").eq("id", data.groupId).single();
    if (!splitRosterReady(plan?.split_people_count ?? 1, roster.length)) throw new Error("Wait for the other people to join before handing out games");
    if (!games.length) throw new Error("No games in this plan yet");
    const assignment =
      data.method === "auto"
        ? balancedAssign(games, roster)
        : randomAssign(games, roster, data.seed ?? Math.floor(Math.random() * 2_147_483_647));
    const rows = Object.entries(assignment).flatMap(([gameId, holderId]) =>
      seats.map((seat) => ({ group_id: data.groupId, team_game_id: gameId, seat, holder_id: holderId })),
    );
    const { error } = await db.from("seat_holdings").upsert(rows, { onConflict: "group_id,team_game_id,seat" });
    if (error) throw new Error("Couldn't save the split");
    await notify(roster.map((r) => r.id).filter((id) => id !== context.userId), { groupId: data.groupId, kind: "group", title: "Games have been handed out", body: "See which games are yours.", link: `/g/${data.groupId}`, origin: requestOrigin() });
    const per = new Map<string, number>();
    for (const holderId of Object.values(assignment)) per.set(holderId, (per.get(holderId) ?? 0) + 1);
    return { ok: true, games: Object.keys(assignment).length, per: [...per.entries()].map(([userId, count]) => ({ userId, count })) };
  });

export const RETIRED_FRIEND_LINK = "This link isn't used anymore. Ask someone in the group to add you to their circle.";

export const previewInvite = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().min(4).max(20).regex(/^[a-z0-9]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { data: g } = await db
      .from("groups")
      .select("name, season, member_code, friend_code, teams(name)")
      .or(`member_code.eq.${data.code},friend_code.eq.${data.code}`)
      .eq("is_demo", false)
      .maybeSingle();
    if (!g) return null;
    return { name: g.name, season: g.season, team: (g.teams as unknown as { name: string } | null)?.name ?? null, retired: g.member_code !== data.code };
  });

export const joinGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().min(4).max(20).regex(/^[a-z0-9]+$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: g } = await db
      .from("groups")
      .select("id, member_code, friend_code, equal_rebalance, cost_cents, split_people_count")
      .or(`member_code.eq.${data.code},friend_code.eq.${data.code}`)
      .eq("is_demo", false)
      .maybeSingle();
    if (!g) throw new Error("This invite link isn't valid anymore");
    // Friend links are retired: Circle Friends is the only friend model.
    if (g.member_code !== data.code) throw new Error(RETIRED_FRIEND_LINK);
    const role: Role = "member";
    const { data: identity } = await context.supabase.auth.getUser();
    const email = identity.user?.email?.toLowerCase();
    const { data: invitation } = email && role === "member"
      ? await db.from("group_invites").select("id, share_weight, dues_cents").eq("group_id", g.id).eq("email", email).is("accepted_at", null).maybeSingle()
      : { data: null };
    const { count } = await db.from("group_members").select("id", { count: "exact", head: true }).eq("group_id", g.id);
    const duesCents = role === "member" ? invitation?.dues_cents ?? (g.equal_rebalance ? splitDues(g.cost_cents, Array.from({ length: g.split_people_count }, () => 1))[Math.min(count ?? 0, g.split_people_count - 1)] ?? 0 : 0) : 0;
    const { error: memberError } = await db.from("group_members").upsert({ group_id: g.id, user_id: context.userId, share_weight: role === "member" ? Number(invitation?.share_weight ?? 1) : 0, dues_cents: duesCents, color: (count ?? 0) % 8 }, { onConflict: "group_id,user_id", ignoreDuplicates: true });
    if (memberError) throw new Error("Couldn't join the group. Try again.");
    const { error: roleError } = await db.from("group_roles").upsert({ group_id: g.id, user_id: context.userId, role }, { onConflict: "group_id,user_id,role", ignoreDuplicates: true });
    if (roleError) throw new Error("Couldn't join the group. Try again.");
    if (invitation) {
      await db.from("group_members").update({ share_weight: Number(invitation.share_weight) }).eq("group_id", g.id).eq("user_id", context.userId);
      await db.from("group_invites").update({ accepted_by: context.userId, accepted_at: new Date().toISOString() }).eq("id", invitation.id);
    }
    return { id: g.id };
  });

/** Road games for the group's team, shown greyed on the calendar for context. Members only. */
export const getAwayGames = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId);
    if (!roles.some((r) => MEMBER_ROLES.includes(r))) return [];
    const { data: g } = await db.from("groups").select("team_id").eq("id", data.groupId).single();
    return g?.team_id ? awayGamesForTeam(g.team_id) : [];
  });

/** Everything a group screen needs. Friends get the group's name and their own seats only. */
export const getGroup = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const myRoles = await requireRole(data.groupId, context.userId);
    const isMember = myRoles.some((r) => MEMBER_ROLES.includes(r));
    const isAdmin = myRoles.includes("admin") || myRoles.includes("owner");
    const { data: group } = await db.from("groups").select("*, teams(id, name, logo, code, league_id, primary_color, secondary_color, pill_border_color, pill_background_color, pill_text_color, games_synced_at, venue_lat, venue_lng)").eq("id", data.groupId).single();
    if (!group) throw new Error("Group not found");
    if (!context.emulating && group.assign_method === "draft" && scheduledDraftDue(group.draft_scheduled_at)) await db.rpc("tick_scheduled_drafts");
    const t0 = Date.now();
    const groupTeam = group.teams as unknown as { league_id: number | null } | null;

    // Every independent read runs at once; chained reads start as soon as what they need arrives.
    // The daily schedule refresh and offer clock checks run alongside instead of in front of the reads.
    const membersP = db.from("group_members").select("user_id, share_weight, dues_cents, color, prefs_submitted_at").eq("group_id", data.groupId);
    const gamesP = group.team_id
      ? db.from("team_games").select("id, starts_at, previous_starts_at, moved_at, opponent_name, opponent_logo, status, game_type").eq("team_id", group.team_id).order("starts_at")
      : Promise.resolve({ data: [] as never[] });
    const pickedP = db.from("group_games").select("team_game_id").eq("group_id", data.groupId);
    const planGamesP = Promise.all([gamesP, pickedP]).then(([{ data: games }, { data: picked }]) => {
      const ids = (picked ?? []).map((p) => p.team_game_id);
      const idSet = new Set(ids);
      return { ids, games: group.plan_type === "subset" ? (games ?? []).filter((g) => idSet.has(g.id)) : games ?? [] };
    });
    const [, , { data: pkg }, { data: members }, { data: roles }, { ids: selectedGameIds, games: planGames }, { data: holdings }, { data: offers }, { data: prefRows }, { data: invitations }, { data: reservations }, { data: draftRow }, names, { data: oppRows }] = await Promise.all([
      context.emulating ? Promise.resolve() : ensureFreshSchedule(group.team_id),
      context.emulating ? Promise.resolve() : tickGroupOffers([data.groupId], requestOrigin()),
      db.from("packages").select("*").eq("group_id", data.groupId).maybeSingle(),
      membersP,
      db.from("group_roles").select("user_id, role").eq("group_id", data.groupId),
      planGamesP,
      db.from("seat_holdings").select("team_game_id, seat, holder_id").eq("group_id", data.groupId),
      db.from("offers").select("id, team_game_id, holder_id, seats, status, handoffs(friend_name, given_to_friend, status), claims(id), offer_contact_invites(claimed_at, passed_at)").eq("group_id", data.groupId).in("status", ["open", "awarded", "completed"]),
      db.from("game_preferences").select("user_id, team_game_id, preference").eq("group_id", data.groupId),
      isAdmin
        ? db.from("group_invites").select("id, name, email, accepted_at").eq("group_id", data.groupId).order("created_at")
        : Promise.resolve({ data: [] as { id: string; name: string | null; email: string; accepted_at: string | null }[] }),
      isMember
        ? db.from("trade_reservations").select("team_game_id, seat, holder_id").eq("group_id", data.groupId)
        : Promise.resolve({ data: [] as { team_game_id: string; seat: string; holder_id: string }[] }),
      db.from("drafts").select("status").eq("group_id", data.groupId).maybeSingle(),
      membersP.then(({ data: m }) => profileNames((m ?? []).map((x) => x.user_id))),
      planGamesP.then(async ({ games: pg }) => {
        const oppNames = [...new Set(pg.map((g) => g.opponent_name))];
        if (!oppNames.length || groupTeam?.league_id == null) return { data: [] };
        const { data: rows } = await db.from("teams").select("name, league_id, code, primary_color, secondary_color, pill_border_color, pill_background_color, pill_text_color").eq("league_id", groupTeam.league_id).in("name", oppNames);
        return { data: rows ?? [] };
      }),
    ]);
    const [{ data: postRows }, { data: swapRows }] = isMember
      ? await Promise.all([
          db.from("trade_posts").select("id, team_game_id, user_id, note, looking_for").eq("group_id", data.groupId).eq("status", "open"),
          db.from("trade_items").select("team_game_id, holder_id, trades!inner(id, group_id, status, proposer_id, recipient_id)").eq("trades.group_id", data.groupId).eq("trades.status", "pending"),
        ])
      : [{ data: [] as never[] }, { data: [] as never[] }];
    console.log(`[getGroup] ${data.groupId} reads took ${Date.now() - t0}ms`);
    const memberList = (members ?? []).map((m) => ({
      userId: m.user_id,
      name: names.get(m.user_id)?.name ?? "",
      avatar: names.get(m.user_id)?.avatar ?? null,
      shareWeight: Number(m.share_weight),
      duesCents: isAdmin || m.user_id === context.userId ? m.dues_cents : 0,
      color: m.color,
      submittedAt: m.prefs_submitted_at,
      roles: (roles ?? []).filter((r) => r.user_id === m.user_id).map((r) => r.role as Role),
    }));
    /** One member's answers, keyed by game. A game with no entry was left neutral. */
    const prefOf = (userId: string) => {
      const map: Record<string, Preference> = {};
      for (const p of prefRows ?? []) if (p.user_id === userId) map[p.team_game_id] = p.preference as Preference;
      return map;
    };
    const opponentColors: Record<string, TeamColors | null> = Object.fromEntries((oppRows ?? []).map((t) => [t.name, colorsFromRow(t)]));
    const visibleHoldings = isMember ? holdings ?? [] : (holdings ?? []).filter((h) => h.holder_id === context.userId);
    return {
      group: {
        id: group.id,
        name: group.name,
        season: group.season,
        costCents: isAdmin ? group.cost_cents : 0,
        tierHours: group.tier_hours,
        paymentHours: group.payment_hours,
        transfersBy: group.transfers_by,
        planType: group.plan_type as PlanType,
        assignMethod: group.assign_method as AssignMethod,
        peopleCount: group.split_people_count,
        prefDeadline: group.pref_deadline,
        assignStartedAt: group.assign_started_at,
        draftScheduledAt: group.draft_scheduled_at,
        draftStartError: group.draft_start_error,
        team: group.teams as unknown as { id: string; name: string; logo: string | null; code: string | null; league_id: number | null; primary_color: string | null; secondary_color: string | null; pill_border_color: string | null; pill_background_color: string | null; pill_text_color: string | null; games_synced_at: string | null; venue_lat: number | null; venue_lng: number | null } | null,
        view: group.view_lat != null && group.view_lng != null ? { lat: group.view_lat, lng: group.view_lng } : null,
        memberCode: isAdmin && !group.is_demo ? group.member_code : null,
        friendCode: null as string | null,
      },
      pkg: pkg ? { section: pkg.section, row: pkg.row_label, seats: pkg.seats, extras: pkg.extras } : { section: "", row: "", seats: [] as string[], extras: "" },
      members: isMember ? memberList : memberList.filter((m) => m.userId === context.userId),
      myRoles,
      isMember,
      isAdmin,
      me: context.userId,
      games: planGames,
      selectedGameIds,
      invitations: invitations ?? [],
      reservations: reservations ?? [],
      holdings: visibleHoldings,
      offers: (offers ?? []).filter((o) => (isMember || o.holder_id === context.userId) && (o.status !== "completed" || o.handoffs.some((h) => h.given_to_friend))).map((o) => ({ id: o.id, team_game_id: o.team_game_id, holder_id: o.holder_id, seats: o.seats, status: o.status, friendOutcome: o.handoffs.find((h) => h.given_to_friend && h.status !== "lapsed")?.friend_name ?? null,
        /** How many people asked for it; only the holder sees the count. */
        wantCount: o.holder_id === context.userId ? o.claims.length + o.offer_contact_invites.filter((c) => c.claimed_at && !c.passed_at).length : null })),
      /** Live draft is in play: the group uses drafting and its draft is set up but not finished. */
      myDuesOwedCents: isMember ? (await duesOwedForUser(context.userId, [data.groupId]))[0]?.owedCents ?? 0 : 0,
      draftOpen: group.assign_method === "draft" && (draftRow?.status === "open" || (!!group.draft_scheduled_at && draftRow?.status !== "complete")),
      draftComplete: draftRow?.status === "complete",
      myPrefs: prefOf(context.userId),
      /** Open "open to trades" posts. Group members only; friends never see them. */
      posts: visibleBoardPosts(myRoles, (postRows ?? []).map((p) => ({ id: p.id, gameId: p.team_game_id, userId: p.user_id, note: p.note, lookingFor: parseLookingFor(p.looking_for) }))),
      /** Pending swaps per held game; who it's with only for the two people and admins. */
      swaps: (swapRows ?? []).map((r) => {
        const t = r.trades as unknown as { id: string; proposer_id: string; recipient_id: string };
        const involved = isAdmin || t.proposer_id === context.userId || t.recipient_id === context.userId;
        const other = r.holder_id === t.proposer_id ? t.recipient_id : t.proposer_id;
        return { gameId: r.team_game_id, holderId: r.holder_id, tradeId: involved ? t.id : null, withUserId: involved ? other : null, fromMe: t.proposer_id === context.userId ? true : t.recipient_id === context.userId ? false : null };
      }),
      memberPrefs: isMember ? Object.fromEntries(memberList.map((m) => [m.userId, prefOf(m.userId)])) : null,
      opponentColors,
    };
  });

export const changeGroupSize = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, peopleCount: z.number().int(), rebalance: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: roles } = await db.from("group_roles").select("user_id").eq("group_id", data.groupId).in("role", MEMBER_ROLES);
    if (!validPlannedSize(data.peopleCount, new Set((roles ?? []).map((r) => r.user_id)).size)) throw new Error("Choose 1–12 people, no fewer than the members already joined");
    const { error } = await db.rpc("resize_group", { p_group_id: data.groupId, p_people: data.peopleCount, p_rebalance: data.rebalance });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const scheduleDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, scheduledAt: z.string().datetime({ offset: true }).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: group } = await db.from("groups").select("name, assign_method, draft_scheduled_at").eq("id", data.groupId).single();
    if (group?.assign_method !== "draft") throw new Error("Choose Live draft in Setup first");
    const { data: draft } = await db.from("drafts").select("status").eq("group_id", data.groupId).maybeSingle();
    if (draft) throw new Error("A draft has already started for this season");
    if (data.scheduledAt && Date.parse(data.scheduledAt) <= Date.now()) throw new Error("Choose a future draft time");
    const { error } = await db.from("groups").update({ draft_scheduled_at: data.scheduledAt, draft_start_error: null }).eq("id", data.groupId);
    if (error) throw new Error("Couldn't save the draft time");
    const scheduleAlert = draftScheduleAlert(group.draft_scheduled_at, data.scheduledAt);
    if (data.scheduledAt && scheduleAlert) {
      await notify((await groupMembers(data.groupId)).filter((id) => id !== context.userId), {
        groupId: data.groupId,
        kind: "group",
        title: scheduleAlert === "rescheduled" ? "Live draft rescheduled" : "Live draft scheduled",
        body: `${group.name}: ${new Date(data.scheduledAt).toLocaleString("en-US", { timeZone: "America/Detroit", timeZoneName: "short" })}.`,
        link: `/g/${data.groupId}/draft`,
        origin: requestOrigin(),
        email: (await import("./email-templates.server")).draftScheduledEmail({ groupName: group.name, startsAt: data.scheduledAt, rescheduled: scheduleAlert === "rescheduled", draftPath: `/g/${data.groupId}/draft`, timeZone: "America/Detroit" }),
      });
    }
    return { ok: true };
  });

export const saveSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: uuid,
        name: z.string().trim().min(1).max(60),
        section: z.string().trim().max(40),
        row: z.string().trim().max(40),
        seats: z.array(z.string().trim().min(1).max(10)).max(12),
        extras: z.string().trim().max(200),
        costCents: z.number().int().min(0).max(100_000_000),
        tierHours: z.number().int().min(1).max(168),
        paymentHours: z.number().int().min(1).max(48),
        transfersBy: z.enum(["owner", "holder"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const seats = [...new Set(data.seats)];
    await db.from("groups").update({ name: data.name, cost_cents: data.costCents, tier_hours: data.tierHours, payment_hours: data.paymentHours, transfers_by: data.transfersBy }).eq("id", data.groupId);
    await db.from("packages").upsert({ group_id: data.groupId, section: data.section, row_label: data.row, seats, extras: data.extras }, { onConflict: "group_id" });
    // Seats removed from the package lose their holdings.
    const { data: existing } = await db.from("seat_holdings").select("id, seat").eq("group_id", data.groupId);
    const stale = (existing ?? []).filter((h) => !seats.includes(h.seat)).map((h) => h.id);
    if (stale.length) await db.from("seat_holdings").delete().in("id", stale);
    return { ok: true };
  });

export const updateMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: uuid,
        userId: uuid,
        shareWeight: z.number().min(0).max(100),
        duesCents: z.number().int().min(0).max(100_000_000),
        roles: z.array(z.enum(["owner", "admin", "member"])).min(1),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const mine = await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: current } = await db.from("group_roles").select("user_id, role").eq("group_id", data.groupId);
    const owners = (current ?? []).filter((r) => r.role === "owner").map((r) => r.user_id);
    const wasOwner = owners.includes(data.userId);
    const willOwner = data.roles.includes("owner");
    if (wasOwner !== willOwner && !mine.includes("owner")) throw new Error("Only the owner can change who the owner is");
    if (wasOwner && !willOwner && owners.length <= 1) throw new Error("The group needs an owner");
    const roles = data.roles;
    await db.from("group_roles").delete().eq("group_id", data.groupId).eq("user_id", data.userId);
    await db.from("group_roles").insert(roles.map((role) => ({ group_id: data.groupId, user_id: data.userId, role })));
    await db.from("group_members").update({ share_weight: data.shareWeight, dues_cents: data.duesCents }).eq("group_id", data.groupId).eq("user_id", data.userId);
    return { ok: true };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, userId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.userId !== context.userId) await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const roles = await requireRole(data.groupId, data.userId);
    if (roles.includes("owner")) throw new Error("The owner can't be removed");
    await db.from("group_roles").delete().eq("group_id", data.groupId).eq("user_id", data.userId);
    await db.from("group_members").delete().eq("group_id", data.groupId).eq("user_id", data.userId);
    const { data: circles } = await db.from("circles").select("id").eq("group_id", data.groupId);
    const ids = (circles ?? []).map((c) => c.id);
    if (ids.length) await db.from("circle_members").delete().in("circle_id", ids).eq("user_id", data.userId);
    return { ok: true };
  });

export const applyDuesSplit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: g } = await db.from("groups").select("cost_cents").eq("id", data.groupId).single();
    const { data: members } = await db.from("group_members").select("id, share_weight").eq("group_id", data.groupId).order("created_at");
    const list = members ?? [];
    const dues = splitDues(g?.cost_cents ?? 0, list.map((m) => Number(m.share_weight)));
    await Promise.all(list.map((m, i) => db.from("group_members").update({ dues_cents: dues[i] ?? 0 }).eq("id", m.id)));
    return { ok: true };
  });

/** Manual split: give games (all seats, or chosen seats) to a member, or clear them. */
export const assignSeats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({ groupId: uuid, gameIds: z.array(uuid).min(1).max(200), seats: z.array(z.string()).nullable(), holderId: uuid.nullable() })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    if (data.holderId) await requireRole(data.groupId, data.holderId);
    await requireAssignmentStarted(data.groupId);
    const { data: pkg } = await db.from("packages").select("seats").eq("group_id", data.groupId).single();
    const seats = (data.seats ?? pkg?.seats ?? []).filter((s) => pkg?.seats.includes(s));
    if (!seats.length) throw new Error("Add your seats in Setup first");
    const rows = data.gameIds.flatMap((gameId) => seats.map((seat) => ({ group_id: data.groupId, team_game_id: gameId, seat, holder_id: data.holderId })));
    const { error } = await db.from("seat_holdings").upsert(rows, { onConflict: "group_id,team_game_id,seat" });
    if (error) throw new Error("Couldn't save the assignment");
    return { ok: true };
  });

export const resyncSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: g } = await db.from("groups").select("team_id").eq("id", data.groupId).single();
    if (!g?.team_id) return { error: "Pick a team first", total: 0, moved: 0 };
    try {
      const r = await syncTeamGames(g.team_id);
      return { error: null as string | null, ...r };
    } catch (e) {
      return { error: scheduleError(e), total: 0, moved: 0 };
    }
  });

export const getLedger = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const [{ data: entries }, { data: members }] = await Promise.all([
      db.from("ledger_entries").select("*").eq("group_id", data.groupId).order("created_at", { ascending: false }).limit(500),
      db.from("group_members").select("user_id, dues_cents").eq("group_id", data.groupId),
    ]);
    const ids = [...(entries ?? []).flatMap((e) => [e.from_user, e.to_user]), ...(members ?? []).map((m) => m.user_id)].filter((x): x is string => !!x);
    const names = await profileNames(ids);
    const dues = (members ?? []).map((m) => {
      const paid = (entries ?? []).filter((e) => e.reason === "dues" && e.from_user === m.user_id).reduce((a, e) => a + e.amount_cents, 0);
      return { userId: m.user_id, name: names.get(m.user_id)?.name ?? "", duesCents: m.dues_cents, paidCents: paid };
    });
    return {
      dues,
      entries: (entries ?? []).map((e) => ({
        id: e.id,
        from: e.from_user ? names.get(e.from_user)?.name ?? "" : "",
        to: e.to_user ? names.get(e.to_user)?.name ?? "" : "",
        amountCents: e.amount_cents,
        reason: e.reason,
        app: e.app_used,
        note: e.note,
        createdAt: e.created_at,
      })),
    };
  });

export const recordDues = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ groupId: uuid, userId: uuid, amountCents: z.number().int().min(1).max(100_000_000), app: z.string().max(30).optional(), note: z.string().max(200).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: owner } = await db.from("group_roles").select("user_id").eq("group_id", data.groupId).eq("role", "owner").limit(1);
    await db.from("ledger_entries").insert({
      group_id: data.groupId,
      from_user: data.userId,
      to_user: owner?.[0]?.user_id ?? null,
      amount_cents: data.amountCents,
      reason: "dues",
      app_used: data.app ?? null,
      note: data.note ?? "",
    });
    await notify([data.userId], { groupId: data.groupId, kind: "group", title: "Your dues payment was recorded", body: `$${(data.amountCents / 100).toFixed(2)} marked as received.`, link: `/g/${data.groupId}`, origin: requestOrigin() });
    return { ok: true };
  });

// Live draft: everyone picks together, taking turns in a snake order.
type DraftPick = { gameId: string; userId: string; at: string; auto?: boolean };
const NIL_UUID = "00000000-0000-0000-0000-000000000000";
/** How long one pick lasts when nobody has chosen a length yet. */
const DEFAULT_PICK_SECONDS = 60;

/** Records one pick — a person's own tap, or the clock picking for them — and moves to the next slot. */
/**
 * The pick clock lives in the database (`tick_draft_clocks`, run every 15s by
 * pg_cron and on each room read), so drafts keep going with nobody connected.
 */
async function tickPickClock() {
  await db.rpc("tick_draft_clocks");
}

export const startDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const [{ data: pkg }, { data: members }, games] = await Promise.all([
      db.from("packages").select("seats").eq("group_id", data.groupId).single(),
      db.from("group_members").select("user_id, share_weight").eq("group_id", data.groupId),
      planGameRows(data.groupId),
    ]);
    await requireAnswersLocked(data.groupId);
    if (!(pkg?.seats ?? []).length) throw new Error("Add your seats in Setup first");
    const roster = (members ?? [])
      .filter((m) => Number(m.share_weight) > 0)
      .map((m) => ({ id: m.user_id, shareWeight: Number(m.share_weight) }));
    if (!roster.length) throw new Error("Give at least one member a share first");
    const { data: plan } = await db.from("groups").select("split_people_count").eq("id", data.groupId).single();
    if (!splitRosterReady(plan?.split_people_count ?? 1, roster.length)) throw new Error("Wait for the other people to join before starting the draft");
    if (!games.length) throw new Error("No games in this plan yet");
    const order = draftOrder(roster, games.length);
    if (!order.length) throw new Error("Nobody has a share to draft with");
    const { data: prev } = await db.from("drafts").select("pick_seconds").eq("group_id", data.groupId).maybeSingle();
    const storedSeconds = Number(prev?.pick_seconds ?? 0);
    const seconds = storedSeconds > 0 ? storedSeconds : DEFAULT_PICK_SECONDS;
    await db.from("seat_holdings").delete().eq("group_id", data.groupId).in("team_game_id", games.map((g) => g.id));
    const { error } = await db.from("drafts").upsert(
      {
        group_id: data.groupId,
        status: "open",
        pick_order: order,
        current_idx: 0,
        game_ids: games.map((g) => g.id),
        picks: [],
        finished_at: null,
        pick_seconds: seconds,
        pick_deadline_at: new Date(Date.now() + seconds * 1000).toISOString(),
      },
      { onConflict: "group_id" },
    );
    if (error) throw new Error("Couldn't start the draft");
    return { ok: true, picks: order.length };
  });

export const getDraft = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId);
    if (!context.emulating) {
      await db.rpc("tick_scheduled_drafts");
      await tickPickClock();
    }
    const { data: draft } = await db.from("drafts").select("*").eq("group_id", data.groupId).maybeSingle();
    const { data: schedule } = await db.from("groups").select("draft_scheduled_at, draft_start_error").eq("id", data.groupId).single();
    if (!draft) return { draft: null as null | DraftView, scheduledAt: schedule?.draft_scheduled_at ?? null, startError: schedule?.draft_start_error ?? null };
    const gameIds = (draft.game_ids ?? []) as string[];
    const { data: games } = await db
      .from("team_games")
      .select("id, starts_at, opponent_name, opponent_logo, status")
      .in("id", gameIds.length ? gameIds : [NIL_UUID]);
    const picks = (draft.picks ?? []) as DraftPick[];
    const picked = new Set(picks.map((p) => p.gameId));
    const currentIdx = Number(draft.current_idx ?? 0);
    const currentUserId = draft.status === "open" ? ((draft.pick_order ?? [])[currentIdx] as string | undefined) ?? null : null;
    const names = await profileNames([...(draft.pick_order ?? []), ...picks.map((p) => p.userId)]);
    return {
      scheduledAt: schedule?.draft_scheduled_at ?? null,
      startError: schedule?.draft_start_error ?? null,
      draft: {
        status: draft.status as "open" | "complete",
        currentIdx,
        currentUserId,
        isMyTurn: currentUserId === context.userId,
        isAdmin: roles.includes("admin") || roles.includes("owner"),
        me: context.userId,
        remaining: (games ?? [])
          .filter((g) => !picked.has(g.id))
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
          .map((g) => ({ id: g.id, startsAt: g.starts_at, opponent: g.opponent_name, logo: g.opponent_logo })),
        picks: picks.map((p) => {
          const g = (games ?? []).find((x) => x.id === p.gameId);
          return {
          gameId: p.gameId,
          startsAt: g?.starts_at ?? null,
          opponent: g?.opponent_name ?? "",
          userId: p.userId,
          name: names.get(p.userId)?.name ?? "",
          at: p.at,
          auto: Boolean(p.auto),
          };
        }),
        order: ((draft.pick_order ?? []) as string[]).map((id) => ({ userId: id, name: names.get(id)?.name ?? "" })),
        deadlineAt: draft.pick_deadline_at ? String(draft.pick_deadline_at) : null,
        secondsPerPick: Number(draft.pick_seconds) > 0 ? Number(draft.pick_seconds) : DEFAULT_PICK_SECONDS,
        autoPicks: picks.filter((p) => p.auto).length,
      } as DraftView,
    };
  });

type DraftView = {
  status: "open" | "complete";
  currentIdx: number;
  currentUserId: string | null;
  isMyTurn: boolean;
  isAdmin: boolean;
  me: string;
  remaining: { id: string; startsAt: string; opponent: string; logo: string | null }[];
  picks: { gameId: string; startsAt: string | null; opponent: string; userId: string; name: string; at: string; auto: boolean }[];
  order: { userId: string; name: string }[];
  /** When the current pick's clock runs out, or null once the draft is over. */
  deadlineAt: string | null;
  secondsPerPick: number;
  autoPicks: number;
};

export const pickGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, gameId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId);
    const isAdmin = roles.includes("admin") || roles.includes("owner");
    const { data: draft } = await db.from("drafts").select("*").eq("group_id", data.groupId).maybeSingle();
    if (!draft || draft.status !== "open") throw new Error("No draft is running");
    const order = (draft.pick_order ?? []) as string[];
    const currentIdx = Number(draft.current_idx ?? 0);
    const holderId = order[currentIdx] as string | undefined;
    if (!holderId) throw new Error("This draft is over");
    if (holderId !== context.userId && !isAdmin) throw new Error("It's not your turn");
    const gameIds = (draft.game_ids ?? []) as string[];
    if (!gameIds.includes(data.gameId)) throw new Error("That game isn't in this draft");
    const picks = (draft.picks ?? []) as DraftPick[];
    if (picks.some((p) => p.gameId === data.gameId)) throw new Error("That game is already picked");
    // Locked in the database so a manual pick always wins over the clock.
    const { data: done, error } = await db.rpc("draft_manual_pick", { p_draft: draft.id, p_idx: currentIdx, p_game: data.gameId });
    if (error) throw new Error(error.message || "Couldn't record the pick");
    return { ok: true, done };
  });

/** Admins choose how long each pick lasts; the current picker gets a fresh window. */
export const setDraftPickSeconds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, seconds: z.number().int().min(10).max(1800) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: draft } = await db.from("drafts").select("id, status").eq("group_id", data.groupId).maybeSingle();
    if (!draft) throw new Error("Start the draft first");
    await db
      .from("drafts")
      .update({
        pick_seconds: data.seconds,
        pick_deadline_at: draft.status === "open" ? new Date(Date.now() + data.seconds * 1000).toISOString() : null,
      })
      .eq("id", draft.id);
    return { ok: true };
  });

// Circles: each member keeps one inner circle of contacts; together they make up the group-wide circle.
const contactInput = z
  .object({
    firstName: z.string().trim().min(1, "Add a first name").max(40),
    lastName: z.string().trim().min(1, "Add a last name").max(40),
    email: z.string().trim().max(255).email("Enter a valid email").or(z.literal("")),
    phone: z.string().trim().max(30).regex(/^[+\d\s().-]*$/, "Enter a valid phone number"),
  })
  .refine((c) => c.email !== "" || c.phone !== "", { message: "Add an email or phone number" });

export const getCircles = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId);
    const isAdmin = roles.includes("admin") || roles.includes("owner");
    const { data: rows, error } = await db
      .from("circle_contacts")
      .select("id, owner_user_id, first_name, last_name, email, phone, user_id, created_at")
      .eq("group_id", data.groupId)
      .order("created_at");
    if (error) throw new Error("Couldn't load circles");
    const owners = [...new Set((rows ?? []).map((r) => r.owner_user_id))];
    const names = await profileNames(owners);
    // Contact details and the "Has Rowbird" flag are private to the circle's owner; others see names only.
    const contacts = (rows ?? []).map((r) => contactForViewer(r, context.userId, names.get(r.owner_user_id)?.name ?? ""));
    return {
      me: context.userId,
      isAdmin,
      isMember: roles.some((r) => MEMBER_ROLES.includes(r)),
      mine: contacts.filter((c) => c.ownerId === context.userId),
      groupWide: contacts,
    };
  });

export const addCircleContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, contact: contactInput }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { error } = await db.from("circle_contacts").insert({
      group_id: data.groupId,
      owner_user_id: context.userId,
      first_name: data.contact.firstName,
      last_name: data.contact.lastName,
      email: data.contact.email || null,
      phone: data.contact.phone || null,
    });
    if (error) throw new Error(error.code === "23505" ? "That email is already in your inner circle" : "Couldn't add that person");
    return { ok: true };
  });

export const updateCircleContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ contactId: uuid, contact: contactInput }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await db.from("circle_contacts").select("owner_user_id").eq("id", data.contactId).maybeSingle();
    if (!row || row.owner_user_id !== context.userId) throw new Error("That's not in your inner circle");
    const { error } = await db
      .from("circle_contacts")
      .update({
        first_name: data.contact.firstName,
        last_name: data.contact.lastName,
        email: data.contact.email || null,
        phone: data.contact.phone || null,
      })
      .eq("id", data.contactId);
    if (error) throw new Error(error.code === "23505" ? "That email is already in your inner circle" : "Couldn't save that person");
    return { ok: true };
  });

export const removeCircleContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ contactId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await db.from("circle_contacts").select("owner_user_id").eq("id", data.contactId).maybeSingle();
    if (!row || row.owner_user_id !== context.userId) throw new Error("That's not in your inner circle");
    await db.from("circle_contacts").delete().eq("id", data.contactId);
    return { ok: true };
  });

/** A person leaves every circle they're in for a group. */
export const leaveCircles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId);
    const { data: circles } = await db.from("circles").select("id").eq("group_id", data.groupId);
    const ids = (circles ?? []).map((c) => c.id);
    if (ids.length) await db.from("circle_members").delete().in("circle_id", ids).eq("user_id", context.userId);
    return { ok: true };
  });

// ---------------- Answering which games you can go to ----------------

/** One member's answer for one game: "cant", "want", or null to leave it neutral. */
export const setPreference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ groupId: uuid, gameId: uuid, preference: z.enum(["cant", "want"]).nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const [{ data: g }, { data: assigned }] = await Promise.all([
      db.from("groups").select("assign_started_at").eq("id", data.groupId).single(),
      db.from("seat_holdings").select("id").eq("group_id", data.groupId).not("holder_id", "is", null).limit(1),
    ]);
    if (!canEditPreferences(g?.assign_started_at ?? null, !!assigned?.length)) {
      throw new Error("Answers are locked until games have been assigned");
    }
    const plan = await planGameRows(data.groupId);
    if (!plan.some((x) => x.id === data.gameId)) throw new Error("That game isn't in this group's plan");
    if (data.preference === null) {
      await db
        .from("game_preferences")
        .delete()
        .eq("group_id", data.groupId)
        .eq("team_game_id", data.gameId)
        .eq("user_id", context.userId);
      return { ok: true, preference: null as Preference | null };
    }
    const { error } = await db
      .from("game_preferences")
      .upsert(
        { group_id: data.groupId, team_game_id: data.gameId, user_id: context.userId, preference: data.preference },
        { onConflict: "group_id,team_game_id,user_id" },
      );
    if (error) throw new Error("Couldn't save your answer");
    return { ok: true, preference: data.preference as Preference | null };
  });

/** A member says they've finished answering. They can still change their mind until games start going out. */
export const submitPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { data: g } = await db.from("groups").select("assign_started_at").eq("id", data.groupId).single();
    if (!prefsEditable(g?.assign_started_at ?? null)) throw new Error("Games have started being handed out, so answers are locked");
    const { error } = await db
      .from("group_members")
      .update({ prefs_submitted_at: new Date().toISOString() })
      .eq("group_id", data.groupId)
      .eq("user_id", context.userId);
    if (error) throw new Error("Couldn't save that");
    return { ok: true };
  });

/** An admin sets (or clears) the deadline for answers. */
export const setPrefDeadline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, deadline: z.string().datetime({ offset: true }).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    const { data: g } = await db.from("groups").select("assign_started_at").eq("id", data.groupId).single();
    if (!prefsEditable(g?.assign_started_at ?? null)) throw new Error("Games have started being handed out, so answers are locked");
    const { error } = await db.from("groups").update({ pref_deadline: data.deadline }).eq("id", data.groupId);
    if (error) throw new Error("Couldn't save the deadline");
    if (data.deadline) {
      const when = new Date(data.deadline).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      await notify((await groupMembers(data.groupId)).filter((id) => id !== context.userId), { groupId: data.groupId, kind: "group", title: "Game preferences are due", body: `Mark the games you can't go to or really want by ${when}.`, link: `/g/${data.groupId}/prefs`, origin: requestOrigin() });
    }
    return { ok: true };
  });

/** An admin opens the split: answers lock and games can be handed out. */
export const startAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    await requireAnswersLocked(data.groupId);
    await notify((await groupMembers(data.groupId)).filter((id) => id !== context.userId), { groupId: data.groupId, kind: "group", title: "Game assignment has started", body: "Answers are locked while games are handed out.", link: `/g/${data.groupId}`, origin: requestOrigin() });
    return { ok: true };
  });

// Private starred games per member (draft watchlist). Only the member sees their own.
export const getFavorites = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId);
    const { data: rows } = await db.from("game_favorites").select("team_game_id").eq("group_id", data.groupId).eq("user_id", context.userId);
    return { ids: (rows ?? []).map((r) => r.team_game_id as string) };
  });

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, gameId: uuid, on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId);
    const key = { group_id: data.groupId, team_game_id: data.gameId, user_id: context.userId };
    const { error } = data.on
      ? await db.from("game_favorites").upsert(key, { onConflict: "group_id,team_game_id,user_id" })
      : await db.from("game_favorites").delete().match(key);
    if (error) throw new Error("Couldn't update favorites");
    return { ok: true };
  });

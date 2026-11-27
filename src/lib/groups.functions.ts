import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { MEMBER_ROLES, profileNames, requireRole, tickGroupOffers, type Role } from "./access.server";
import { ensureFreshSchedule, syncTeamGames, syncTeams } from "./schedule.server";
import { requestOrigin } from "./origin.server";
import { splitDues, currentSeason, SPORTS, type Sport } from "./rules";

const uuid = z.string().uuid();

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

/** Home screen: groups, my upcoming seats, offers to me, and handoff steps waiting on me. */
export const getHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const me = context.userId;
    const { data: roleRows } = await db.from("group_roles").select("group_id, role, groups(id, name, season, teams(name, logo))").eq("user_id", me);
    const groupsMap = new Map<string, { id: string; name: string; season: string; team: string | null; logo: string | null; roles: Role[] }>();
    for (const r of roleRows ?? []) {
      const g = r.groups as unknown as { id: string; name: string; season: string; teams: { name: string; logo: string | null } | null };
      const cur = groupsMap.get(r.group_id) ?? { id: g.id, name: g.name, season: g.season, team: g.teams?.name ?? null, logo: g.teams?.logo ?? null, roles: [] };
      cur.roles.push(r.role as Role);
      groupsMap.set(r.group_id, cur);
    }
    const groups = [...groupsMap.values()];
    const groupIds = groups.map((g) => g.id);
    await tickGroupOffers(groupIds, requestOrigin());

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
    const myGames = [...gamesMap.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    const { data: tierRows } = await db.from("offer_tiers").select("offer_id, idx").contains("user_ids", [me]);
    const offerIds = [...new Set((tierRows ?? []).map((t) => t.offer_id))];
    let offersToMe: { id: string; opponent: string; startsAt: string; seats: number; priceCents: number; holder: string; claimed: boolean }[] = [];
    if (offerIds.length) {
      const { data: offers } = await db
        .from("offers")
        .select("id, current_tier, seats, price_cents, holder_id, team_games(starts_at, opponent_name), claims(user_id)")
        .in("id", offerIds)
        .eq("status", "open");
      const names = await profileNames((offers ?? []).map((o) => o.holder_id));
      offersToMe = (offers ?? [])
        .filter((o) => (tierRows ?? []).some((t) => t.offer_id === o.id && t.idx <= o.current_tier))
        .map((o) => {
          const g = o.team_games as unknown as { starts_at: string; opponent_name: string };
          return {
            id: o.id,
            opponent: g.opponent_name,
            startsAt: g.starts_at,
            seats: o.seats.length,
            priceCents: o.price_cents,
            holder: names.get(o.holder_id)?.name ?? "",
            claimed: (o.claims as { user_id: string }[]).some((c) => c.user_id === me),
          };
        })
        .filter((o) => new Date(o.startsAt).getTime() > Date.now());
    }

    const { data: hs } = await db
      .from("handoffs")
      .select("id, offer_id, status, buyer_id, seller_id, sender_id, amount_cents, pay_deadline, offers(team_games(starts_at, opponent_name))")
      .or(`buyer_id.eq.${me},seller_id.eq.${me},sender_id.eq.${me}`)
      .not("status", "in", "(complete,lapsed)");
    const tasks = (hs ?? []).map((h) => {
      const g = (h.offers as unknown as { team_games: { starts_at: string; opponent_name: string } }).team_games;
      const need =
        (h.status === "awaiting_payment" && h.buyer_id === me && "Pay for your tickets") ||
        (h.status === "payment_sent" && h.seller_id === me && "Confirm you got paid") ||
        (h.status === "awaiting_transfer" && h.sender_id === me && "Send the tickets") ||
        (h.status === "transferred" && h.buyer_id === me && "Accept your tickets") ||
        null;
      return { id: h.id, offerId: h.offer_id, opponent: g.opponent_name, startsAt: g.starts_at, need, status: h.status };
    });

    const { data: myOffers } = await db
      .from("offers")
      .select("id, status, seats, team_games(starts_at, opponent_name), claims(id)")
      .eq("holder_id", me)
      .in("status", ["open", "awarded"]);

    return {
      groups,
      isFriendOnly: groups.length > 0 && groups.every((g) => g.roles.every((r) => r === "friend")),
      myGames,
      offersToMe,
      tasks,
      myOffers: (myOffers ?? []).map((o) => {
        const g = o.team_games as unknown as { starts_at: string; opponent_name: string };
        return { id: o.id, status: o.status, seats: o.seats.length, opponent: g.opponent_name, startsAt: g.starts_at, claims: o.claims.length };
      }),
    };
  });

export const listTeams = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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

export const createGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ name: z.string().trim().min(1).max(60), teamId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: team } = await db.from("teams").select("season").eq("id", data.teamId).single();
    if (!team) throw new Error("Pick a team from the list");
    const { data: g, error } = await db
      .from("groups")
      .insert({ name: data.name, team_id: data.teamId, season: team.season, member_code: code(), friend_code: code(), created_by: context.userId })
      .select("id")
      .single();
    if (error || !g) throw new Error("Couldn't create the group");
    await db.from("group_members").insert({ group_id: g.id, user_id: context.userId, share_weight: 1, color: 0 });
    await db.from("group_roles").insert(["owner", "admin", "member"].map((role) => ({ group_id: g.id, user_id: context.userId, role: role as Role })));
    await db.from("packages").insert({ group_id: g.id });
    let scheduleWarning: string | null = null;
    try {
      await syncTeamGames(data.teamId);
    } catch (e) {
      scheduleWarning = scheduleError(e);
    }
    return { id: g.id, scheduleWarning };
  });

export const previewInvite = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().min(4).max(20).regex(/^[a-z0-9]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { data: g } = await db
      .from("groups")
      .select("name, season, member_code, friend_code, teams(name)")
      .or(`member_code.eq.${data.code},friend_code.eq.${data.code}`)
      .maybeSingle();
    if (!g) return null;
    return { name: g.name, season: g.season, team: (g.teams as unknown as { name: string } | null)?.name ?? null, asFriend: g.friend_code === data.code };
  });

export const joinGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().min(4).max(20).regex(/^[a-z0-9]+$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: g } = await db
      .from("groups")
      .select("id, member_code, friend_code")
      .or(`member_code.eq.${data.code},friend_code.eq.${data.code}`)
      .maybeSingle();
    if (!g) throw new Error("This invite link isn't valid anymore");
    const role: Role = g.member_code === data.code ? "member" : "friend";
    const { count } = await db.from("group_members").select("id", { count: "exact", head: true }).eq("group_id", g.id);
    await db.from("group_members").upsert({ group_id: g.id, user_id: context.userId, color: (count ?? 0) % 8 }, { onConflict: "group_id,user_id", ignoreDuplicates: true });
    await db.from("group_roles").upsert({ group_id: g.id, user_id: context.userId, role }, { onConflict: "group_id,user_id,role", ignoreDuplicates: true });
    return { id: g.id };
  });

/** Everything a group screen needs. Friends get the group's name and their own seats only. */
export const getGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const myRoles = await requireRole(data.groupId, context.userId);
    const isMember = myRoles.some((r) => MEMBER_ROLES.includes(r));
    const isAdmin = myRoles.includes("admin") || myRoles.includes("owner");
    const { data: group } = await db.from("groups").select("*, teams(id, name, logo, games_synced_at)").eq("id", data.groupId).single();
    if (!group) throw new Error("Group not found");
    await ensureFreshSchedule(group.team_id);
    await tickGroupOffers([data.groupId], requestOrigin());

    const [{ data: pkg }, { data: members }, { data: roles }, { data: games }, { data: holdings }, { data: offers }] = await Promise.all([
      db.from("packages").select("*").eq("group_id", data.groupId).maybeSingle(),
      db.from("group_members").select("user_id, share_weight, dues_cents, color").eq("group_id", data.groupId),
      db.from("group_roles").select("user_id, role").eq("group_id", data.groupId),
      group.team_id
        ? db.from("team_games").select("id, starts_at, previous_starts_at, moved_at, opponent_name, opponent_logo, status, game_type").eq("team_id", group.team_id).order("starts_at")
        : Promise.resolve({ data: [] as never[] }),
      db.from("seat_holdings").select("team_game_id, seat, holder_id").eq("group_id", data.groupId),
      db.from("offers").select("id, team_game_id, holder_id, seats, status").eq("group_id", data.groupId).in("status", ["open", "awarded"]),
    ]);
    const names = await profileNames((members ?? []).map((m) => m.user_id));
    const memberList = (members ?? []).map((m) => ({
      userId: m.user_id,
      name: names.get(m.user_id)?.name ?? "",
      avatar: names.get(m.user_id)?.avatar ?? null,
      shareWeight: Number(m.share_weight),
      duesCents: isAdmin || m.user_id === context.userId ? m.dues_cents : 0,
      color: m.color,
      roles: (roles ?? []).filter((r) => r.user_id === m.user_id).map((r) => r.role as Role),
    }));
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
        team: group.teams as unknown as { id: string; name: string; logo: string | null; games_synced_at: string | null } | null,
        memberCode: isAdmin ? group.member_code : null,
        friendCode: isMember ? group.friend_code : null,
      },
      pkg: pkg ? { section: pkg.section, row: pkg.row_label, seats: pkg.seats, extras: pkg.extras } : { section: "", row: "", seats: [] as string[], extras: "" },
      members: isMember ? memberList : memberList.filter((m) => m.userId === context.userId),
      myRoles,
      isMember,
      isAdmin,
      me: context.userId,
      games: games ?? [],
      holdings: visibleHoldings,
      offers: isMember ? offers ?? [] : (offers ?? []).filter((o) => o.holder_id === context.userId),
    };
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
        roles: z.array(z.enum(["owner", "admin", "member", "friend"])).min(1),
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
    const roles = data.roles.includes("friend") && data.roles.length > 1 ? data.roles.filter((r) => r !== "friend") : data.roles;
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
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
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
    return { ok: true };
  });

// Circles
export const getCircles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId);
    const isAdmin = roles.includes("admin") || roles.includes("owner");
    const { data: circles } = await db
      .from("circles")
      .select("id, name, kind, owner_user_id, rank, circle_members(user_id)")
      .eq("group_id", data.groupId)
      .order("rank");
    const all = (circles ?? []) as unknown as { id: string; name: string; kind: string; owner_user_id: string | null; circle_members: { user_id: string }[] }[];
    const { data: people } = await db.from("group_members").select("user_id").eq("group_id", data.groupId);
    const names = await profileNames((people ?? []).map((p) => p.user_id));
    const mineOrGroup = all.filter((c) => c.owner_user_id === context.userId || c.owner_user_id === null);
    const memberOf = all.filter((c) => c.circle_members.some((m) => m.user_id === context.userId));
    return {
      isAdmin,
      isMember: roles.some((r) => MEMBER_ROLES.includes(r)),
      people: (people ?? []).filter((p) => p.user_id !== context.userId).map((p) => ({ userId: p.user_id, name: names.get(p.user_id)?.name ?? "" })),
      circles: mineOrGroup.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        scope: c.owner_user_id ? ("mine" as const) : ("group" as const),
        members: c.circle_members.map((m) => ({ userId: m.user_id, name: names.get(m.user_id)?.name ?? "" })),
      })),
      inCircles: memberOf.length,
    };
  });

export const createCircle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, name: z.string().trim().min(1).max(40), kind: z.enum(["inner", "outer"]), scope: z.enum(["mine", "group"]) }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.scope === "group") await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    else await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { count } = await db.from("circles").select("id", { count: "exact", head: true }).eq("group_id", data.groupId);
    await db.from("circles").insert({
      group_id: data.groupId,
      owner_user_id: data.scope === "mine" ? context.userId : null,
      name: data.name,
      kind: data.scope === "group" ? "outer" : data.kind,
      rank: count ?? 0,
    });
    return { ok: true };
  });

async function requireCircleEditor(circleId: string, userId: string) {
  const { data: c } = await db.from("circles").select("group_id, owner_user_id").eq("id", circleId).single();
  if (!c) throw new Error("Circle not found");
  if (c.owner_user_id === null) await requireRole(c.group_id, userId, ["admin", "owner"]);
  else if (c.owner_user_id !== userId) throw new Error("That's not your circle");
  return c.group_id;
}

export const deleteCircle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ circleId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireCircleEditor(data.circleId, context.userId);
    await db.from("circles").delete().eq("id", data.circleId);
    return { ok: true };
  });

export const setCircleMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ circleId: uuid, userId: uuid, add: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const groupId = await requireCircleEditor(data.circleId, context.userId);
    if (data.add) {
      await requireRole(groupId, data.userId);
      await db.from("circle_members").upsert({ circle_id: data.circleId, user_id: data.userId }, { ignoreDuplicates: true });
    } else {
      await db.from("circle_members").delete().eq("circle_id", data.circleId).eq("user_id", data.userId);
    }
    return { ok: true };
  });

/** A person leaves every circle they're in for a group. */
export const leaveCircles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: circles } = await db.from("circles").select("id").eq("group_id", data.groupId);
    const ids = (circles ?? []).map((c) => c.id);
    if (ids.length) await db.from("circle_members").delete().in("circle_id", ids).eq("user_id", context.userId);
    return { ok: true };
  });

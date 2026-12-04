import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { getRoles, requireRole } from "./access.server";
import { syncTeamGames } from "./schedule.server";
import { nextSeason } from "./season-rollover";

const uuid = z.string().uuid();

function code() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
}

/** Remembers the group the person last used so sign-in lands there. */
export const setLastGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await getRoles(data.groupId, context.userId);
    if (!roles.length) return { ok: false };
    await db.from("profiles").update({ last_group_id: data.groupId }).eq("id", context.userId);
    return { ok: true };
  });

/**
 * Creates next season's group for the same team, copying members, roles, shares, dues,
 * season cost, ticket package and circles. Assignments, trades and ledger start fresh,
 * and invitees who never joined are left behind.
 */
export const createNextSeason = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid, name: z.string().trim().min(1).max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["owner", "admin"]);
    const { data: old } = await db.from("groups").select("*, teams(*)").eq("id", data.groupId).single();
    if (!old) throw new Error("Group not found");
    const team = old.teams as unknown as {
      external_id: number; league_id: number; season: string; name: string; logo: string | null; code: string | null;
      venue_lat: number | null; venue_lng: number | null; primary_color: string | null; secondary_color: string | null;
    } | null;
    const season = nextSeason(old.season);

    let teamId: string | null = null;
    if (team) {
      const { data: t, error } = await db
        .from("teams")
        .upsert({
          external_id: team.external_id, league_id: team.league_id, season, name: team.name, logo: team.logo, code: team.code,
          venue_lat: team.venue_lat, venue_lng: team.venue_lng, primary_color: team.primary_color, secondary_color: team.secondary_color,
        }, { onConflict: "external_id,league_id,season" })
        .select("id")
        .single();
      if (error || !t) throw new Error("Couldn't set up next season's team");
      teamId = t.id;
    }

    const { data: g, error } = await db
      .from("groups")
      .insert({
        name: data.name, team_id: teamId, season, cost_cents: old.cost_cents, tier_hours: old.tier_hours, payment_hours: old.payment_hours,
        transfers_by: old.transfers_by, member_code: code(), friend_code: code(), created_by: context.userId, plan_type: "full",
        assign_method: old.assign_method, split_people_count: old.split_people_count, equal_rebalance: old.equal_rebalance,
        view_lat: old.view_lat, view_lng: old.view_lng,
      })
      .select("id")
      .single();
    if (error || !g) throw new Error("Couldn't create next season's group");

    const [members, roles, pkg, contacts] = await Promise.all([
      db.from("group_members").select("user_id, share_weight, dues_cents, color").eq("group_id", old.id),
      db.from("group_roles").select("user_id, role").eq("group_id", old.id),
      db.from("packages").select("section, row_label, seats, extras").eq("group_id", old.id).maybeSingle(),
      db.from("circle_contacts").select("owner_user_id, first_name, last_name, email, phone, user_id").eq("group_id", old.id),
    ]);
    if (members.data?.length) await db.from("group_members").insert(members.data.map((m) => ({ ...m, group_id: g.id })));
    if (roles.data?.length) await db.from("group_roles").insert(roles.data.map((r) => ({ ...r, group_id: g.id })));
    await db.from("packages").insert({ group_id: g.id, ...(pkg.data ?? {}) });
    if (contacts.data?.length) await db.from("circle_contacts").insert(contacts.data.map((c) => ({ ...c, group_id: g.id })));

    // The schedule may not be published yet; the group page fills games in once it is.
    let scheduleReady = false;
    if (teamId) {
      try {
        await syncTeamGames(teamId);
        const { count } = await db.from("team_games").select("id", { count: "exact", head: true }).eq("team_id", teamId);
        scheduleReady = (count ?? 0) > 0;
      } catch {
        scheduleReady = false;
      }
    }
    return { id: g.id, scheduleReady };
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { sortTeamsByCity, waitlistEntrySchema } from "@/lib/waitlist-entry";

const LEAGUES: Record<number, string> = { 1: "MLB", 12: "NBA", 57: "NHL" };

async function assertSiteAdmin(userId: string) {
  const { data } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("You don't have permission to do that");
}

/** Teams for the public waitlist form (names only). */
export const listWaitlistTeams = createServerFn({ method: "GET" }).handler(async () => {
  const { data } = await db.from("teams").select("id, name, league_id").order("name");
  const seen = new Set<string>();
  const unique = (data ?? [])
    .filter((t) => (seen.has(`${t.league_id}:${t.name}`) ? false : (seen.add(`${t.league_id}:${t.name}`), true)))
    .map((t) => ({ id: t.id, name: t.name, league: LEAGUES[t.league_id] ?? "Other" }));
  return sortTeamsByCity(unique);
});

export const joinWaitlist = createServerFn({ method: "POST" })
  .inputValidator((d) => waitlistEntrySchema.parse(d))
  .handler(async ({ data }) => {
    const { data: existing } = await db.from("waitlist").select("status").ilike("email", data.email).maybeSingle();
    if (existing) return { status: existing.status as "waiting" | "approved", already: true };
    const { error } = await db.from("waitlist").insert({
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      group_size: data.group_size,
      team_id: data.team_id ?? null,
      custom_team: data.team_id ? null : (data.custom_team ?? null),
      custom_league: data.team_id ? null : (data.custom_league ?? null),
      source: data.source ?? null,
    });
    if (error) {
      console.error("[waitlist] insert failed", error.message);
      throw new Error("Couldn't save that right now. Try again in a minute.");
    }
    return { status: "waiting" as const, already: false };
  });

export const amSiteAdmin = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => {
    const { data } = await db.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    return { admin: !!data };
  });

export const listWaitlist = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => {
    await assertSiteAdmin(context.userId);
    const { data } = await db
      .from("waitlist")
      .select("id, first_name, last_name, email, group_size, status, approved_at, created_at, custom_team, custom_league, source, teams(name, league_id)")
      .order("created_at", { ascending: false });
    return (data ?? []).map((r) => {
      const team = r.teams as unknown as { name: string; league_id: number } | null;
      return {
        id: r.id,
        name: `${r.first_name} ${r.last_name}`.trim(),
        email: r.email,
        groupSize: r.group_size,
        status: r.status as "waiting" | "approved",
        approvedAt: r.approved_at,
        createdAt: r.created_at,
        source: r.source,
        team: team
          ? `${team.name} (${LEAGUES[team.league_id] ?? ""})`
          : r.custom_team
            ? `${r.custom_team} (${r.custom_league ?? ""})`
            : "—",
      };
    });
  });

export const setWaitlistStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.userId);
    const patch = data.approve
      ? { status: "approved", approved_at: new Date().toISOString(), approved_by: context.userId }
      : { status: "waiting", approved_at: null, approved_by: null };
    const { data: row, error } = await db.from("waitlist").update(patch).eq("id", data.id).select("id, email, first_name").single();
    if (error || !row) throw new Error("Couldn't update that entry");
    let emailed = false;
    if (data.approve) {
      const { sendEmail } = await import("./email.server");
      const { requestOrigin } = await import("./origin.server");
      const origin = requestOrigin() ?? "https://rowbird.app";
      const { renderEmail, waitlistApprovedEmail } = await import("./email-templates.server");
      emailed = await sendEmail({ to: row.email, label: "waitlist-approved", ...renderEmail(waitlistApprovedEmail({ firstName: row.first_name, signupPath: `/auth?approved=${row.id}` }), { origin }) });
    }
    return { emailed };
  });

/** Resolves a personal sign-up link (group invite or waitlist approval) to its locked email. */
export const resolveSignupLink = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ kind: z.enum(["invite", "approved"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    if (data.kind === "invite") {
      const { data: inv } = await db.from("group_invites").select("email, name").eq("id", data.id).is("accepted_by", null).maybeSingle();
      if (!inv) return null;
      const [first = "", ...rest] = (inv.name ?? "").trim().split(/\s+/);
      return { email: inv.email.toLowerCase(), firstName: first, lastName: rest.join(" ") };
    }
    const { data: w } = await db.from("waitlist").select("email, first_name, last_name").eq("id", data.id).eq("status", "approved").maybeSingle();
    if (!w) return null;
    return { email: w.email.toLowerCase(), firstName: w.first_name, lastName: w.last_name };
  });

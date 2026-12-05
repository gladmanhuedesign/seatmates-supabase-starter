import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { MEMBER_ROLES, requireRole } from "./access.server";
import { signMapkitToken } from "./mapkit.server";

const coord = { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) };

export const getMapkitToken = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .handler(async () => ({ token: await signMapkitToken() }));

/** First lookup of a team's stadium location is cached on the team for everyone. */
export const saveTeamVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid(), ...coord }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { data: g } = await db.from("groups").select("team_id").eq("id", data.groupId).single();
    if (!g?.team_id) return { ok: false };
    await db.from("teams").update({ venue_lat: data.lat, venue_lng: data.lng }).eq("id", g.team_id).is("venue_lat", null);
    return { ok: true };
  });

/** Admins can move the stadium view to a better spot, or pass nulls to go back to automatic. */
export const setGroupView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ groupId: z.string().uuid(), lat: coord.lat.nullable(), lng: coord.lng.nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, ["admin", "owner"]);
    await db.from("groups").update({ view_lat: data.lat, view_lng: data.lng }).eq("id", data.groupId);
    return { ok: true };
  });

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listDemoGroups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (roleError || role?.role !== "admin") throw new Error("Only platform admins can review demo groups");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data, error } = await db.from("groups").select("id, name, season, cost_cents, split_people_count, teams(name)").eq("is_demo", true).order("name");
    if (error) throw new Error("Couldn't load demo groups");
    return (data ?? []).map((group) => ({ id: group.id, name: group.name, season: group.season, costCents: group.cost_cents, memberCount: group.split_people_count, team: group.teams?.name ?? "" }));
  });

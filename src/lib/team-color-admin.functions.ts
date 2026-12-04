import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { colorsFor, colorsFromRow } from "./team-colors";
import { paletteForEdit, teamColorEditSchema } from "./team-color-editor";

export const listAdminTeamColors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (roleError || admin?.role !== "admin") throw new Error("Only Rowbird admins can manage team colors");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: teams, error }, { data: settings, error: settingsError }] = await Promise.all([
      db.from("teams").select("name, code, league_id, primary_color, secondary_color, pill_border_color, pill_background_color, pill_text_color, season").order("season", { ascending: false }),
      db.from("team_color_settings").select("league_id, code, customized"),
    ]);
    if (error || settingsError) throw new Error("Couldn't load team colors");
    const customized = new Set((settings ?? []).filter((s) => s.customized).map((s) => `${s.league_id}:${s.code}`));
    const seen = new Set<string>();
    return (teams ?? []).flatMap((t) => {
      const key = `${t.league_id}:${t.code}`;
      const colors = colorsFromRow(t);
      const original = colorsFor(t.league_id, t.code);
      if (!t.code || !colors || !original || seen.has(key)) return [];
      seen.add(key);
      return [{ key, name: t.name, code: t.code, leagueId: t.league_id, colors, original, customized: customized.has(key) }];
    }).sort((a, b) => a.name.localeCompare(b.name));
  });

export const saveAdminTeamColors = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => teamColorEditSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (roleError || admin?.role !== "admin") throw new Error("Only Rowbird admins can manage team colors");
    const palette = paletteForEdit(data);
    const pill = "pill" in palette ? palette.pill : undefined;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db.from("team_color_settings").upsert({
      league_id: data.leagueId, code: data.code, primary_color: palette.primary,
      secondary_color: palette.secondary, customized: palette.customized,
      pill_border_color: pill?.border ?? null,
      pill_background_color: pill?.background ?? null,
      pill_text_color: pill?.text ?? null,
    }, { onConflict: "league_id,code" });
    if (error) throw new Error("Couldn't save team colors. Try again.");
    return palette;
  });
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const searchEmulationUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ search: z.string().trim().max(80).default("") }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: role, error } = await context.supabase.from("user_roles").select("role")
      .eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (error || role?.role !== "admin") throw new Error("Only platform admins can emulate users");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    let query = db.from("profiles").select("id, display_name, first_name, last_name, avatar_path, avatar_url")
      .neq("id", context.userId).order("display_name").limit(30);
    const search = data.search.replace(/[%_\\]/g, "");
    if (search) query = query.ilike("display_name", `%${search}%`);
    const { data: rows, error: readError } = await query;
    if (readError) throw new Error("Couldn't load users");
    const { avatarUrlFor } = await import("./avatar.server");
    return Promise.all((rows ?? []).map(async (row) => ({
      id: row.id, name: row.display_name || `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim() || "Member",
      avatar: await avatarUrlFor(row),
    })));
  });
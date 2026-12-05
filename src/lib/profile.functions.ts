import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

export const getMe = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => {
    const { data } = await db.from("profiles").select("*").eq("id", context.userId).maybeSingle();
    const row = data ?? (context.emulating ? null : (await db.from("profiles").insert({ id: context.userId }).select("*").single()).data);
    if (!row) throw new Error("Couldn't load your profile");
    const { avatarUrlFor } = await import("./avatar.server");
    const { data: identity } = await db.auth.admin.getUserById(context.userId);
    return { ...row, avatar: await avatarUrlFor(row), authEmail: identity.user?.email ?? null };
  });

const handle = z.string().trim().max(80).optional().transform((v) => (v ? v : null));
const profileSchema = z.object({
  first_name: z.string().trim().min(1, "Add your first name").max(40),
  last_name: z.string().trim().min(1, "Add your last name").max(40),
  avatar_url: z.string().trim().url().max(500).or(z.literal("")).optional().transform((v) => (v ? v : null)),
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => profileSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db
      .from("profiles")
      .upsert({ id: context.userId, ...data, display_name: `${data.first_name} ${data.last_name}` });
    if (error) throw new Error("Couldn't save your profile");
    return { ok: true };
  });

/**
 * Points the profile at a photo the member just uploaded.
 * Only a path inside the member's own folder is accepted, so nobody can
 * attach someone else's photo to their profile.
 */
export const setAvatarPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ path: z.string().trim().min(1).max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${context.userId}/`)) throw new Error("That photo isn't yours");
    const { error } = await db.from("profiles").update({ avatar_path: data.path }).eq("id", context.userId);
    if (error) throw new Error("Couldn't save your photo");
    return { ok: true };
  });

export const clearAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await db.from("profiles").update({ avatar_path: null }).eq("id", context.userId);
    if (error) throw new Error("Couldn't remove your photo");
    try {
      await db.storage.from("avatars").remove([`${context.userId}/avatar.jpg`]);
    } catch {
      // The profile is already clean; an orphaned file is not worth failing over.
    }
    return { ok: true };
  });

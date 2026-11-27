import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

export const getMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await db.from("profiles").select("*").eq("id", context.userId).maybeSingle();
    if (!data) {
      const { data: created } = await db.from("profiles").insert({ id: context.userId }).select("*").single();
      return created!;
    }
    return data;
  });

const handle = z.string().trim().max(80).optional().transform((v) => (v ? v : null));
const profileSchema = z.object({
  first_name: z.string().trim().min(1, "Add your first name").max(40),
  last_name: z.string().trim().min(1, "Add your last name").max(40),
  avatar_url: z.string().trim().url().max(500).or(z.literal("")).optional().transform((v) => (v ? v : null)),
  transfer_email: z.string().trim().email().max(200).or(z.literal("")).optional().transform((v) => (v ? v : null)),
  venmo: handle,
  cashapp: handle,
  paypal: handle,
  zelle: handle,
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => profileSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db.from("profiles").upsert({ id: context.userId, ...data, display_name: `${data.first_name} ${data.last_name}` });
    if (error) throw new Error("Couldn't save your profile");
    return { ok: true };
  });

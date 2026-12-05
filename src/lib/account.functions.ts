import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireNoEmulationAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

const handle = z.string().trim().max(80).optional().transform((v) => (v ? v : null));

/** Settings page: the email used for ticket transfers plus the three notification switches. */
export const updateSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        transfer_email: z.string().trim().email().max(200).or(z.literal("")).optional().transform((v) => (v ? v : null)),
        notify_offers: z.boolean(),
        notify_trades: z.boolean(),
        notify_group: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await db.from("profiles").upsert({ id: context.userId, ...data }, { onConflict: "id" });
    if (error) throw new Error("Couldn't save your settings");
    return { ok: true };
  });

/** Payment handles page: what a buyer sees during a handoff with you. */
export const updateHandles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ venmo: handle, cashapp: handle, paypal: handle, zelle: handle }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await db.from("profiles").upsert({ id: context.userId, ...data }, { onConflict: "id" });
    if (error) throw new Error("Couldn't save your payment handles");
    return { ok: true };
  });

/**
 * Password change. The current password is checked by signing in with it on a
 * throwaway client, so a stolen session alone can't take over the account.
 */
export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        currentPassword: z.string().min(1, "Enter your current password").max(200),
        newPassword: z.string().min(8, "Use at least 8 characters").max(200),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Sign-in isn't set up on this server yet");

    const { data: userRow, error: userErr } = await db.auth.admin.getUserById(context.userId);
    const email = userRow.user?.email;
    if (userErr || !email) throw new Error("This account doesn't use an email password");

    const provider = (userRow.user?.app_metadata as { provider?: string } | undefined)?.provider;
    if (provider && provider !== "email") throw new Error("You sign in without a password, so there's nothing to change here");

    const check = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ email, password: data.currentPassword }),
    });
    if (check.status === 400 || check.status === 401 || check.status === 422) throw new Error("That current password isn't right");
    if (!check.ok) throw new Error("Couldn't check your password just now — try again in a minute");

    const { error } = await db.auth.admin.updateUserById(context.userId, { password: data.newPassword });
    if (error) throw new Error("Couldn't change your password");
    return { ok: true };
  });

/**
 * Delete this account and everything attached to it.
 * Blocked while the person is the only owner of a group, so a group can't be
 * left with nobody able to run it.
 */
export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireNoEmulationAuth])
  .inputValidator((d) => z.object({ confirmEmail: z.string().trim().email().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: userRow, error: userErr } = await db.auth.admin.getUserById(context.userId);
    const email = userRow.user?.email;
    if (userErr || !email) throw new Error("Couldn't find your account");
    if (email.toLowerCase() !== data.confirmEmail.toLowerCase()) throw new Error("That email doesn't match your account");

    const { data: owned } = await db.from("group_roles").select("group_id").eq("user_id", context.userId).eq("role", "owner");
    const ownedIds = [...new Set((owned ?? []).map((r) => r.group_id))];
    if (ownedIds.length) {
      const { data: owners } = await db.from("group_roles").select("group_id").in("group_id", ownedIds).eq("role", "owner");
      const seen = new Map<string, number>();
      (owners ?? []).forEach((o) => seen.set(o.group_id, (seen.get(o.group_id) ?? 0) + 1));
      const lonely = ownedIds.filter((g) => (seen.get(g) ?? 0) < 2);
      if (lonely.length) {
        const { data: gs } = await db.from("groups").select("name").in("id", lonely);
        const names = (gs ?? []).map((g) => g.name).filter(Boolean).join(", ");
        throw new Error(`You're the only owner of ${names || "a group"}. Hand ownership to someone else first.`);
      }
    }

    try {
      const { data: files } = await db.storage.from("avatars").list(context.userId, { limit: 100 });
      const paths = (files ?? []).map((f) => `${context.userId}/${f.name}`);
      if (paths.length) await db.storage.from("avatars").remove(paths);
    } catch {
      // Photos are never worth blocking an account deletion over.
    }

    const { error } = await db.auth.admin.deleteUser(context.userId);
    if (error) throw new Error("Couldn't delete your account");
    return { ok: true };
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireSupabaseAuth as requireEmulationAuth } from "./emulation-auth";

// Circle Friends call SECURITY DEFINER RPCs with the user's own session (shared with the native app);
// see AGENTS.md for why this differs from the admin-client pattern.

/** Links circle contacts to the signed-in user by verified email/phone. Never throws. */
export const linkMyContacts = createServerFn({ method: "POST" })
  .middleware([requireEmulationAuth])
  .handler(async ({ context }) => {
    try {
      if (context.emulating) {
        const { data } = await friendRpc(context, "friend_is_linked", {});
        return { linked: 0, isFriend: !!data };
      }
      const { data: linked, error } = await context.supabase.rpc("friend_link_contacts");
      if (error) throw error;
      const { data: isFriend } = await friendRpc(context, "friend_is_linked", {});
      return { linked: linked ?? 0, isFriend: !!isFriend };
    } catch (e) {
      console.error("friend_link_contacts failed", e);
      return { linked: 0, isFriend: false };
    }
  });

const tokenInput = z.object({ token: z.string().regex(/^[a-f0-9]{48}$/) });

/** Public: the contact's own name and address for a claim link, so sign-in can lock it. */
export const getClaimSignup = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenInput.parse(d))
  .handler(async ({ data }) => {
    const { loadClaimSignup } = await import("./contact-claims.server");
    return loadClaimSignup(data.token);
  });

/** Signed in: whether this claim link's contact is linked to the viewer. */
export const getClaimViewer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => tokenInput.parse(d))
  .handler(async ({ data, context }) => {
    const { loadClaimViewer } = await import("./contact-claims.server");
    return loadClaimViewer(data.token, context.userId);
  });

// ---- Phase 2: friend home, offer, claim/pass, notifications (RPCs shared with the native app) ----

export type FriendOfferStatus = "open" | "claimed" | "passed" | "expired" | "withdrawn" | "closed" | "awarded" | "completed";
export type FriendOfferItem = {
  handoff?: FriendHandoff | null;
  offer_id: string;
  status: FriendOfferStatus;
  my_answer: "claimed" | "passed" | null;
  can_respond: boolean;
  game: { team: string; opponent: string; opponent_logo: string | null; starts_at: string; venue: string | null };
  seat_package: { section: string | null; row: string | null; extras: string | null };
  seats: string[];
  price_cents: number;
  note: string;
  group_name: string;
  offered_by: { full_name: string; avatar_url: string | null; avatar_path: string | null };
};
export type FriendHome = { offers_for_you: FriendOfferItem[]; your_games: FriendOfferItem[]; past: FriendOfferItem[]; unread_notifications: number };
export type FriendNotification = { id: string; kind: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string };

/** Turns private avatar paths into short-lived URLs; the RPC returns the path for clients that sign it themselves. */
async function withAvatars(items: FriendOfferItem[]) {
  const { signedAvatarUrls } = await import("./avatar.server");
  const signed = await signedAvatarUrls(items.map((i) => (i.offered_by.avatar_url ? null : i.offered_by.avatar_path)));
  return items.map((i) => ({ ...i, offered_by: { ...i.offered_by, avatar_url: i.offered_by.avatar_url ?? (i.offered_by.avatar_path ? signed.get(i.offered_by.avatar_path) ?? null : null) } }));
}

type FriendCtx = { userId: string; emulating: boolean; supabase?: unknown };

/**
 * Calls a friend RPC as the signed-in user, or — when a verified admin is emulating — the server-only
 * `*_for` twin with the emulated user's id (the middleware has already checked the admin's own role).
 */
async function friendRpc(context: FriendCtx, name: string, args: Record<string, unknown>) {
  if (context.emulating) {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    return (db.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string } | null }>)(`${name}_for`, { p_user: context.userId, ...args });
  }
  const client = context.supabase as { rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string } | null }> };
  return client.rpc(name, args);
}

function rpcError(error: { message?: string } | null) {
  return new Error(error?.message || "Something went wrong");
}

export const getFriendHome = createServerFn({ method: "GET" })
  .middleware([requireEmulationAuth])
  .handler(async ({ context }) => {
    const { data, error } = await friendRpc(context, "friend_home", {});
    if (error) throw rpcError(error);
    const home = data as unknown as FriendHome;
    const { data: isFriend } = await friendRpc(context, "friend_is_linked", {});
    return { ...home, isFriend: !!isFriend, offers_for_you: await withAvatars(home.offers_for_you), your_games: await withAvatars(home.your_games), past: await withAvatars(home.past) };
  });

const offerInput = z.object({ offerId: z.string().uuid() });

export const getFriendOffer = createServerFn({ method: "POST" })
  .middleware([requireEmulationAuth])
  .inputValidator((d) => offerInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await friendRpc(context, "friend_offer", { p_offer_id: data.offerId });
    if (error) return null;
    return (await withAvatars([row as unknown as FriendOfferItem]))[0] ?? null;
  });

export const respondFriendOffer = createServerFn({ method: "POST" })
  .middleware([requireEmulationAuth])
  .inputValidator((d) => offerInput.extend({ answer: z.enum(["claim", "pass"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: res, error } = context.emulating
      ? await friendRpc(context, "friend_respond", { p_offer_id: data.offerId, p_answer: data.answer })
      : await friendRpc(context, data.answer === "claim" ? "friend_claim" : "friend_pass", { p_offer_id: data.offerId });
    if (error) throw rpcError(error);
    const result = res as unknown as { answer: "claimed" | "passed"; newly: boolean; notification_id?: string | null };
    if (result.newly && result.notification_id) {
      const { emailNotificationCopy } = await import("./notifications.server");
      await emailNotificationCopy(result.notification_id);
    }
    return { answer: result.answer };
  });

export const getFriendNotifications = createServerFn({ method: "POST" })
  .middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ before: z.string().datetime({ offset: true }).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await friendRpc(context, "friend_notifications", data.before ? { p_before: data.before } : {});
    if (error) throw rpcError(error);
    return rows as unknown as FriendNotification[];
  });

export const markFriendNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: n, error } = await friendRpc(context, "friend_mark_read", { p_ids: data.ids });
    if (error) throw rpcError(error);
    return { marked: n ?? 0 };
  });


export type FriendHandoff = { id: string; status: string; amount_cents: number; pay_deadline: string | null; app_used: string | null; paid_at: string | null; confirmed_at: string | null; tickets_sent_at: string | null; received_at: string | null; payment_handles: { venmo: string | null; cashapp: string | null; paypal: string | null; zelle: string | null } | null };
export const FRIEND_PAYMENT_APPS = ["Venmo", "Cash App", "Zelle", "PayPal", "Apple Cash", "Other"] as const;
export const markFriendPaid = createServerFn({ method: "POST" }).middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ handoffId: z.string().uuid(), app: z.enum(FRIEND_PAYMENT_APPS) }).parse(d))
  .handler(async ({ data, context }) => { const r = await friendRpc(context, "friend_mark_paid", { p_handoff_id: data.handoffId, p_app: data.app }); if (r.error) throw rpcError(r.error); const { deliverFriendHandoff } = await import("./friend-delivery.server"); await deliverFriendHandoff(data.handoffId); return r.data as { status: string }; });
export const confirmFriendReceived = createServerFn({ method: "POST" }).middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ handoffId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => { const r = await friendRpc(context, "friend_confirm_received", { p_handoff_id: data.handoffId }); if (r.error) throw rpcError(r.error); const { deliverFriendHandoff } = await import("./friend-delivery.server"); await deliverFriendHandoff(data.handoffId); return r.data as { status: string }; });
export const awardFriend = createServerFn({ method: "POST" }).middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ offerId: z.string().uuid(), contactId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => { const r = await friendRpc(context, "holder_award_friend", { p_offer_id: data.offerId, p_contact_id: data.contactId }); if (r.error) throw rpcError(r.error); const { deliverFriendHandoff } = await import("./friend-delivery.server"); const result = r.data as { handoff_id: string; status: string }; await deliverFriendHandoff(result.handoff_id); return result; });
export const holderFriendStep = createServerFn({ method: "POST" }).middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ handoffId: z.string().uuid(), action: z.enum(["record_paid", "confirm_paid", "deny_paid", "tickets_sent", "record_received"]), app: z.enum(FRIEND_PAYMENT_APPS).optional() }).parse(d))
  .handler(async ({ data, context }) => { const r = await friendRpc(context, "holder_friend_step", { p_handoff_id: data.handoffId, p_action: data.action, p_app: data.app ?? null }); if (r.error) throw rpcError(r.error); const { deliverFriendHandoff } = await import("./friend-delivery.server"); await deliverFriendHandoff(data.handoffId); return r.data as { status: string }; });
export type HolderFriendHistoryItem = { handoff_id: string; offer_id: string; friend_name: string; friend_user_id: string | null; friend_contact_id: string | null; status: string; amount_cents: number; app_used: string | null; paid_at: string | null; confirmed_at: string | null; pay_deadline: string | null; tickets_sent_at: string | null; received_at: string | null };
export const getHolderFriendHistory = createServerFn({ method: "GET" }).middleware([requireEmulationAuth])
  .handler(async ({ context }) => { const r = await friendRpc(context, "holder_friend_history", {}); if (r.error) throw rpcError(r.error); return r.data as HolderFriendHistoryItem[]; });
export type FriendThreadPerson = { user_id: string; full_name: string; avatar_url: string | null; avatar_path: string | null };
export type FriendThread = { conversation_id: string; offer_id: string; group_name: string; holder: FriendThreadPerson; friend?: FriendThreadPerson; messages: { id: string; sender_id: string | null; kind: "user" | "system"; body: string; created_at: string }[]; has_older: boolean; muted: boolean; unread: number; blocked_by_me: boolean; blocked_by_them: boolean };
export type FriendThreadListItem = { conversation_id: string; offer_id: string; group_name: string; holder: FriendThreadPerson; last_message: string | null; last_message_at: string; unread: number };
export const getFriendThread = createServerFn({ method: "POST" }).middleware([requireEmulationAuth])
  .inputValidator((d) => z.object({ offerId: z.string().uuid(), before: z.string().datetime({ offset: true }).optional() }).parse(d))
  .handler(async ({ data, context }) => { const r = await friendRpc(context, "friend_thread", { p_offer_id: data.offerId, p_before: data.before ?? null }); if (r.error) throw rpcError(r.error); const row = r.data as FriendThread; const { avatarUrlFor } = await import("./avatar.server"); row.holder.avatar_url = await avatarUrlFor(row.holder); return row; });
export const getFriendThreads = createServerFn({ method: "GET" }).middleware([requireEmulationAuth])
  .handler(async ({ context }) => { const r = await friendRpc(context, "friend_threads", {}); if (r.error) throw rpcError(r.error); const { avatarUrlFor } = await import("./avatar.server"); return Promise.all((r.data as FriendThreadListItem[]).map(async (i) => ({ ...i, holder: { ...i.holder, avatar_url: await avatarUrlFor(i.holder) } }))); });

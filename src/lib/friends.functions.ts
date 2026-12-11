import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Circle Friends call SECURITY DEFINER RPCs with the user's own session (shared with the native app);
// see AGENTS.md for why this differs from the admin-client pattern.

/** Links circle contacts to the signed-in user by verified email/phone. Never throws. */
export const linkMyContacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const { data: linked, error } = await context.supabase.rpc("friend_link_contacts");
      if (error) throw error;
      const { data: isFriend } = await context.supabase.rpc("friend_is_linked");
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

export type FriendOfferStatus = "open" | "claimed" | "passed" | "expired" | "withdrawn" | "closed";
export type FriendOfferItem = {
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

function rpcError(error: { message?: string } | null) {
  return new Error(error?.message || "Something went wrong");
}

export const getFriendHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("friend_home");
    if (error) throw rpcError(error);
    const home = data as unknown as FriendHome;
    const { data: isFriend } = await context.supabase.rpc("friend_is_linked");
    return { ...home, isFriend: !!isFriend, offers_for_you: await withAvatars(home.offers_for_you), your_games: await withAvatars(home.your_games), past: await withAvatars(home.past) };
  });

const offerInput = z.object({ offerId: z.string().uuid() });

export const getFriendOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => offerInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("friend_offer", { p_offer_id: data.offerId });
    if (error) return null;
    return (await withAvatars([row as unknown as FriendOfferItem]))[0] ?? null;
  });

export const respondFriendOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => offerInput.extend({ answer: z.enum(["claim", "pass"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc(data.answer === "claim" ? "friend_claim" : "friend_pass", { p_offer_id: data.offerId });
    if (error) throw rpcError(error);
    const result = res as unknown as { answer: "claimed" | "passed"; newly: boolean; notification_id?: string | null };
    if (result.newly && result.notification_id) {
      const { emailNotificationCopy } = await import("./notifications.server");
      await emailNotificationCopy(result.notification_id);
    }
    return { answer: result.answer };
  });

export const getFriendNotifications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ before: z.string().datetime({ offset: true }).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("friend_notifications", data.before ? { p_before: data.before } : {});
    if (error) throw rpcError(error);
    return rows as unknown as FriendNotification[];
  });

export const markFriendNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: n, error } = await context.supabase.rpc("friend_mark_read", { p_ids: data.ids });
    if (error) throw rpcError(error);
    return { marked: n ?? 0 };
  });

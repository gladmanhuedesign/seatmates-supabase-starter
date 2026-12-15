import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { notify } from "./notifications.server";

/** Link a linked Friend follows for an offer (they sign in there); unlinked contacts keep /claim/<token>. */
export function friendOfferPath(offerId: string) {
  return `/friend/offer/${offerId}`;
}

/** In-app notice for linked Friends when an offer reaches them. Their email/text goes out with the contact delivery. */
export async function notifyFriendsOfferSent(offerId: string, groupId: string, friendIds: string[], holder: string, summary: string) {
  if (!friendIds.length) return;
  await notify(friendIds, { groupId, kind: "offer", title: `${holder} offered you a game`, body: summary, link: friendOfferPath(offerId), inAppOnly: true });
}

/** Tells linked Friends who haven't passed that an offer is no longer available. Never throws. */
export async function notifyFriendsOfferClosed(offerId: string, reason: "withdrawn" | "taken", exclude: string[] = []) {
  if (reason === "withdrawn") {
    const { data: notices } = await db.from("notifications").select("id").like("event_key", `circle-closed:${offerId}:%`);
    const { emailNotificationCopy } = await import("./notifications.server");
    await Promise.all((notices ?? []).map((n) => emailNotificationCopy(n.id)));
    return; // SQL circle_offer_events is the single notification writer.
  }
  try {
    const [{ data: invites }, { data: offer }] = await Promise.all([
      db.from("offer_contact_invites").select("friend_user_id").eq("offer_id", offerId).not("friend_user_id", "is", null).not("contact_id", "is", null).is("passed_at", null),
      db.from("offers").select("group_id, team_games(opponent_name)").eq("id", offerId).maybeSingle(),
    ]);
    const ids = [...new Set((invites ?? []).map((r) => r.friend_user_id as string))].filter((id) => !exclude.includes(id));
    if (!ids.length || !offer) return;
    const opponent = (offer.team_games as unknown as { opponent_name?: string } | null)?.opponent_name ?? "your";
    await notify(ids, {
      groupId: offer.group_id,
      kind: "offer",
      title: `The ${opponent} game is no longer available`,
      body: "Someone else got this one.",
      link: friendOfferPath(offerId),
    });
  } catch (e) {
    console.error("[friends] closed notice failed", e);
  }
}

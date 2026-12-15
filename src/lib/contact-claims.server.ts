import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { isDemoGroup } from "./demo.server";
import { emailNotificationCopy } from "./notifications.server";
import { seatLine } from "./seat-line";

async function inviteByToken(token: string) {
  const { data } = await db
    .from("offer_contact_invites")
    .select("id, contact_id, offer_id, viewed_at, claimed_at, passed_at, circle_contacts(first_name, last_name, email, phone), offers(id, group_id, holder_id, status, seats, price_cents, note, team_games(starts_at, opponent_name, teams(name)))")
    .eq("token", token)
    .maybeSingle();
  if (data?.offers && await isDemoGroup(data.offers.group_id)) return null;
  return data;
}

type OfferRow = {
  id: string; group_id: string; holder_id: string; status: string; seats: string[]; price_cents: number; note: string;
  team_games: { starts_at: string; opponent_name: string; teams: { name: string } | null } | null;
};
type ContactRow = { first_name: string; last_name: string; email: string | null; phone: string | null };

async function holderFirstName(userId: string) {
  const { data } = await db.from("profiles").select("first_name, display_name").eq("id", userId).maybeSingle();
  return data?.first_name || data?.display_name || "A friend";
}

/** Group name and the offering member's full name and photo, matching the friend pages. */
async function claimOrigin(groupId: string, holderId: string) {
  const [{ data: g }, { data: p }] = await Promise.all([
    db.from("groups").select("name").eq("id", groupId).maybeSingle(),
    db.from("profiles").select("first_name, last_name, display_name, avatar_url, avatar_path").eq("id", holderId).maybeSingle(),
  ]);
  const full = [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();
  const { avatarUrlFor } = await import("./avatar.server");
  return { groupName: g?.name ?? null, holderFullName: full || p?.display_name || "A friend", holderAvatarUrl: p ? await avatarUrlFor(p) : null };
}

export async function loadContactClaim(token: string) {
  const invite = await inviteByToken(token);
  if (!invite) return null;
  const offer = invite.offers as unknown as OfferRow | null;
  const contact = invite.circle_contacts as unknown as ContactRow | null;
  if (!offer || !contact) return null;
  if (!invite.viewed_at) await db.from("offer_contact_invites").update({ viewed_at: new Date().toISOString() }).eq("id", invite.id);
  const game = offer.team_games;
  const { data: pkgRow } = await db.from("packages").select("section, row_label, extras").eq("group_id", offer.group_id).maybeSingle();
  const { data: h } = invite.contact_id ? await db.from("handoffs").select("status, amount_cents, pay_deadline, app_used").eq("offer_id", offer.id).eq("friend_contact_id", invite.contact_id).eq("given_to_friend", true).order("created_at", { ascending: false }).limit(1).maybeSingle() : { data: null };
  const handles = h && h.amount_cents > 0 && !["complete", "lapsed"].includes(h.status) ? (await db.from("profiles").select("venmo, cashapp, paypal, zelle").eq("id", offer.holder_id).maybeSingle()).data : null;
  return {
    handoff: h ? { ...h, payment_handles: handles } : null,
    seatLine: seatLine(pkgRow ? { section: pkgRow.section, row: pkgRow.row_label, extras: pkgRow.extras } : null, offer.seats),
    firstName: contact.first_name,
    holder: await holderFirstName(offer.holder_id),
    ...(await claimOrigin(offer.group_id, offer.holder_id)),
    team: game?.teams?.name ?? null,
    opponent: game?.opponent_name ?? null,
    startsAt: game?.starts_at ?? null,
    seats: offer.seats,
    priceCents: offer.price_cents,
    note: offer.note,
    open: offer.status === "open" && !!game && new Date(game.starts_at).getTime() > Date.now(),
    answer: invite.claimed_at ? ("claim" as const) : invite.passed_at ? ("pass" as const) : null,
  };
}

export type InviteResponse = { answer: "claimed" | "passed"; newly: boolean; notification_id?: string | null };

/** The one claim/pass writer (SQL `contact_invite_respond`), shared by the link and signed-in Friends. */
export async function respondToInvite(inviteId: string, answer: "claim" | "pass", origin?: string | null) {
  const { data, error } = await db.rpc("contact_invite_respond", { p_invite_id: inviteId, p_answer: answer });
  if (error) throw new Error(error.message || "Couldn't save your answer");
  const result = data as unknown as InviteResponse;
  if (result.newly && result.notification_id) await emailNotificationCopy(result.notification_id, origin);
  return result;
}

export async function respondToContactClaim(token: string, answer: "claim" | "pass") {
  const invite = await inviteByToken(token);
  if (!invite || !invite.offers || !invite.circle_contacts) throw new Error("This link isn't valid anymore");
  await respondToInvite(invite.id, answer);
  return { ok: true };
}

/** The contact's own details for a claim link (the token is the credential), used to lock sign-in. */
export async function loadClaimSignup(token: string) {
  const invite = await inviteByToken(token);
  const contact = invite?.circle_contacts as unknown as ContactRow | null;
  if (!invite || !contact) return null;
  return { firstName: contact.first_name, lastName: contact.last_name, email: contact.email, phone: contact.phone };
}

/** Signed-in viewer: their name when this link's contact is linked to them, else null. */
export async function loadClaimViewer(token: string, userId: string) {
  const { data } = await db.from("offer_contact_invites").select("circle_contacts(user_id)").eq("token", token).maybeSingle();
  const linkedTo = (data?.circle_contacts as unknown as { user_id: string | null } | null)?.user_id;
  if (!linkedTo || linkedTo !== userId) return null;
  const { data: p } = await db.from("profiles").select("display_name, first_name").eq("id", userId).maybeSingle();
  return { name: p?.display_name || p?.first_name || "you" };
}

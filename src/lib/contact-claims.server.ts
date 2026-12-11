import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { isDemoGroup } from "./demo.server";
import { notify } from "./notifications.server";
import { postSystemMessage } from "./chat-writer.server";
import { seatLine } from "./seat-line";

async function inviteByToken(token: string) {
  const { data } = await db
    .from("offer_contact_invites")
    .select("id, offer_id, viewed_at, claimed_at, passed_at, circle_contacts(first_name, last_name, email, phone), offers(id, group_id, holder_id, status, seats, price_cents, note, team_games(starts_at, opponent_name, teams(name)))")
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

export async function loadContactClaim(token: string) {
  const invite = await inviteByToken(token);
  if (!invite) return null;
  const offer = invite.offers as unknown as OfferRow | null;
  const contact = invite.circle_contacts as unknown as ContactRow | null;
  if (!offer || !contact) return null;
  if (!invite.viewed_at) await db.from("offer_contact_invites").update({ viewed_at: new Date().toISOString() }).eq("id", invite.id);
  const game = offer.team_games;
  const { data: pkgRow } = await db.from("packages").select("section, row_label, extras").eq("group_id", offer.group_id).maybeSingle();
  return {
    seatLine: seatLine(pkgRow ? { section: pkgRow.section, row: pkgRow.row_label, extras: pkgRow.extras } : null, offer.seats),
    firstName: contact.first_name,
    holder: await holderFirstName(offer.holder_id),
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

export async function respondToContactClaim(token: string, answer: "claim" | "pass") {
  const invite = await inviteByToken(token);
  const offer = invite?.offers as unknown as OfferRow | null;
  const contact = invite?.circle_contacts as unknown as ContactRow | null;
  if (!invite || !offer || !contact) throw new Error("This link isn't valid anymore");
  if (offer.status !== "open") throw new Error("Sorry, this game isn't available anymore");
  if (invite.claimed_at || invite.passed_at) return { ok: true };
  const now = new Date().toISOString();
  await db
    .from("offer_contact_invites")
    .update(answer === "claim" ? { claimed_at: now } : { passed_at: now })
    .eq("id", invite.id);
  if (answer === "claim") {
    const name = `${contact.first_name} ${contact.last_name}`;
    const reach = [contact.phone, contact.email].filter(Boolean).join(" · ");
    await notify([offer.holder_id], {
      groupId: offer.group_id,
      kind: "offer",
      title: `${name} wants your game`,
      body: `${name} claimed seat${offer.seats.length === 1 ? "" : "s"} ${offer.seats.join(", ")} vs ${offer.team_games?.opponent_name ?? "your game"}. Reach them at ${reach}.`,
      link: `/offer/${offer.id}`,
    });
    try {
      await postSystemMessage({ groupId: offer.group_id, kind: "offer", offerId: offer.id, body: `${name} (no Rowbird account) claimed this game through a link.` });
    } catch {
      // Chat must never block the claim.
    }
  }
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

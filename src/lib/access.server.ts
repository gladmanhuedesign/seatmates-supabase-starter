import { friendOfferPath, notifyFriendsOfferClosed, notifyFriendsOfferSent } from "./friend-notices.server";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { seatLine } from "./seat-line";
import {
  HOUR,
  buildSelectedTiers,
  buildTiers,
  offerOrderFor,
  openedTierCount,
  TIER_LABELS,
  initialHandoffStatus,
  isPaymentLapsed,
  paymentWindowHours,
  seatsToMove,
  tierWindowHours,
  type HandoffStatus,
  type OfferSelection,
  type TierSource,
} from "./rules";
import { signedAvatarUrls } from "./avatar.server";
import { sendText } from "./sms.server";
import { canAccessDemoGroup, isDemoGroup } from "./demo.server";
import { postSystemMessage } from "./chat-writer.server";
import { notify } from "./notifications.server";
import { sendEmail } from "./email.server";
import { handoffWonEmail, offerToContactEmail, offerToMemberEmail, renderEmail, type GameInfo } from "./email-templates.server";

export type Role = "owner" | "admin" | "member" | "friend";
export const MEMBER_ROLES: Role[] = ["owner", "admin", "member"];

export async function getRoles(groupId: string, userId: string): Promise<Role[]> {
  const [allowed, { data }] = await Promise.all([
    canAccessDemoGroup(groupId, userId),
    db.from("group_roles").select("role").eq("group_id", groupId).eq("user_id", userId),
  ]);
  if (!allowed) return [];
  const roles = (data ?? []).map((r) => r.role as Role);
  if (!roles.length && await isDemoGroup(groupId)) return ["admin"];
  return roles;
}

/** Throws unless the user belongs to the group, and, when roles are given, holds one of them. */
export async function requireRole(groupId: string, userId: string, roles?: Role[]): Promise<Role[]> {
  const mine = await getRoles(groupId, userId);
  if (mine.length === 0) throw new Error("You're not in this group");
  if (roles && !mine.some((r) => roles.includes(r))) throw new Error("You don't have permission to do that");
  return mine;
}

/**
 * Names and photos for a list of members. Uploaded photos live in a private
 * bucket, so each one is turned into a short-lived link here - server code has
 * already decided the caller is allowed to see these people.
 */
export async function profileNames(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map<string, { name: string; avatar: string | null }>();
  const { data } = await db.from("profiles").select("id, display_name, avatar_url, avatar_path").in("id", unique);
  const signed = await signedAvatarUrls((data ?? []).map((p) => p.avatar_path));
  return new Map(
    (data ?? []).map((p) => [
      p.id,
      {
        name: p.display_name || "New member",
        avatar: p.avatar_url ?? (p.avatar_path ? signed.get(p.avatar_path) ?? null : null),
      },
    ]),
  );
}

export async function phoneOf(userId: string): Promise<string | null> {
  const { data } = await db.auth.admin.getUserById(userId);
  return data.user?.phone || null;
}

function hoursUntil(iso: string) {
  return (new Date(iso).getTime() - Date.now()) / HOUR;
}

/** Everything an offer email shows: holder, game, venue, exact seats, price and note. */
export async function offerEmailInfo(offerId: string) {
  const { data: o } = await db
    .from("offers")
    .select("group_id, holder_id, price_cents, seats, note, team_games(starts_at, opponent_name, teams(name))")
    .eq("id", offerId)
    .single();
  if (!o) return null;
  const tg = o.team_games as unknown as { starts_at: string; opponent_name: string; teams: { name: string } | null } | null;
  const team = tg?.teams?.name ?? "home";
  const [names, { data: pkgRow }, { data: photo }] = await Promise.all([
    profileNames([o.holder_id]),
    db.from("packages").select("section, row_label, extras").eq("group_id", o.group_id).maybeSingle(),
    db.from("stadium_photos").select("venue").eq("team_name", team).limit(1).maybeSingle(),
  ]);
  const pkg = pkgRow ? { section: pkgRow.section, row: pkgRow.row_label, extras: pkgRow.extras } : null;
  const game: GameInfo = { team, opponent: tg?.opponent_name ?? "a home game", startsAt: tg?.starts_at ?? null, venue: photo?.venue ?? null };
  return { holder: names.get(o.holder_id)?.name ?? "A friend", game, seatLine: seatLine(pkg, o.seats), priceCents: o.price_cents, note: o.note as string | null };
}

async function textOfferTier(offerId: string, userIds: string[], origin: string | null) {
  if (userIds.length === 0) return;
  const { data: offer } = await db
    .from("offers")
    .select("group_id, price_cents, seats, holder_id, team_games(starts_at, opponent_name)")
    .eq("id", offerId)
    .single();
  if (!offer) return;
  const names = await profileNames([offer.holder_id]);
  const { data: pkgRow } = await db.from("packages").select("section, row_label, extras").eq("group_id", offer.group_id).maybeSingle();
  const pkg = pkgRow ? { section: pkgRow.section, row: pkgRow.row_label, extras: pkgRow.extras } : null;
  const game = offer.team_games as unknown as { starts_at: string; opponent_name: string } | null;
  const when = game ? new Date(game.starts_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
  const price = offer.price_cents > 0 ? `$${(offer.price_cents / 100).toFixed(0)}` : "free";
  const info = await offerEmailInfo(offerId);
  await notify(userIds, {
    groupId: offer.group_id,
    kind: "offer",
    title: `${names.get(offer.holder_id)?.name ?? "A friend"} offered you a game`,
    body: `${offer.seats.length} seat${offer.seats.length === 1 ? "" : "s"} vs ${game?.opponent_name ?? "a home game"} on ${when} (${price}): ${seatLine(pkg, offer.seats)}.`,
    link: `/offer/${offerId}`,
    origin,
    email: info ? offerToMemberEmail({ ...info, offerPath: `/offer/${offerId}` }) : undefined,
  });
  if (!origin) return;
  const text = `Rowbird: ${names.get(offer.holder_id)?.name ?? "A friend"} offered you ${game?.opponent_name ?? "a home game"} on ${when}: ${seatLine(pkg, offer.seats, { short: true })} (${price}). ${origin}/offer/${offerId} Reply STOP to opt out.`;
  await Promise.all(
    userIds.map(async (id) => {
      const phone = await phoneOf(id);
      if (phone) await sendText(phone, text, offer.group_id);
    }),
  );
}

/** Contacts (people without accounts) in the holder's inner circle and in everyone else's. */
export async function contactSources(groupId: string, holderId: string) {
  const { data } = await db.from("circle_contacts").select("id, owner_user_id").eq("group_id", groupId);
  const rows = data ?? [];
  return {
    inner: rows.filter((r) => r.owner_user_id === holderId).map((r) => r.id),
    outer: rows.filter((r) => r.owner_user_id !== holderId).map((r) => r.id),
  };
}

function newClaimToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Creates claim links for contacts who haven't heard about this offer yet and sends them by
 * email/text when those are set up. Never throws for delivery trouble. Returns how many were added.
 */
export async function inviteOfferContacts(offerId: string, contactIds: string[], origin: string | null): Promise<number> {
  if (contactIds.length === 0) return 0;
  const { data: deliveryOffer } = await db.from("offers").select("group_id").eq("id", offerId).maybeSingle();
  if (!deliveryOffer || await isDemoGroup(deliveryOffer.group_id)) return 0;
  const { data: already } = await db.from("offer_contact_invites").select("contact_id").eq("offer_id", offerId);
  const seen = new Set((already ?? []).map((r) => r.contact_id));
  const fresh = [...new Set(contactIds)].filter((id) => !seen.has(id));
  if (fresh.length === 0) return 0;
  const rows = fresh.map((contact_id) => ({ offer_id: offerId, contact_id, token: newClaimToken() }));
  const { error } = await db.from("offer_contact_invites").insert(rows);
  if (error) throw new Error("Couldn't add those contacts");
  try {
    const [{ data: offer }, { data: contacts }] = await Promise.all([
      db.from("offers").select("holder_id, price_cents, seats, team_games(starts_at, opponent_name)").eq("id", offerId).single(),
      db.from("circle_contacts").select("id, first_name, email, phone, user_id").in("id", fresh),
    ]);
    if (!offer || !origin) return fresh.length;
    const holder = (await profileNames([offer.holder_id])).get(offer.holder_id)?.name ?? "A friend";
    const game = offer.team_games as unknown as { starts_at: string; opponent_name: string } | null;
    const when = game ? new Date(game.starts_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
    const price = offer.price_cents > 0 ? `$${(offer.price_cents / 100).toFixed(0)}` : "free";
    const info = await offerEmailInfo(offerId);
    const summary = `${offer.seats.length} seat${offer.seats.length === 1 ? "" : "s"} vs ${game?.opponent_name ?? "a home game"} on ${when} (${price})`;
    const friendIds = [...new Set((contacts ?? []).map((c) => c.user_id).filter((id): id is string => !!id))];
    await notifyFriendsOfferSent(offerId, deliveryOffer.group_id, friendIds, holder, summary);
    await Promise.all(
      rows.map(async (row) => {
        const c = (contacts ?? []).find((x) => x.id === row.contact_id);
        if (!c) return;
        if (c.user_id) { const { data: p } = await db.from("profiles").select("notify_offers").eq("id", c.user_id).maybeSingle(); if (p?.notify_offers === false) return; }
        // Linked Friends sign in to answer; everyone else keeps the account-free claim link.
        const path = c.user_id ? friendOfferPath(offerId) : `/claim/${row.token}`;
        const link = `${origin}${path}`;
        const via: string[] = [];
        if (c.phone && (await sendText(c.phone, `Rowbird: ${holder} offered you ${summary}. Claim or pass: ${link} Reply STOP to opt out.`, deliveryOffer.group_id))) via.push("text");
        if (c.email && info && (await sendEmail({ to: c.email, groupId: deliveryOffer.group_id, label: "offer-contact", ...renderEmail(offerToContactEmail({ ...info, firstName: c.first_name, claimPath: path }), { origin }) }))) via.push("email");
        if (via.length) await db.from("offer_contact_invites").update({ sent_via: via }).eq("token", row.token);
      }),
    );
  } catch (e) {
    console.error("[offers] contact delivery failed", e);
  }
  return fresh.length;
}

/** Seats each user holds for a game in a group. */
export async function holdingsFor(groupId: string, gameId: string) {
  const { data } = await db
    .from("seat_holdings")
    .select("seat, holder_id")
    .eq("group_id", groupId)
    .eq("team_game_id", gameId);
  return data ?? [];
}

/** Builds tier recipients from circles and membership. */
export async function tierSources(groupId: string, holderId: string): Promise<Record<TierSource, string[]>> {
  const [{ data: circles }, { data: roles }] = await Promise.all([
    db.from("circles").select("id, owner_user_id, kind, rank, circle_members(user_id)").eq("group_id", groupId).order("rank"),
    db.from("group_roles").select("user_id, role").eq("group_id", groupId),
  ]);
  const members = [...new Set((roles ?? []).filter((r) => MEMBER_ROLES.includes(r.role as Role)).map((r) => r.user_id))];
  const ids = (c: { circle_members: { user_id: string }[] }) => c.circle_members.map((m) => m.user_id);
  const all = (circles ?? []) as unknown as { owner_user_id: string | null; kind: string; circle_members: { user_id: string }[] }[];
  const inner = all.filter((c) => c.owner_user_id === holderId && c.kind === "inner").flatMap(ids);
  const outer = [
    ...all.filter((c) => c.owner_user_id === holderId && c.kind === "outer").flatMap(ids),
    ...all.filter((c) => c.owner_user_id === null).flatMap(ids),
  ];
  return { inner, group: members, outer };
}

function offerSelectionError(selection: OfferSelection, sources: Record<TierSource, string[]>): string | null {
  const inner = new Set(sources.inner);
  const group = new Set(sources.group);
  if (selection.innerUserIds.some((id) => !inner.has(id))) return "Someone you picked is no longer in your inner circle";
  if (selection.groupUserIds.some((id) => !group.has(id))) return "Someone you picked is no longer in this group";
  return null;
}

export async function createOfferRecord(input: {
  groupId: string;
  gameId: string;
  holderId: string;
  seats: string[];
  priceCents: number;
  note: string;
  claimRule: "award" | "first";
  audiences?: TierSource[];
  selection?: OfferSelection;
  origin: string | null;
}) {
  const held = (await holdingsFor(input.groupId, input.gameId))
    .filter((h) => h.holder_id === input.holderId)
    .map((h) => h.seat);
  const seats = input.seats.filter((s) => held.includes(s));
  if (seats.length === 0) throw new Error("You don't hold those seats for this game");

  const { data: busy } = await db
    .from("offers")
    .select("seats")
    .eq("team_game_id", input.gameId)
    .eq("group_id", input.groupId)
    .in("status", ["open", "awarded"]);
  const taken = new Set((busy ?? []).flatMap((o) => o.seats));
  if (seats.some((s) => taken.has(s))) throw new Error("Some of those seats are already offered");

  const { data: game } = await db.from("team_games").select("starts_at").eq("id", input.gameId).single();
  if (!game) throw new Error("Game not found");
  const h = hoursUntil(game.starts_at);
  if (h <= 0) throw new Error("This game has already started");

  if (!input.selection && !input.audiences?.length) throw new Error("Pick at least one person to offer it to");
  const sources = await tierSources(input.groupId, input.holderId);
  const contacts = await contactSources(input.groupId, input.holderId);
  let contactIds: string[] = [];
  if (input.selection) {
    const error = offerSelectionError(input.selection, sources);
    if (error) throw new Error(error);
    const picked = input.selection.innerContactIds ?? [];
    if (picked.some((id) => !contacts.inner.includes(id))) throw new Error("Someone you picked is no longer in your inner circle");
    contactIds = [...picked, ...(input.selection.includeOuter ? contacts.outer : [])];
  }
  const tiers = input.selection
    ? buildSelectedTiers(input.selection, sources, input.holderId)
    : buildTiers(offerOrderFor(input.audiences ?? []), sources, input.holderId);
  // Selective offers contain only opened rows. Legacy offers keep their ordered future tiers.
  const opened = input.selection ? tiers.length : openedTierCount(tiers, input.audiences ?? []);
  if (opened === 0 && contactIds.length === 0) {
    const names = (input.audiences ?? []).map((a) => TIER_LABELS[a]).join(", ");
    throw new Error(names ? `Nobody in ${names} to offer it to yet. Pick another group or add people first.` : "Pick at least one person with access to this offer");
  }
  // The holder decides when it goes further (openNextOfferTier); nothing advances on a timer.
  const deadline = null;
  const { data: offer, error } = await db
    .from("offers")
    .insert({
      group_id: input.groupId,
      team_game_id: input.gameId,
      holder_id: input.holderId,
      seats,
      price_cents: input.priceCents,
      note: input.note,
      claim_rule: input.claimRule,
      current_tier: opened - 1,
      tier_deadline: deadline,
    })
    .select("id")
    .single();
  if (error || !offer) throw error ?? new Error("Couldn't create the offer");
  const now = new Date().toISOString();
  await db.from("offer_tiers").insert(
    tiers.map((t, i) => ({ offer_id: offer.id, idx: i, label: t.label, user_ids: t.userIds, opened_at: i < opened ? now : null })),
  );
  const holderName = (await profileNames([input.holderId])).get(input.holderId)?.name ?? "The holder";
  try {
    await postSystemMessage({ groupId: input.groupId, kind: "offer", offerId: offer.id, body: `${holderName} offered seat${seats.length === 1 ? "" : "s"} ${seats.join(", ")}${input.priceCents > 0 ? ` for $${(input.priceCents / 100).toFixed(input.priceCents % 100 === 0 ? 0 : 2)}` : " for free"}.` });
  } catch {
    // Chat must never block the offer itself.
  }
  await textOfferTier(offer.id, [...new Set(tiers.slice(0, opened).flatMap((t) => t.userIds))], input.origin);
  await inviteOfferContacts(offer.id, contactIds, input.origin);
  return offer.id;
}

/** Adds exact people or whole audiences to an open offer without re-notifying anyone already reached. */
export async function expandOfferRecord(offerId: string, holderId: string, selection: OfferSelection, origin: string | null) {
  const { data: o } = await db
    .from("offers")
    .select("id, group_id, holder_id, status, current_tier, offer_tiers(idx, user_ids, opened_at)")
    .eq("id", offerId)
    .single();
  if (!o || o.holder_id !== holderId) throw new Error("Only the holder can do that");
  if (o.status !== "open") throw new Error("This offer isn't open");
  const existing = o.offer_tiers as { idx: number; user_ids: string[]; opened_at: string | null }[];
  const sources = await tierSources(o.group_id, holderId);
  const error = offerSelectionError(selection, sources);
  if (error) throw new Error(error);
  const reached = new Set(existing.filter((t) => t.opened_at !== null).flatMap((t) => t.user_ids));
  const selected = buildSelectedTiers(selection, sources, holderId, reached);
  const contacts = await contactSources(o.group_id, holderId);
  const pickedContacts = selection.innerContactIds ?? [];
  if (pickedContacts.some((id) => !contacts.inner.includes(id))) throw new Error("Someone you picked is no longer in your inner circle");
  const contactCount = await inviteOfferContacts(offerId, [...pickedContacts, ...(selection.includeOuter ? contacts.outer : [])], origin);
  if (!selected.length) {
    if (contactCount > 0) return { count: contactCount };
    throw new Error("Everyone you picked has already heard about this offer");
  }

  const nextIdx = Math.max(o.current_tier, ...existing.map((t) => t.idx)) + 1;
  const now = new Date().toISOString();
  const rows = selected.map((tier, i) => ({ offer_id: offerId, idx: nextIdx + i, label: tier.label, user_ids: tier.userIds, opened_at: now }));
  const { data: inserted, error: insertError } = await db.from("offer_tiers").insert(rows).select("id");
  if (insertError || !inserted) throw insertError ?? new Error("Couldn't add those people");
  const lastIdx = nextIdx + rows.length - 1;
  const { data: moved } = await db
    .from("offers")
    .update({ current_tier: lastIdx, tier_deadline: null })
    .eq("id", offerId)
    .eq("current_tier", o.current_tier)
    .select("id");
  if (!moved?.length) {
    await db.from("offer_tiers").delete().in("id", inserted.map((t) => t.id));
    throw new Error("This offer just changed. Refresh and try again.");
  }
  // Once the holder uses selective expansion, the detailed picker replaces old pending tiers.
  await db.from("offer_tiers").delete().eq("offer_id", offerId).is("opened_at", null);
  const userIds = [...new Set(selected.flatMap((t) => t.userIds))];
  await textOfferTier(offerId, userIds, origin);
  return { count: userIds.length + contactCount };
}

/** Advances expired tiers and lapses unpaid awards for a set of offers. Safe to run any time. */
export async function tickOffers(offerIds: string[], origin: string | null) {
  if (!offerIds.length) return;
  const now = Date.now();
  await db.rpc("tick_circle_friend_events");

  const { data: handoffs } = await db
    .from("handoffs")
    .select("id, offer_id, buyer_id, status, pay_deadline, given_to_friend")
    .in("offer_id", offerIds)
    .eq("status", "awaiting_payment");
  for (const hnd of handoffs ?? []) {
    if (hnd.given_to_friend || !hnd.buyer_id || !isPaymentLapsed(hnd.status as HandoffStatus, hnd.pay_deadline, now)) continue;
    const { data: updated } = await db
      .from("handoffs")
      .update({ status: "lapsed" })
      .eq("id", hnd.id)
      .eq("status", "awaiting_payment")
      .select("id");
    if (!updated?.length) continue;
    await db.from("claims").delete().eq("offer_id", hnd.offer_id).eq("user_id", hnd.buyer_id);
    await db.from("offers").update({ status: "open" }).eq("id", hnd.offer_id).eq("status", "awarded");
    const { data: offer } = await db.from("offers").select("group_id").eq("id", hnd.offer_id).single();
    if (offer) {
      try {
        await postSystemMessage({ groupId: offer.group_id, kind: "offer", offerId: hnd.offer_id, body: "The payment window ended. This offer is open again." });
      } catch {
        // Chat must never block the offer timer.
      }
    }
  }

  const { data: offers } = await db
    .from("offers")
    .select("id, group_id, current_tier, tier_deadline, claim_rule, team_games(starts_at), offer_tiers(idx, user_ids), claims(id)")
    .in("id", offerIds)
    .eq("status", "open");
  for (const o of offers ?? []) {
    if (!o.tier_deadline || new Date(o.tier_deadline).getTime() > now) continue;
    if (o.claims.length > 0) continue; // someone wants it; the holder decides
    const tiers = o.offer_tiers as { idx: number; user_ids: string[] }[];
    const next = o.current_tier + 1;
    const nextTier = tiers.find((t) => t.idx === next);
    if (!nextTier) {
      await db.from("offers").update({ tier_deadline: null }).eq("id", o.id);
      continue;
    }
    const game = o.team_games as unknown as { starts_at: string } | null;
    const { data: group } = await db.from("groups").select("tier_hours").eq("id", o.group_id).single();
    const hasMore = tiers.some((t) => t.idx === next + 1);
    const deadline = hasMore && game
      ? new Date(now + tierWindowHours(hoursUntil(game.starts_at), group?.tier_hours ?? 24) * HOUR).toISOString()
      : null;
    const { data: moved } = await db
      .from("offers")
      .update({ current_tier: next, tier_deadline: deadline })
      .eq("id", o.id)
      .eq("current_tier", o.current_tier)
      .select("id");
    if (!moved?.length) continue;
    await db.from("offer_tiers").update({ opened_at: new Date(now).toISOString() }).eq("offer_id", o.id).eq("idx", next);
    await textOfferTier(o.id, nextTier.user_ids, origin);
  }
}

/** Holder sends an open offer on to the next group. Returns that group's label. */
export async function openNextOfferTier(offerId: string, holderId: string, origin: string | null) {
  const { data: o } = await db
    .from("offers")
    .select("id, holder_id, status, current_tier, offer_tiers(idx, label, user_ids)")
    .eq("id", offerId)
    .single();
  if (!o || o.holder_id !== holderId) throw new Error("Only the holder can do that");
  if (o.status !== "open") throw new Error("This offer isn't open");
  const next = o.current_tier + 1;
  const tier = (o.offer_tiers as { idx: number; label: string; user_ids: string[] }[]).find((t) => t.idx === next);
  if (!tier) throw new Error("Everyone has already heard about this offer");
  const { data: moved } = await db
    .from("offers")
    .update({ current_tier: next, tier_deadline: null })
    .eq("id", offerId)
    .eq("current_tier", o.current_tier)
    .select("id");
  if (!moved?.length) throw new Error("This offer just changed. Refresh and try again.");
  await db.from("offer_tiers").update({ opened_at: new Date().toISOString() }).eq("offer_id", offerId).eq("idx", next);
  await textOfferTier(offerId, tier.user_ids, origin);
  return tier.label;
}

export async function tickGroupOffers(groupIds: string[], origin: string | null) {
  if (!groupIds.length) return;
  const { data } = await db.from("offers").select("id").in("group_id", groupIds).in("status", ["open", "awarded"]);
  await tickOffers((data ?? []).map((o) => o.id), origin);
}

/** Whether a user can see an offer: holder, group owner/admin, someone in an opened tier, or the buyer. */
export async function canSeeOffer(offerId: string, userId: string) {
  const { data: o } = await db
    .from("offers")
    .select("group_id, holder_id, current_tier, offer_tiers(idx, user_ids, opened_at)")
    .eq("id", offerId)
    .single();
  if (!o || !await canAccessDemoGroup(o.group_id, userId)) return { visible: false as const };
  const roles = await getRoles(o.group_id, userId);
  const isManager = roles.includes("owner") || roles.includes("admin");
  const reached = (o.offer_tiers as { idx: number; user_ids: string[]; opened_at: string | null }[]).some(
    (t) => t.opened_at !== null && t.user_ids.includes(userId),
  );
  const { data: hs } = await db.from("handoffs").select("id").eq("offer_id", offerId).eq("buyer_id", userId).eq("given_to_friend", false).limit(1);
  const visible = o.holder_id === userId || isManager || reached || (hs?.length ?? 0) > 0;
  return { visible, roles, isManager, reached, groupId: o.group_id, holderId: o.holder_id };
}

export async function awardRecord(offerId: string, buyerId: string, origin: string | null) {
  const { data: invitedFriend } = await db.from("offer_contact_invites").select("contact_id").eq("offer_id", offerId).eq("friend_user_id", buyerId).not("claimed_at", "is", null).not("contact_id", "is", null).limit(1).maybeSingle();
  if (invitedFriend?.contact_id) {
    const { data: o } = await db.from("offers").select("holder_id").eq("id", offerId).single();
    if (!o) throw new Error("Offer not found");
    const { data, error } = await db.rpc("holder_award_friend_for", { p_user: o.holder_id, p_offer_id: offerId, p_contact_id: invitedFriend.contact_id });
    if (error) throw new Error(error.message);
    const { deliverFriendHandoff } = await import("./friend-delivery.server");
    const result = data as { handoff_id: string }; await deliverFriendHandoff(result.handoff_id);
    return result.handoff_id;
  }
  const { data: o } = await db
    .from("offers")
    .select("id, group_id, holder_id, price_cents, status, team_games(starts_at, opponent_name)")
    .eq("id", offerId)
    .single();
  if (!o || o.status !== "open") throw new Error("This offer isn't open");
  const { data: claim } = await db.from("claims").select("id").eq("offer_id", offerId).eq("user_id", buyerId).maybeSingle();
  if (!claim) throw new Error("That person hasn't asked for this game");
  const { data: group } = await db.from("groups").select("transfers_by, payment_hours").eq("id", o.group_id).single();
  let senderId = o.holder_id;
  if (group?.transfers_by === "owner") {
    const { data: owner } = await db.from("group_roles").select("user_id").eq("group_id", o.group_id).eq("role", "owner").limit(1);
    senderId = owner?.[0]?.user_id ?? o.holder_id;
  }
  const game = o.team_games as unknown as { starts_at: string; opponent_name: string } | null;
  const status = initialHandoffStatus(o.price_cents);
  const payDeadline = status === "awaiting_payment" && game
    ? new Date(Date.now() + paymentWindowHours(hoursUntil(game.starts_at), group?.payment_hours ?? 4) * HOUR).toISOString()
    : null;
  const { data: claimed } = await db.from("offers").update({ status: "awarded", tier_deadline: null }).eq("id", offerId).eq("status", "open").select("id");
  if (!claimed?.length) throw new Error("This offer was just awarded to someone else");
  await notifyFriendsOfferClosed(offerId, "taken", [buyerId]);
  const { data: handoff, error } = await db
    .from("handoffs")
    .insert({
      offer_id: offerId,
      group_id: o.group_id,
      buyer_id: buyerId,
      seller_id: o.holder_id,
      sender_id: senderId,
      amount_cents: o.price_cents,
      status,
      pay_deadline: payDeadline,
    })
    .select("id")
    .single();
  if (error || !handoff) throw error ?? new Error("Couldn't start the handoff");
  const names = await profileNames([buyerId, o.holder_id]);
  try {
    await postSystemMessage({
      groupId: o.group_id,
      kind: "offer",
      offerId,
      body: `${names.get(o.holder_id)?.name ?? "The holder"} awarded this game to ${names.get(buyerId)?.name ?? "the buyer"}.${status === "awaiting_payment" ? " Payment is due before the transfer." : " This is a free handoff."}`,
      actionLabel: status === "awaiting_payment" ? "Review payment" : "Transfer tickets",
    });
  } catch {
    // Chat must never block an award.
  }
  const wonInfo = await offerEmailInfo(offerId);
  await notify([buyerId], {
    groupId: o.group_id,
    kind: "handoff",
    title: `You got the game vs ${game?.opponent_name ?? "a home game"}`,
    body: status === "awaiting_payment" ? "Pay the holder to get your tickets." : "Your tickets are on the way.",
    link: `/offer/${offerId}`,
    origin,
    email: wonInfo
      ? handoffWonEmail({ game: wonInfo.game, seatLine: wonInfo.seatLine, offerPath: `/offer/${offerId}`, amountCents: o.price_cents, seller: names.get(o.holder_id)?.name ?? "the holder", payWithinHours: game ? paymentWindowHours(hoursUntil(game.starts_at), group?.payment_hours ?? 4) : null })
      : undefined,
  });
  if (origin) {
    const phone = await phoneOf(buyerId);
    if (phone) {
      const msg = o.price_cents > 0
        ? `Rowbird: you got the game vs ${game?.opponent_name ?? ""}! Pay within ${paymentWindowHours(game ? hoursUntil(game.starts_at) : 99, group?.payment_hours ?? 4)}h: ${origin}/offer/${offerId}`
        : `Rowbird: you got the game vs ${game?.opponent_name ?? ""}! Tickets are on the way: ${origin}/offer/${offerId}`;
      await sendText(phone, msg, o.group_id);
    }
  }
  return handoff.id;
}

/** Completes a handoff: seats move to the buyer, the offer closes and the ledger logs the payment. */
export async function completeHandoff(handoffId: string) {
  const { data: h } = await db.from("handoffs").select("*, offers(team_game_id, seats)").eq("id", handoffId).single();
  if (!h) return;
  const { handoffRecordEffects } = await import("./rules");
  if (!handoffRecordEffects(h.given_to_friend).moveSeats) { await db.from("offers").update({ status: "completed" }).eq("id", h.offer_id); return; }
  if (!h.buyer_id) throw new Error("Buyer not found");
  const offer = h.offers as unknown as { team_game_id: string; seats: string[] };
  const held = (await holdingsFor(h.group_id, offer.team_game_id)).filter((x) => x.holder_id === h.seller_id).map((x) => x.seat);
  const move = seatsToMove(offer.seats, held);
  if (move.length) {
    await db
      .from("seat_holdings")
      .update({ holder_id: h.buyer_id })
      .eq("group_id", h.group_id)
      .eq("team_game_id", offer.team_game_id)
      .in("seat", move);
  }
  await db.from("offers").update({ status: "completed" }).eq("id", h.offer_id);
  if (h.amount_cents > 0) {
    await db.from("ledger_entries").insert({
      group_id: h.group_id,
      from_user: h.buyer_id,
      to_user: h.seller_id,
      amount_cents: h.amount_cents,
      reason: "game",
      app_used: h.app_used,
      handoff_id: h.id,
    });
  }
}

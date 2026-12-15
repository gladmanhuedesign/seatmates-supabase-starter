import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import {
  MEMBER_ROLES,
  awardRecord,
  canSeeOffer,
  completeHandoff,
  createOfferRecord,
  expandOfferRecord,
  openNextOfferTier,
  getRoles,
  profileNames,
  requireRole,
  tickOffers,
  tierSources,
} from "./access.server";
import { requestOrigin } from "./origin.server";
import { colorsFromRow } from "./team-colors";
import { actorFor, forwardAction, nextHandoffStatus, type HandoffAction, type HandoffStatus } from "./rules";
import { postSystemMessage } from "./chat-writer.server";
import { notify } from "./notifications.server";

const uuid = z.string().uuid();

const offerSelectionSchema = z.object({
  innerUserIds: z.array(uuid).max(200),
  groupUserIds: z.array(uuid).max(12),
  includeOuter: z.boolean(),
  innerContactIds: z.array(uuid).max(200).optional(),
}).superRefine((value, ctx) => {
  if (new Set(value.innerUserIds).size !== value.innerUserIds.length) ctx.addIssue({ code: "custom", path: ["innerUserIds"], message: "Pick each person once" });
  if (new Set(value.groupUserIds).size !== value.groupUserIds.length) ctx.addIssue({ code: "custom", path: ["groupUserIds"], message: "Pick each person once" });
  if (!value.includeOuter && value.innerUserIds.length + value.groupUserIds.length + (value.innerContactIds?.length ?? 0) === 0) ctx.addIssue({ code: "custom", message: "Pick at least one person" });
});

export const createOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: uuid,
        gameId: uuid,
        seats: z.array(z.string().min(1).max(10)).min(1).max(12),
        priceCents: z.number().int().min(0).max(10_000_000),
        note: z.string().trim().max(300),
        claimRule: z.enum(["award", "first"]),
        audiences: z
          .array(z.enum(["inner", "group", "outer"]))
          .min(1)
          .max(3)
          .refine((a) => new Set(a).size === a.length, "Pick each group once")
          .optional(),
        selection: offerSelectionSchema.optional(),
      })
      .superRefine((value, ctx) => {
        if (!!value.audiences === !!value.selection) ctx.addIssue({ code: "custom", message: "Choose the offer recipients" });
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId);
    const { assertGameFree } = await import("./game-actions.server");
    await assertGameFree(data.groupId, context.userId, data.gameId, "offer");
    const id = await createOfferRecord({
      groupId: data.groupId,
      gameId: data.gameId,
      seats: data.seats,
      priceCents: data.priceCents,
      note: data.note,
      claimRule: data.claimRule,
      ...(data.audiences ? { audiences: data.audiences } : {}),
      ...(data.selection ? { selection: data.selection } : {}),
      holderId: context.userId,
      origin: requestOrigin(),
    });
    return { id };
  });

export const offerToNextGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const label = await openNextOfferTier(data.offerId, context.userId, requestOrigin());
    return { label };
  });

export const expandOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid, selection: offerSelectionSchema }).parse(d))
  .handler(async ({ data, context }) => {
    return expandOfferRecord(data.offerId, context.userId, data.selection, requestOrigin());
  });

export const getOfferAudience = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid, offerId: uuid.optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId);
    const excluded = new Set<string>([context.userId]);
    const invited = new Set<string>();
    if (data.offerId) {
      const { data: offer } = await db
        .from("offers")
        .select("group_id, holder_id, status, offer_tiers(user_ids, opened_at)")
        .eq("id", data.offerId)
        .single();
      if (!offer || offer.group_id !== data.groupId) throw new Error("Offer not found");
      if (offer.holder_id !== context.userId) throw new Error("Only the holder can choose more people");
      if (offer.status !== "open") throw new Error("This offer isn't open");
      const tiers = offer.offer_tiers as { user_ids: string[]; opened_at: string | null }[];
      for (const id of tiers.filter((t) => t.opened_at !== null).flatMap((t) => t.user_ids)) excluded.add(id);
      const { data: sent } = await db.from("offer_contact_invites").select("contact_id").eq("offer_id", data.offerId);
      for (const row of sent ?? []) if (row.contact_id) invited.add(row.contact_id);
    }
    const sources = await tierSources(data.groupId, context.userId);
    const clean = (ids: string[]) => [...new Set(ids)].filter((id) => !excluded.has(id));
    const inner = clean(sources.inner);
    const group = clean(sources.group);
    const outer = clean(sources.outer);
    const [names, { data: memberships }] = await Promise.all([
      profileNames([...inner, ...group]),
      db.from("group_members").select("user_id, color").eq("group_id", data.groupId),
    ]);
    const colors = new Map((memberships ?? []).map((m) => [m.user_id, m.color]));
    const person = (id: string) => ({
      userId: id,
      name: names.get(id)?.name ?? "Member",
      avatar: names.get(id)?.avatar ?? null,
      color: colors.get(id) ?? 0,
    });
    const { data: contactRows } = await db
      .from("circle_contacts")
      .select("id, owner_user_id, first_name, last_name")
      .eq("group_id", data.groupId)
      .order("created_at");
    const freshContacts = (contactRows ?? []).filter((c) => !invited.has(c.id));
    const innerContacts = freshContacts
      .filter((c) => c.owner_user_id === context.userId)
      .map((c) => ({ userId: c.id, name: `${c.first_name} ${c.last_name}`, avatar: null, color: 0 }));
    const outerContacts = freshContacts.filter((c) => c.owner_user_id !== context.userId).length;
    return { inner: inner.map(person), group: group.map(person), innerContacts, outerCount: outer.length + outerContacts };
  });

export const getOffer = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ offerId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const me = context.userId;
    if (!context.emulating) await tickOffers([data.offerId], requestOrigin());
    const access = await canSeeOffer(data.offerId, me);
    if (!access.visible) return null;
    const { data: o } = await db
      .from("offers")
      .select("*, groups(name, teams(league_id)), team_games(starts_at, opponent_name, opponent_logo, moved_at), offer_tiers(idx, label, user_ids, opened_at), claims(user_id, created_at)")
      .eq("id", data.offerId)
      .single();
    if (!o) return null;
    const groupLeague = (o.groups as unknown as { teams?: { league_id: number | null } | null }).teams?.league_id ?? null;
    const opponentName = (o.team_games as unknown as { opponent_name?: string | null } | null)?.opponent_name ?? null;
    const opponentColorsQuery = opponentName
      ? (() => {
          let q = db
            .from("teams")
            .select("name, league_id, code, primary_color, secondary_color, pill_border_color, pill_background_color, pill_text_color")
            .eq("name", opponentName);
          if (groupLeague != null) q = q.eq("league_id", groupLeague);
          return q.limit(1).maybeSingle();
        })()
      : Promise.resolve({ data: null });
    const [{ data: pkg }, { data: oppRow }] = await Promise.all([
      db.from("packages").select("section, row_label, extras").eq("group_id", o.group_id).maybeSingle(),
      opponentColorsQuery,
    ]);
    const isHolder = o.holder_id === me;
    const canSeeContacts = isHolder;
    const contactInvites = canSeeContacts
      ? ((await db
          .from("offer_contact_invites")
          .select("contact_id, friend_user_id, viewed_at, claimed_at, passed_at, created_at, circle_contacts(first_name, last_name, owner_user_id)")
          .eq("offer_id", data.offerId)
          .order("created_at")).data ?? []).filter((r) => r.contact_id).map((r) => {
          const c = r.circle_contacts as unknown as { first_name: string; last_name: string; owner_user_id: string } | null;
          return {
            contactId: r.contact_id,
            friendUserId: r.friend_user_id,
            at: r.claimed_at,
            name: c ? `${c.first_name} ${c.last_name}` : "Contact",
            isInner: c?.owner_user_id === o.holder_id,
            status: r.claimed_at ? "claimed" : r.passed_at ? "passed" : r.viewed_at ? "viewed" : "sent",
          } as const;
        })
      : [];
    const canManage = isHolder || !!access.isManager;
    const friendClaimIds = new Set(((await db.from("offer_contact_invites").select("friend_user_id").eq("offer_id", o.id)).data ?? []).map((i) => i.friend_user_id));
    const claims = (o.claims as { user_id: string; created_at: string }[]).filter((c) => isHolder || !friendClaimIds.has(c.user_id));
    const { data: handoffs } = await db.from("handoffs").select("*").eq("offer_id", o.id).order("created_at", { ascending: false });
    const active = (handoffs ?? []).find((h) => h.status !== "lapsed") ?? null;
    const tiers = (o.offer_tiers as { idx: number; label: string; user_ids: string[]; opened_at: string | null }[]).sort((a, b) => a.idx - b.idx);
    const ids = [o.holder_id, ...claims.map((c) => c.user_id), ...tiers.flatMap((t) => t.user_ids), ...(active ? [active.buyer_id, active.sender_id] : [])];
    const names = await profileNames(ids.filter((id): id is string => !!id));
    const isOwner = access.roles?.includes("owner") ?? false;

    let handoff = null;
    if (active?.given_to_friend && isHolder) {
      const c = active.friend_contact_id ? (await db.from("circle_contacts").select("email, phone").eq("id", active.friend_contact_id).maybeSingle()).data : null;
      handoff = { id: active.id, status: active.status as HandoffStatus, amountCents: active.amount_cents, payDeadline: active.pay_deadline, disputed: active.payment_disputed, appUsed: active.app_used, buyerName: active.friend_name ?? "Friend", senderName: names.get(active.sender_id)?.name ?? "You", iAm: { buyer: false, seller: true, sender: true, owner: false }, sellerHandles: null, buyerEmail: c?.email ?? null, givenToFriend: true, friendUserId: active.friend_user_id, paidAt: active.paid_marked_at, confirmedAt: active.confirmed_at };
    } else if (active && !active.given_to_friend && (active.buyer_id === me || active.seller_id === me || active.sender_id === me || canManage || isOwner)) {
      const live = active.status !== "complete";
      // Payment handles only to the buyer, the transfer email only to the ticket sender, while the handoff is live.
      const seller = live && active.buyer_id === me
        ? (await db.from("profiles").select("venmo, cashapp, paypal, zelle").eq("id", active.seller_id).single()).data
        : null;
      const buyerEmail = live && active.sender_id === me
        ? (await db.from("profiles").select("transfer_email").eq("id", active.buyer_id ?? "").single()).data?.transfer_email ?? null
        : null;
      handoff = {
        id: active.id,
        status: active.status as HandoffStatus,
        amountCents: active.amount_cents,
        payDeadline: active.pay_deadline,
        disputed: active.payment_disputed,
        appUsed: active.app_used,
        buyerName: names.get(active.buyer_id ?? "")?.name ?? "",
        givenToFriend: false,
        friendUserId: null as string | null,
        paidAt: active.paid_marked_at,
        confirmedAt: active.confirmed_at,
        senderName: names.get(active.sender_id)?.name ?? "",
        iAm: {
          buyer: active.buyer_id === me,
          seller: active.seller_id === me,
          sender: active.sender_id === me,
          owner: isOwner,
        },
        sellerHandles: seller,
        buyerEmail,
      };
    }
    const game = o.team_games as unknown as { starts_at: string; opponent_name: string; opponent_logo: string | null; moved_at: string | null };
    return {
      id: o.id,
      groupId: o.group_id,
      groupName: (o.groups as unknown as { name: string }).name,
      status: o.status,
      seats: o.seats,
      priceCents: o.price_cents,
      note: o.note,
      claimRule: o.claim_rule,
      currentTier: o.current_tier,
      tierDeadline: o.tier_deadline,
      game,
      opponentColors: colorsFromRow(oppRow),
      opponentLeagueId: oppRow?.league_id ?? groupLeague,
      pkg: pkg ? { section: pkg.section, row: pkg.row_label, extras: pkg.extras } : null,
      holderName: names.get(o.holder_id)?.name ?? "",
      isHolder,
      canManage,
      iClaimed: claims.some((c) => c.user_id === me),
      canClaim: !!access.reached && !isHolder && o.status === "open",
      claimCount: claims.length + contactInvites.filter((c) => c.status === "claimed" && !claims.some((m) => m.user_id === c.friendUserId)).length,
      claims: isHolder ? [
        ...claims.filter((c) => !contactInvites.some((i) => i.friendUserId === c.user_id)).map((c) => ({ userId: c.user_id, contactId: null as string | null, friend: false, name: names.get(c.user_id)?.name ?? "", at: c.created_at })),
        ...contactInvites.filter((c) => c.status === "claimed").map((c) => ({ userId: c.friendUserId ?? c.contactId!, contactId: c.contactId, friend: true, name: c.name, at: c.at ?? "" })),
      ] : canManage ? claims.filter((c) => !contactInvites.some((i) => i.friendUserId === c.user_id)).map((c) => ({ userId: c.user_id, contactId: null as string | null, friend: false, name: names.get(c.user_id)?.name ?? "", at: c.created_at })) : [],
      tiers: canManage ? tiers.map((t) => ({
        idx: t.idx,
        label: t.label,
        count: t.user_ids.length,
        opened: !!t.opened_at,
        people: t.user_ids.map((userId) => ({ userId, name: names.get(userId)?.name ?? "Member" })),
      })) : [],
      handoff,
      contactInvites,
    };
  });

export const claimOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid, want: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await canSeeOffer(data.offerId, context.userId);
    if (!access.reached) throw new Error("This offer hasn't reached you");
    const { data: o } = await db.from("offers").select("status, claim_rule").eq("id", data.offerId).single();
    if (o?.status !== "open") throw new Error("This offer isn't open anymore");
    if (!data.want) {
      await db.from("claims").delete().eq("offer_id", data.offerId).eq("user_id", context.userId);
      return { awarded: false };
    }
    await db.from("claims").upsert({ offer_id: data.offerId, user_id: context.userId }, { onConflict: "offer_id,user_id", ignoreDuplicates: true });
    if (o.claim_rule === "first") {
      try {
        await awardRecord(data.offerId, context.userId, requestOrigin());
        return { awarded: true };
      } catch {
        return { awarded: false };
      }
    }
    return { awarded: false };
  });

async function requireOfferManager(offerId: string, userId: string) {
  const access = await canSeeOffer(offerId, userId);
  if (!(access.holderId === userId || access.isManager)) throw new Error("Only the holder or an admin can do that");
  return access;
}

export const awardOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid, userId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await requireOfferManager(data.offerId, context.userId);
    const { data: friendInvite } = await db.from("offer_contact_invites").select("id").eq("offer_id", data.offerId).eq("friend_user_id", data.userId).limit(1).maybeSingle();
    if (friendInvite && access.holderId !== context.userId) throw new Error("Only the holder can give to a friend");
    await awardRecord(data.offerId, data.userId, requestOrigin());
    return { ok: true };
  });

export const withdrawOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid, reason: z.enum(["withdrawn", "kept", "selling"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await requireOfferManager(data.offerId, context.userId);
    const { data: done } = await db.from("offers").update({ status: data.reason, tier_deadline: null }).eq("id", data.offerId).eq("status", "open").select("id");
    if (!done?.length) throw new Error("It can only be pulled back before it's awarded");
    const { notifyFriendsOfferClosed } = await import("./friend-notices.server");
    await notifyFriendsOfferClosed(data.offerId, "withdrawn");
    if (access.groupId) {
      try { await postSystemMessage({ groupId: access.groupId, kind: "offer", offerId: data.offerId, body: data.reason === "selling" ? "The holder marked this game as selling elsewhere." : data.reason === "kept" ? "The holder decided to keep this game." : "The holder pulled this offer back." }); } catch { /* Chat never blocks the offer. */ }
    }
    return { ok: true };
  });

export const makeOfferFree = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await requireOfferManager(data.offerId, context.userId);
    await db.from("offers").update({ price_cents: 0 }).eq("id", data.offerId).eq("status", "open");
    if (access.groupId) {
      try { await postSystemMessage({ groupId: access.groupId, kind: "offer", offerId: data.offerId, body: "This offer is now free." }); } catch { /* Chat never blocks the offer. */ }
    }
    return { ok: true };
  });

export const handoffStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        handoffId: uuid,
        action: z.enum(["mark_sent", "confirm_paid", "deny_paid", "mark_transferred", "accept", "override"]),
        app: z.enum(["venmo", "cashapp", "paypal", "zelle", "cash", "other"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const me = context.userId;
    await tickOffers(
      [((await db.from("handoffs").select("offer_id").eq("id", data.handoffId).single()).data?.offer_id) ?? ""].filter(Boolean),
      requestOrigin(),
    );
    const { data: h } = await db.from("handoffs").select("*").eq("id", data.handoffId).single();
    if (!h) throw new Error("Handoff not found");
    if (h.given_to_friend) throw new Error("Use the private friend handoff controls");
    if (!h.buyer_id) throw new Error("Buyer not found");
    const status = h.status as HandoffStatus;
    const wasOverride = data.action === "override";
    let action: HandoffAction | null;
    if (data.action === "override") {
      const roles = await getRoles(h.group_id, me);
      if (!roles.includes("owner")) throw new Error("Only the owner can override a step");
      action = forwardAction(status);
    } else {
      action = data.action;
      const actor = actorFor(status);
      const who = actor === "buyer" ? h.buyer_id : actor === "seller" ? h.seller_id : actor === "sender" ? h.sender_id : null;
      if (who !== me) throw new Error("This step isn't yours");
    }
    if (!action) throw new Error("Nothing to do here");
    const next = nextHandoffStatus(status, action);
    if (!next) throw new Error(status === "lapsed" ? "The payment time ran out" : "That step isn't available now");
    const now = new Date().toISOString();
    const patch: TablesUpdate<"handoffs"> = { status: next };
    if (action === "mark_sent") {
      patch.paid_marked_at = now;
      patch.app_used = data.app ?? h.app_used ?? "other";
      patch.pay_deadline = null;
    }
    if (action === "confirm_paid") Object.assign(patch, { confirmed_at: now, payment_disputed: false });
    if (action === "deny_paid") Object.assign(patch, { payment_disputed: true, paid_marked_at: null });
    if (action === "mark_transferred") patch.transferred_at = now;
    if (action === "accept") patch.accepted_at = now;
    const { data: updated } = await db.from("handoffs").update(patch).eq("id", h.id).eq("status", status).select("id");
    if (!updated?.length) throw new Error("Someone just updated this step. Refresh and try again.");
    if (next === "complete") await completeHandoff(h.id);
    const names = await profileNames([h.buyer_id, h.seller_id, h.sender_id]);
    const buyer = names.get(h.buyer_id)?.name ?? "The buyer";
    const seller = names.get(h.seller_id)?.name ?? "The seller";
    const sender = names.get(h.sender_id)?.name ?? "The ticket sender";
    const completedAction = wasOverride ? forwardAction(status) : action;
    const update = completedAction === "mark_sent"
      ? { body: `${buyer} says payment was sent${patch.app_used ? ` with ${patch.app_used}` : ""}.`, actionLabel: "Review payment" }
      : completedAction === "confirm_paid"
        ? { body: `${seller} confirmed payment. ${sender} can transfer the tickets.`, actionLabel: "Transfer tickets" }
        : completedAction === "deny_paid"
          ? { body: `${seller} hasn't received the payment yet.`, actionLabel: "Review payment" }
          : completedAction === "mark_transferred"
            ? { body: `${sender} marked the tickets as transferred.`, actionLabel: "Accept tickets" }
            : { body: `${buyer} accepted the tickets. This handoff is complete.` };
    try {
      await postSystemMessage({ groupId: h.group_id, kind: "offer", offerId: h.offer_id, ...update });
    } catch {
      // The handoff already advanced; chat must not roll it back.
    }
    const nextActor = actorFor(next);
    const nextUser = nextActor === "buyer" ? h.buyer_id : nextActor === "seller" ? h.seller_id : nextActor === "sender" ? h.sender_id : null;
    const recipients = next === "complete" ? [h.seller_id, h.buyer_id] : nextUser ? [nextUser] : [];
    const tpl = await import("./email-templates.server");
    const { offerEmailInfo } = await import("./access.server");
    const info = await offerEmailInfo(h.offer_id);
    const base = info ? { game: info.game, seatLine: info.seatLine, offerPath: `/offer/${h.offer_id}` } : null;
    const email = !base
      ? undefined
      : completedAction === "mark_sent"
        ? tpl.handoffMarkedPaidEmail({ ...base, buyer, amountCents: h.amount_cents, app: patch.app_used ?? null })
        : completedAction === "confirm_paid"
          ? tpl.handoffPaymentConfirmedEmail({ ...base, buyer, transferEmail: (await db.from("profiles").select("transfer_email").eq("id", h.buyer_id).single()).data?.transfer_email ?? null })
          : completedAction === "mark_transferred"
            ? tpl.handoffTicketsSentEmail({ ...base, sender })
            : undefined;
    await notify(recipients.filter((id) => id !== me), {
      groupId: h.group_id,
      kind: "handoff",
      title: update.actionLabel ? `${update.actionLabel}: your step` : "Handoff complete",
      body: update.body,
      link: `/offer/${h.offer_id}`,
      origin: requestOrigin(),
      email,
    });
    return { status: next };
  });

/** Holder's open offers for a game, so the offer form can hide seats already offered. */
export const offeredSeats = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid, gameId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { data: offers } = await db.from("offers").select("seats").eq("group_id", data.groupId).eq("team_game_id", data.gameId).in("status", ["open", "awarded"]);
    return (offers ?? []).flatMap((o) => o.seats);
  });

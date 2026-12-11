import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { seatLine } from "./seat-line";
import type { Tables } from "@/integrations/supabase/types";
import { canSeeOffer, MEMBER_ROLES, profileNames, requireRole } from "./access.server";
import type {
  ChatInboxItem,
  ChatMessageView,
  ChatReportView,
  ChatThreadView,
  ConversationKind,
} from "./chat-types";
import { ensureConversation } from "./chat-writer.server";
import { getRequestHeader } from "@tanstack/react-start/server";
import { EMULATION_HEADER } from "./emulation-state";

export type ConversationRow = Tables<"conversations">;

type GroupRelation = {
  name: string;
  teams: { name: string; logo: string | null } | null;
};

export async function requireThreadAccess(conversation: ConversationRow, userId: string) {
  if (conversation.kind === "friend") {
    const { data: offer } = await db.from("offers").select("holder_id").eq("id", conversation.offer_id ?? "").maybeSingle();
    if (!offer || !conversation.friend_user_id || (userId !== offer.holder_id && userId !== conversation.friend_user_id)) throw new Error("This private chat is only for the holder and friend");
    if (userId === conversation.friend_user_id) { const { error } = await db.rpc("friend_offer_for", { p_user: userId, p_offer_id: conversation.offer_id! }); if (error) throw new Error("This thread is no longer available"); }
    return { otherUserId: userId === offer.holder_id ? conversation.friend_user_id : offer.holder_id, offerId: conversation.offer_id };
  }
  if (conversation.kind === "group") {
    await requireRole(conversation.group_id, userId, MEMBER_ROLES);
    return { otherUserId: null, offerId: null };
  }
  if (conversation.kind === "offer") {
    if (!conversation.offer_id) throw new Error("Conversation not found");
    const access = await canSeeOffer(conversation.offer_id, userId);
    if (!access.visible) throw new Error("This offer chat isn't available to you");
    return { otherUserId: null, offerId: conversation.offer_id };
  }
  if (conversation.kind === "direct" && conversation.handoff_id) {
    const { data: handoff } = await db
      .from("handoffs")
      .select("buyer_id, seller_id, offer_id")
      .eq("id", conversation.handoff_id)
      .single();
    if (!handoff || (handoff.buyer_id !== userId && handoff.seller_id !== userId))
      throw new Error("This private chat is only for the buyer and seller");
    return {
      otherUserId: handoff.buyer_id === userId ? handoff.seller_id : handoff.buyer_id,
      offerId: handoff.offer_id,
    };
  }
  if (conversation.kind === "direct" || conversation.kind === "custom") {
    await requireRole(conversation.group_id, userId, MEMBER_ROLES);
    const { data: participation } = await db
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", conversation.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!participation) throw new Error("You're not part of this conversation");
    const { data: participants } = await db
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", conversation.id);
    const otherUserId = conversation.kind === "direct"
      ? (participants ?? []).find((p) => p.user_id !== userId)?.user_id ?? null
      : null;
    return { otherUserId, offerId: null };
  }
  throw new Error("Conversation not found");
}

export async function directBlockState(userId: string, otherUserId: string | null) {
  if (!otherUserId) return { blockedByMe: false, blockedByThem: false };
  const { data } = await db
    .from("user_blocks")
    .select("blocker_id, blocked_id")
    .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
  return {
    blockedByMe: (data ?? []).some((b) => b.blocker_id === userId && b.blocked_id === otherUserId),
    blockedByThem: (data ?? []).some(
      (b) => b.blocker_id === otherUserId && b.blocked_id === userId,
    ),
  };
}

export async function readThread(
  conversation: ConversationRow,
  userId: string,
  before?: { id: string; createdAt: string },
): Promise<ChatThreadView> {
  const access = await requireThreadAccess(conversation, userId);
  const { otherUserId } = access;
  const emulating = !!getRequestHeader(EMULATION_HEADER);
  if (!emulating) await db
    .from("chat_settings")
    .upsert(
      { conversation_id: conversation.id, user_id: userId },
      { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
    );
  const [{ data: settings }, { data: rows }, blockState] = await Promise.all([
    db
      .from("chat_settings")
      .select("muted, last_read_at")
      .eq("conversation_id", conversation.id)
      .eq("user_id", userId)
      .single(),
    db
      .from("chat_messages")
      .select("*")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .or(before ? `created_at.lt.${before.createdAt},and(created_at.eq.${before.createdAt},id.lt.${before.id})` : "id.not.is.null")
      .limit(conversation.kind === "friend" ? 31 : 201),
    directBlockState(userId, otherUserId),
  ]);
  const pageSize = conversation.kind === "friend" ? 30 : 200;
  const hasOlder = (rows?.length ?? 0) > pageSize;
  const messages = (rows ?? []).slice(0, pageSize).reverse();
  const names = await profileNames([
    ...messages.map((m) => m.sender_id).filter((x): x is string => !!x),
    ...(otherUserId ? [otherUserId] : []),
    userId,
  ]);
  names.set(userId, { name: "You", avatar: names.get(userId)?.avatar ?? null });
  const lastRead = settings?.last_read_at ? new Date(settings.last_read_at).getTime() : Date.now();
  const mapped: ChatMessageView[] = messages.map((m) => {
    const meta = (m.metadata ?? {}) as { actionLabel?: unknown; tradeId?: unknown };
    return {
      id: m.id,
      body: m.body,
      kind: m.kind as "user" | "system",
      senderId: m.sender_id,
      senderName: m.sender_id ? (names.get(m.sender_id)?.name ?? "Member") : "Rowbird",
      senderAvatar: m.sender_id ? (names.get(m.sender_id)?.avatar ?? null) : null,
      createdAt: m.created_at,
      actionLabel: typeof meta.actionLabel === "string" ? meta.actionLabel : null,
      tradeId: typeof meta.tradeId === "string" ? meta.tradeId : null,
    };
  });
  const unread = settings?.muted
    ? 0
    : mapped.filter((m) => m.senderId !== userId && new Date(m.createdAt).getTime() > lastRead)
        .length;
  if (!before && !emulating) await db
    .from("chat_settings")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversation.id)
    .eq("user_id", userId);
  return {
    conversationId: conversation.id,
    kind: conversation.kind as ConversationKind,
    groupId: conversation.group_id,
    offerId: access.offerId ?? conversation.offer_id ?? null,
    muted: settings?.muted ?? false,
    unread,
    messages: mapped,
    hasOlder,
    otherUserId,
    otherName: otherUserId ? (names.get(otherUserId)?.name ?? "Member") : null,
    ...blockState,
  };
}

/** Every conversation the signed-in person can open, plus the last activity for the inbox. */
export async function listChatInbox(userId: string): Promise<ChatInboxItem[]> {
  const [rolesResult, tierResult, ownOffersResult, handoffsResult, participantResult] = await Promise.all([
    db
      .from("group_roles")
      .select("group_id, role, groups(name, teams(name, logo))")
      .eq("user_id", userId),
    db.from("offer_tiers").select("offer_id").contains("user_ids", [userId]),
    db.from("offers").select("id, group_id").eq("holder_id", userId),
    db
      .from("handoffs")
      .select("id, offer_id, group_id, buyer_id, seller_id, given_to_friend")
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`),
    db
      .from("conversation_participants")
      .select("conversation_id, conversations(*)")
      .eq("user_id", userId),
  ]);

  const roleRows = rolesResult.data ?? [];
  const groupIds = roleRows
    .filter((r) => MEMBER_ROLES.includes(r.role))
    .map((r) => r.group_id);
  const adminGroupIds = roleRows
    .filter((r) => r.role === "owner" || r.role === "admin")
    .map((r) => r.group_id);
  const groupById = new Map<string, { name: string; team: string | null; logo: string | null }>();
  for (const row of roleRows) {
    const group = row.groups as unknown as GroupRelation | null;
    if (group) {
      groupById.set(row.group_id, {
        name: group.name,
        team: group.teams?.name ?? null,
        logo: group.teams?.logo ?? null,
      });
    }
  }

  const { data: adminOffers } = adminGroupIds.length
    ? await db.from("offers").select("id, group_id").in("group_id", adminGroupIds)
    : { data: [] as { id: string; group_id: string }[] };
  const handoffs = (handoffsResult.data ?? []).filter((h): h is typeof h & { buyer_id: string } => !h.given_to_friend && !!h.buyer_id);
  const offerIds = new Set<string>([
    ...(tierResult.data ?? []).map((o) => o.offer_id),
    ...(ownOffersResult.data ?? []).map((o) => o.id),
    ...(adminOffers ?? []).map((o) => o.id),
    ...handoffs.filter((h) => !h.given_to_friend).map((h) => h.offer_id),
  ]);
  const { data: candidateOffers } = offerIds.size
    ? await db.from("offers").select("id, group_id").in("id", [...offerIds])
    : { data: [] as { id: string; group_id: string }[] };
  const visibleOfferChecks = await Promise.all(
    (candidateOffers ?? []).map(async (offer) =>
      (await canSeeOffer(offer.id, userId)).visible ? offer : null,
    ),
  );
  const visibleOffers = visibleOfferChecks.filter((o): o is { id: string; group_id: string } => !!o);

  const participantConversations = (participantResult.data ?? [])
    .map((p) => p.conversations as unknown as ConversationRow | null)
    .filter((c): c is ConversationRow =>
      !!c && groupIds.includes(c.group_id) &&
      (c.kind === "custom" || (c.kind === "direct" && !c.handoff_id)),
    );

  const [groupConversations, offerConversations, handoffConversations] = await Promise.all([
    Promise.all(groupIds.map((groupId) => ensureConversation({ groupId, kind: "group" }))),
    Promise.all(visibleOffers.map((offer) =>
      ensureConversation({ groupId: offer.group_id, kind: "offer", offerId: offer.id }),
    )),
    Promise.all(handoffs.map((handoff) =>
      ensureConversation({ groupId: handoff.group_id, kind: "direct", handoffId: handoff.id }),
    )),
  ]);

  const { data: privateFriendConversations } = await db.from("conversations").select("*").eq("kind", "friend").in("offer_id", (ownOffersResult.data ?? []).map((o) => o.id));
  const conversations = [...new Map(
    [...groupConversations, ...offerConversations, ...handoffConversations, ...participantConversations, ...(privateFriendConversations ?? [])]
      .map((c) => [c.id, c] as const),
  ).values()];
  if (!conversations.length) return [];

  const conversationIds = conversations.map((c) => c.id);
  const participantConversationIds = conversations
    .filter((c) => c.kind === "custom" || (c.kind === "direct" && !c.handoff_id))
    .map((c) => c.id);
  const allOfferIds = [...new Set([
    ...conversations.map((c) => c.offer_id).filter((id): id is string => !!id),
    ...handoffs.filter((h) => !h.given_to_friend).map((h) => h.offer_id),
  ])];

  const [messagesResult, settingsResult, participantsResult, offerDetailsResult] = await Promise.all([
    db
      .from("chat_messages")
      .select("id, conversation_id, sender_id, body, created_at")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: false })
      .limit(2000),
    db
      .from("chat_settings")
      .select("conversation_id, muted, last_read_at")
      .eq("user_id", userId)
      .in("conversation_id", conversationIds),
    participantConversationIds.length
      ? db
          .from("conversation_participants")
          .select("conversation_id, user_id")
          .in("conversation_id", participantConversationIds)
      : Promise.resolve({ data: [] as { conversation_id: string; user_id: string }[] }),
    allOfferIds.length
      ? db
          .from("offers")
          .select("id, group_id, seats, team_games(opponent_name, starts_at)")
          .in("id", allOfferIds)
      : Promise.resolve({
          data: [] as { id: string; group_id: string; seats: string[]; team_games: { opponent_name: string; starts_at: string } | null }[],
        }),
  ]);

  const messages = messagesResult.data ?? [];
  const latestByConversation = new Map<string, (typeof messages)[number]>();
  for (const message of messages) {
    if (!latestByConversation.has(message.conversation_id)) {
      latestByConversation.set(message.conversation_id, message);
    }
  }
  const settingsByConversation = new Map(
    (settingsResult.data ?? []).map((s) => [s.conversation_id, s] as const),
  );
  const participantsByConversation = new Map<string, string[]>();
  for (const p of participantsResult.data ?? []) {
    participantsByConversation.set(p.conversation_id, [
      ...(participantsByConversation.get(p.conversation_id) ?? []),
      p.user_id,
    ]);
  }
  const offerById = new Map(
    (offerDetailsResult.data ?? []).map((o) => [o.id, o] as const),
  );
  const handoffById = new Map(handoffs.map((h) => [h.id, h] as const));
  const offerGroupIds = [...new Set((offerDetailsResult.data ?? []).map((o) => o.group_id))];
  const { data: pkgRows } = offerGroupIds.length
    ? await db.from("packages").select("group_id, section, row_label, extras").in("group_id", offerGroupIds)
    : { data: [] as { group_id: string; section: string; row_label: string; extras: string }[] };
  const pkgByGroup = new Map((pkgRows ?? []).map((p) => [p.group_id, { section: p.section, row: p.row_label, extras: p.extras }]));
  const names = await profileNames([
    ...messages.map((m) => m.sender_id).filter((id): id is string => !!id),
    ...handoffs.flatMap((h) => [h.buyer_id, h.seller_id]),
    ...conversations.map((c) => c.friend_user_id).filter((id): id is string => !!id),
    ...(participantsResult.data ?? []).map((p) => p.user_id),
  ]);

  return conversations.map((conversation): ChatInboxItem => {
    const group = groupById.get(conversation.group_id) ?? { name: "Group", team: null, logo: null };
    const kind = conversation.kind as ConversationKind;
    const participants = participantsByConversation.get(conversation.id) ?? [];
    const handoff = conversation.handoff_id ? handoffById.get(conversation.handoff_id) : undefined;
    const offerId = conversation.offer_id ?? handoff?.offer_id ?? null;
    const offer = offerId ? offerById.get(offerId) : undefined;
    const opponent = (offer?.team_games as unknown as { opponent_name: string } | null)?.opponent_name;
    const avatarUserId = kind === "friend" ? conversation.friend_user_id : kind === "direct" && handoff
      ? handoff.buyer_id === userId ? handoff.seller_id : handoff.buyer_id
      : kind === "direct" || kind === "custom"
        ? participants.find((id) => id !== userId) ?? null
        : null;

    let title = group.name;
    let subtitle = "Group chat";
    if (kind === "friend") {
      title = `${names.get(conversation.friend_user_id ?? "")?.name ?? "Friend"} (friend)`;
      subtitle = `${group.name} · Private friend chat`;
    } else if (kind === "offer") {
      title = opponent ? `vs ${opponent}` : "Game offer";
      subtitle = offer ? seatLine(pkgByGroup.get(offer.group_id), offer.seats) || `${group.name} · Offer chat` : `${group.name} · Offer chat`;
    } else if (kind === "direct" && handoff) {
      const otherId = handoff.buyer_id === userId ? handoff.seller_id : handoff.buyer_id;
      title = names.get(otherId)?.name ?? "Member";
      subtitle = `Private handoff${opponent ? ` · vs ${opponent}` : ""}${offer ? ` · ${seatLine(pkgByGroup.get(offer.group_id), offer.seats)}` : ""}`;
    } else if (kind === "direct") {
      const otherId = participants.find((id) => id !== userId);
      title = (otherId ? names.get(otherId)?.name : null) ?? "Private chat";
      subtitle = `${group.name} · Private chat`;
    } else if (kind === "custom") {
      const otherNames = participants
        .filter((id) => id !== userId)
        .map((id) => names.get(id)?.name ?? "Member");
      title = otherNames.length > 2
        ? `${otherNames.slice(0, 2).join(", ")} +${otherNames.length - 2}`
        : otherNames.join(", ") || "Custom chat";
      subtitle = `${group.name} · ${participants.length} people`;
    }

    const latest = latestByConversation.get(conversation.id);
    const settings = settingsByConversation.get(conversation.id);
    const lastRead = settings?.last_read_at ? new Date(settings.last_read_at).getTime() : 0;
    const unread = settings?.muted
      ? 0
      : messages.filter((m) =>
          m.conversation_id === conversation.id &&
          m.sender_id !== userId &&
          new Date(m.created_at).getTime() > lastRead
        ).length;
    return {
      conversationId: conversation.id,
      kind,
      groupId: conversation.group_id,
      groupName: group.name,
      title,
      subtitle,
      logo: group.logo,
      avatar: avatarUserId ? names.get(avatarUserId)?.avatar ?? null : null,
      offerId,
      participantIds: participants,
      lastMessage: latest?.body ?? null,
      lastSender: latest
        ? latest.sender_id
          ? latest.sender_id === userId
            ? "You"
            : names.get(latest.sender_id)?.name ?? "Member"
          : "Rowbird"
        : null,
      lastMessageAt: latest?.created_at ?? null,
      createdAt: conversation.created_at,
      unread,
    };
  }).sort((a, b) =>
    (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt),
  );
}

export async function reportsForGroup(groupId: string): Promise<ChatReportView[]> {
  const { data: conversations } = await db
    .from("conversations")
    .select("id")
    .eq("group_id", groupId).neq("kind", "friend");
  const conversationIds = (conversations ?? []).map((c) => c.id);
  if (!conversationIds.length) return [];
  const { data: messages } = await db
    .from("chat_messages")
    .select("id, body, sender_id")
    .in("conversation_id", conversationIds);
  const messageIds = (messages ?? []).map((m) => m.id);
  if (!messageIds.length) return [];
  const { data: reports } = await db
    .from("message_reports")
    .select("*")
    .in("message_id", messageIds)
    .order("created_at", { ascending: false })
    .limit(100);
  const byId = new Map((messages ?? []).map((m) => [m.id, m]));
  const names = await profileNames([
    ...(reports ?? []).map((r) => r.reporter_id),
    ...(messages ?? []).map((m) => m.sender_id).filter((x): x is string => !!x),
  ]);
  return (reports ?? []).map((r) => {
    const message = byId.get(r.message_id);
    return {
      id: r.id,
      reason: r.reason,
      details: r.details,
      status: r.status as "open" | "resolved",
      createdAt: r.created_at,
      reporterName: names.get(r.reporter_id)?.name ?? "Member",
      senderName: message?.sender_id ? (names.get(message.sender_id)?.name ?? "Member") : "Member",
      body: message?.body ?? "Message unavailable",
    };
  });
}

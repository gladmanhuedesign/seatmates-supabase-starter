import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Tables } from "@/integrations/supabase/types";
import { canSeeOffer, MEMBER_ROLES, profileNames, requireRole } from "./access.server";
import type { ChatMessageView, ChatReportView, ChatThreadView } from "./chat-types";
import { ensureConversation } from "./chat-writer.server";

export type ConversationRow = Tables<"conversations">;
type ConversationKind = "group" | "offer" | "direct";

export async function requireThreadAccess(conversation: ConversationRow, userId: string) {
  if (conversation.kind === "group") {
    await requireRole(conversation.group_id, userId, MEMBER_ROLES);
    return { otherUserId: null };
  }
  if (conversation.kind === "offer") {
    if (!conversation.offer_id) throw new Error("Conversation not found");
    const access = await canSeeOffer(conversation.offer_id, userId);
    if (!access.visible) throw new Error("This offer chat isn't available to you");
    return { otherUserId: null };
  }
  if (!conversation.handoff_id) throw new Error("Conversation not found");
  const { data: handoff } = await db
    .from("handoffs")
    .select("buyer_id, seller_id")
    .eq("id", conversation.handoff_id)
    .single();
  if (!handoff || (handoff.buyer_id !== userId && handoff.seller_id !== userId))
    throw new Error("This private chat is only for the buyer and seller");
  return { otherUserId: handoff.buyer_id === userId ? handoff.seller_id : handoff.buyer_id };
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
): Promise<ChatThreadView> {
  const { otherUserId } = await requireThreadAccess(conversation, userId);
  await db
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
      .limit(200),
    directBlockState(userId, otherUserId),
  ]);
  const messages = (rows ?? []).reverse();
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
      createdAt: m.created_at,
      actionLabel: typeof meta.actionLabel === "string" ? meta.actionLabel : null,
      tradeId: typeof meta.tradeId === "string" ? meta.tradeId : null,
    };
  });
  const unread = settings?.muted
    ? 0
    : mapped.filter((m) => m.senderId !== userId && new Date(m.createdAt).getTime() > lastRead)
        .length;
  await db
    .from("chat_settings")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversation.id)
    .eq("user_id", userId);
  return {
    conversationId: conversation.id,
    kind: conversation.kind as ConversationKind,
    muted: settings?.muted ?? false,
    unread,
    messages: mapped,
    otherUserId,
    otherName: otherUserId ? (names.get(otherUserId)?.name ?? "Member") : null,
    ...blockState,
  };
}

export async function reportsForGroup(groupId: string): Promise<ChatReportView[]> {
  const { data: conversations } = await db
    .from("conversations")
    .select("id")
    .eq("group_id", groupId);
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

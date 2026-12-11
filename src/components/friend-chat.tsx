import { useSuspenseQuery } from "@tanstack/react-query";
import { ChatPanel } from "./chat-panel";
import { friendThreadQuery } from "@/lib/queries";
import type { ChatThreadView } from "@/lib/chat-types";
export function FriendChat({ offerId }: { offerId: string }) {
  const { data: r } = useSuspenseQuery(friendThreadQuery(offerId));
  const thread: ChatThreadView = { conversationId: r.conversation_id, kind: "friend", groupId: "", offerId, muted: r.muted, unread: r.unread, hasOlder: r.has_older, otherUserId: r.holder.user_id, otherName: r.holder.full_name, blockedByMe: r.blocked_by_me, blockedByThem: r.blocked_by_them,
    messages: [...r.messages].reverse().map((m) => ({ id: m.id, body: m.body, kind: m.kind, senderId: m.sender_id, senderName: !m.sender_id ? "Rowbird" : m.sender_id === r.holder.user_id ? r.holder.full_name : "You", senderAvatar: m.sender_id === r.holder.user_id ? r.holder.avatar_url : null, createdAt: m.created_at, actionLabel: null, tradeId: null })) };
  return <ChatPanel thread={thread} groupId="" queryKey={["friend-thread", offerId]} title={`Private chat with ${r.holder.full_name}`} subtitle={`From ${r.group_name}`} />;
}

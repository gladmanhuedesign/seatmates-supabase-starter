import type { ChatMessageView } from "./chat-types";

export function mergeChatMessages(older: ChatMessageView[], latest: ChatMessageView[]): ChatMessageView[] {
  return [...new Map([...older, ...latest].map((message) => [message.id, message])).values()]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
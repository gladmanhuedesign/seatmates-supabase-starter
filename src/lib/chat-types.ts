export type ChatMessageView = {
  id: string;
  body: string;
  kind: "user" | "system";
  senderId: string | null;
  senderName: string;
  senderAvatar: string | null;
  createdAt: string;
  actionLabel: string | null;
  tradeId: string | null;
};

export type ConversationKind = "group" | "offer" | "direct" | "custom" | "friend";

export type ChatThreadView = {
  conversationId: string;
  kind: ConversationKind;
  groupId: string;
  offerId: string | null;
  muted: boolean;
  unread: number;
  messages: ChatMessageView[];
  hasOlder: boolean;
  otherUserId: string | null;
  otherName: string | null;
  blockedByMe: boolean;
  blockedByThem: boolean;
};

export type ChatInboxItem = {
  conversationId: string;
  kind: ConversationKind;
  groupId: string;
  groupName: string;
  title: string;
  subtitle: string;
  logo: string | null;
  /** The other person's photo for private chats, or the first other participant in a custom chat. */
  avatar: string | null;
  offerId: string | null;
  /** People in a private or custom chat; empty for group and offer chats. */
  participantIds: string[];
  lastMessage: string | null;
  lastSender: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  unread: number;
};

export type ChatReportView = {
  id: string;
  reason: string;
  details: string;
  status: "open" | "resolved";
  createdAt: string;
  reporterName: string;
  senderName: string;
  body: string;
};

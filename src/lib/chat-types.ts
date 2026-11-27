export type ChatMessageView = {
  id: string;
  body: string;
  kind: "user" | "system";
  senderId: string | null;
  senderName: string;
  createdAt: string;
  actionLabel: string | null;
  tradeId: string | null;
};

export type ChatThreadView = {
  conversationId: string;
  kind: "group" | "offer" | "direct";
  muted: boolean;
  unread: number;
  messages: ChatMessageView[];
  otherUserId: string | null;
  otherName: string | null;
  blockedByMe: boolean;
  blockedByThem: boolean;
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

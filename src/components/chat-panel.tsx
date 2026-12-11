import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff, Flag, MoreHorizontal, Send, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MemberAvatar } from "@/components/member-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  reportChatMessage,
  getOlderChatMessages,
  sendChatMessage,
  setChatMuted,
  setUserBlock,
} from "@/lib/chat.functions";
import type { ChatMessageView, ChatThreadView } from "@/lib/chat-types";
import { errMsg } from "@/lib/format";
import { mergeChatMessages } from "@/lib/chat-history";

const REPORT_REASONS = {
  harassment: "Harassment or bullying",
  hate: "Hate or threats",
  spam: "Spam or scam",
  other: "Something else",
} as const;

type ReportReason = keyof typeof REPORT_REASONS;

export function ChatPanel({
  thread,
  groupId,
  queryKey,
  title,
  fullScreen = false,
  back,
  action,
  subtitle,
  identity,
}: {
  thread: ChatThreadView;
  groupId: string;
  queryKey: readonly unknown[];
  title: string;
  fullScreen?: boolean;
  back?: ReactNode;
  action?: ReactNode;
  subtitle?: string;
  identity?: ReactNode;
}) {
  const qc = useQueryClient();
  const send = useServerFn(sendChatMessage);
  const mute = useServerFn(setChatMuted);
  const report = useServerFn(reportChatMessage);
  const block = useServerFn(setUserBlock);
  const loadOlder = useServerFn(getOlderChatMessages);
  const [history, setHistory] = useState<ChatMessageView[]>([]);
  const [historyFor, setHistoryFor] = useState(thread.conversationId);
  const [hasOlder, setHasOlder] = useState(thread.hasOlder);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const allMessages = mergeChatMessages(historyFor === thread.conversationId ? history : [], thread.messages);
  const prependHeight = useRef<number | null>(null);
  const atBottom = useRef(true);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportMessage, setReportMessage] = useState<ChatMessageView | null>(null);
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [details, setDetails] = useState("");
  const messages = useRef<HTMLDivElement>(null);
  const Container = fullScreen ? "section" : Card;
  const directBlocked = (thread.kind === "direct" || thread.kind === "friend") && (thread.blockedByMe || thread.blockedByThem);

  useEffect(() => {
    setHistory([]);
    setHistoryFor(thread.conversationId);
    setHasOlder(thread.hasOlder);
    atBottom.current = true;
  }, [thread.conversationId]);

  useEffect(() => {
    setHistory((previous) => mergeChatMessages(previous, thread.messages));
  }, [thread.messages]);

  useEffect(() => {
    const scroller = messages.current;
    if (!scroller) return;
    if (prependHeight.current !== null) {
      scroller.scrollTop += scroller.scrollHeight - prependHeight.current;
      prependHeight.current = null;
    } else if (atBottom.current) scroller.scrollTop = scroller.scrollHeight;
  }, [allMessages.length]);

  async function olderMessages() {
    const first = allMessages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await loadOlder({ data: { conversationId: thread.conversationId, beforeId: first.id } });
      prependHeight.current = messages.current?.scrollHeight ?? null;
      setHistory((previous) => mergeChatMessages(page.messages, previous));
      setHasOlder(page.hasOlder);
    } catch (error) { toast.error(errMsg(error)); }
    finally { setLoadingOlder(false); }
  }

  async function refresh() {
    await qc.invalidateQueries({ queryKey: [...queryKey] });
  }

  async function onSend(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim() || directBlocked) return;
    setBusy(true);
    try {
      await send({ data: { conversationId: thread.conversationId, body } });
      setBody("");
      await refresh();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleMute() {
    try {
      await mute({ data: { conversationId: thread.conversationId, muted: !thread.muted } });
      await refresh();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function toggleBlock(userId: string, blocked: boolean) {
    if (
      blocked &&
      !window.confirm(
        "Block private messages with this person? Group and offer messages will stay visible.",
      )
    )
      return;
    try {
      await block({ data: { userId, block: blocked } });
      toast.success(blocked ? "Private messages blocked" : "Private messages unblocked");
      await qc.invalidateQueries();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function submitReport() {
    if (!reportMessage) return;
    try {
      await report({ data: { messageId: reportMessage.id, reason, details } });
      toast.success("Report sent to the group admins");
      setReportMessage(null);
      setDetails("");
      await qc.invalidateQueries();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <Container className={fullScreen ? "fixed inset-0 z-30 flex h-dvh min-h-0 flex-col overflow-hidden bg-background" : "overflow-hidden"}>
      <div className="flex shrink-0 items-center gap-2 border-b bg-background px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-6">
        {back}
        {identity}
        <div className="min-w-0 flex-1">
          {fullScreen ? <h1 className="truncate font-display text-lg font-bold">{title}</h1> : <h2 className="truncate font-display text-lg font-bold">{title}</h2>}
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          {thread.unread > 0 && (
            <p className="text-xs font-semibold text-primary">{thread.unread} new</p>
          )}
        </div>
        {action}
        {(thread.kind === "direct" || thread.kind === "friend") && thread.otherUserId && thread.blockedByMe && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => thread.otherUserId && toggleBlock(thread.otherUserId, false)}
          >
            <ShieldOff /> Unblock
          </Button>
        )}
        <Button
          size={fullScreen ? "icon" : "sm"}
          variant="ghost"
          onClick={toggleMute}
          aria-label={thread.muted ? "Unmute conversation" : "Mute conversation"}
          title={thread.muted ? "Unmute conversation" : "Mute conversation"}
        >
          {thread.muted ? <BellOff /> : <Bell />} {!fullScreen && (thread.muted ? "Muted" : "Mute")}
        </Button>
      </div>

      <div ref={messages} onScroll={(event) => { const el = event.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} className={fullScreen ? "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6" : "max-h-[28rem] min-h-40 overflow-y-auto px-3 py-4"} aria-live="polite" aria-label="Conversation messages">
        {hasOlder && <div className="mb-4 text-center"><Button variant="outline" size="sm" onClick={olderMessages} disabled={loadingOlder}>{loadingOlder ? "Loading…" : "Older messages"}</Button></div>}
        {allMessages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No messages yet. Start the conversation.
          </p>
        ) : (
          <div className="space-y-3">
            {allMessages.map((message) => (
              <MessageRow
                key={message.id}
                message={message}
                groupId={groupId}
                offerId={thread.offerId}
                onReport={() => setReportMessage(message)}
                onBlock={() => message.senderId && toggleBlock(message.senderId, true)}
              />
            ))}
          </div>
        )}
      </div>

      {directBlocked ? (
        <p className="shrink-0 border-t bg-muted/50 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground">
          {thread.blockedByMe
            ? "You blocked private messages with this person. Unblock to reply."
            : "Private messages aren't available between you and this person."}
        </p>
      ) : (
        <form onSubmit={onSend} className={fullScreen ? "flex shrink-0 items-center gap-2 border-t bg-background px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6" : "flex items-center gap-2 border-t p-2"}>
          <Input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={thread.kind === "friend" ? 1000 : 2000}
            placeholder="Write a message…"
            aria-label={`Message ${title}`}
            className="h-11"
          />
          <Button
            type="submit"
            size="icon"
            className="size-11 shrink-0"
            disabled={busy || !body.trim()}
            aria-label="Send message"
          >
            <Send />
          </Button>
        </form>
      )}

      <Dialog open={!!reportMessage} onOpenChange={(open) => !open && setReportMessage(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this message</DialogTitle>
            <DialogDescription>{thread.kind === "friend" ? "Your report is saved privately; it is not shared with group admins." : "Only the group admins will see your report."}</DialogDescription>
          </DialogHeader>
          {reportMessage && (
            <blockquote className="max-h-28 overflow-y-auto rounded-lg border bg-muted/50 p-3 text-sm">
              “{reportMessage.body}”
            </blockquote>
          )}
          <div className="space-y-2">
            <Label htmlFor="report-reason">What happened?</Label>
            <Select value={reason} onValueChange={(v) => setReason(v as ReportReason)}>
              <SelectTrigger id="report-reason">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(REPORT_REASONS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="report-details">Details (optional)</Label>
            <Textarea
              id="report-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={500}
              placeholder="Anything the admins should know?"
            />
          </div>
          <DialogFooter>
            <Button onClick={submitReport}>Send report</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Container>
  );
}

function MessageRow({
  message,
  groupId,
  offerId,
  onReport,
  onBlock,
}: {
  message: ChatMessageView;
  groupId: string;
  offerId: string | null;
  onReport: () => void;
  onBlock: () => void;
}) {
  if (message.kind === "system") {
    return (
      <div className="mx-auto max-w-sm rounded-lg border border-dashed bg-secondary/60 px-3 py-2 text-center">
        <p className="text-xs font-semibold text-secondary-foreground">{message.body}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">{messageTime(message.createdAt)}</p>
        {message.actionLabel && (
          <Button asChild size="sm" variant="outline" className="mt-2">
            {offerId ? (
              <Link to="/offer/$offerId" params={{ offerId }}>{message.actionLabel}</Link>
            ) : (
              <a href="#handoff">{message.actionLabel}</a>
            )}
          </Button>
        )}
        {message.tradeId && (
          <Button asChild size="sm" variant="outline" className="mt-2">
            <Link to="/g/$groupId/trades/$tradeId" params={{ groupId, tradeId: message.tradeId }}>
              View trade
            </Link>
          </Button>
        )}
      </div>
    );
  }
  const isMine = message.senderName === "You";
  return (
    <div className={`flex gap-1 ${isMine ? "justify-end" : "justify-start"}`}>
      {!isMine && (
        <MemberAvatar
          name={message.senderName}
          avatar={message.senderAvatar}
          size={26}
          className="mt-auto mb-4"
        />
      )}
      <div
        className={`min-w-0 max-w-[85%] rounded-lg px-3 py-2 sm:max-w-[min(75%,40rem)] ${isMine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-card"}`}
      >
        {!isMine && <p className="mb-0.5 text-xs font-bold text-primary">{message.senderName}</p>}
        <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm">{message.body}</p>
        <p
          className={`mt-1 text-[10px] ${isMine ? "text-primary-foreground/70" : "text-muted-foreground"}`}
        >
          {messageTime(message.createdAt)}
        </p>
      </div>
      {message.senderId && !isMine && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label={`Actions for ${message.senderName}'s message`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onReport}>
              <Flag /> Report message
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onBlock}>
              <ShieldOff /> Block private messages
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

function messageTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

import { useEffect, useRef, useState } from "react";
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
  sendChatMessage,
  setChatMuted,
  setUserBlock,
} from "@/lib/chat.functions";
import type { ChatMessageView, ChatThreadView } from "@/lib/chat-types";
import { errMsg } from "@/lib/format";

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
}: {
  thread: ChatThreadView;
  groupId: string;
  queryKey: readonly unknown[];
  title: string;
}) {
  const qc = useQueryClient();
  const send = useServerFn(sendChatMessage);
  const mute = useServerFn(setChatMuted);
  const report = useServerFn(reportChatMessage);
  const block = useServerFn(setUserBlock);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportMessage, setReportMessage] = useState<ChatMessageView | null>(null);
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [details, setDetails] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const directBlocked = thread.kind === "direct" && (thread.blockedByMe || thread.blockedByThem);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [thread.messages.length]);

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
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-bold">{title}</h2>
          {thread.unread > 0 && (
            <p className="text-xs font-semibold text-primary">{thread.unread} new</p>
          )}
        </div>
        {thread.kind === "direct" && thread.otherUserId && thread.blockedByMe && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => thread.otherUserId && toggleBlock(thread.otherUserId, false)}
          >
            <ShieldOff /> Unblock
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={toggleMute}
          aria-label={thread.muted ? "Unmute conversation" : "Mute conversation"}
        >
          {thread.muted ? <BellOff /> : <Bell />} {thread.muted ? "Muted" : "Mute"}
        </Button>
      </div>

      <div className="max-h-[28rem] min-h-40 overflow-y-auto px-3 py-4" aria-live="polite">
        {thread.messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No messages yet. Start the conversation.
          </p>
        ) : (
          <div className="space-y-3">
            {thread.messages.map((message) => (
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
        <div ref={bottom} />
      </div>

      {directBlocked ? (
        <p className="border-t bg-muted/50 px-3 py-3 text-sm text-muted-foreground">
          {thread.blockedByMe
            ? "You blocked private messages with this person. Unblock to reply."
            : "Private messages aren't available between you and this person."}
        </p>
      ) : (
        <form onSubmit={onSend} className="flex items-center gap-2 border-t p-2">
          <Input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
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
            <DialogDescription>Only the group admins will see your report.</DialogDescription>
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
    </Card>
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
      <div
        className={`max-w-[85%] rounded-2xl px-3 py-2 ${isMine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-card"}`}
      >
        {!isMine && <p className="mb-0.5 text-xs font-bold text-primary">{message.senderName}</p>}
        <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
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

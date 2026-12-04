import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, MessagesSquare, Plus } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty } from "@/components/app-shell";
import { ChatPanel } from "@/components/chat-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { startChat } from "@/lib/chat.functions";
import type { ChatInboxItem } from "@/lib/chat-types";
import { errMsg } from "@/lib/format";
import { chatInboxQuery, chatMembersQuery, chatThreadQuery, groupQuery, groupsQuery } from "@/lib/queries";
import { useCurrentGroup } from "@/lib/current-group";

type Search = { conversation?: string; group?: string };

export const Route = createFileRoute("/_authenticated/chat")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search["conversation"] === "string" ? { conversation: search["conversation"] } : {}),
    ...(typeof search["group"] === "string" ? { group: search["group"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Chat — Rowbird" },
      { name: "description", content: "Your group and private season-ticket conversations." },
      { property: "og:title", content: "Chat — Rowbird" },
      { property: "og:description", content: "Your group and private season-ticket conversations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(chatInboxQuery()),
    context.queryClient.ensureQueryData(groupsQuery()),
  ]),
  component: ChatInboxPage,
});

function ChatInboxPage() {
  const search = Route.useSearch();
  const { data: allConversations } = useSuspenseQuery(chatInboxQuery());
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const current = useCurrentGroup(search.group ?? null);
  const scopeId = current.groupId;
  const scopeMembers = useQuery({ ...groupQuery(scopeId ?? ""), enabled: !!scopeId });
  const memberIds = new Set((scopeMembers.data?.members ?? []).map((m) => m.userId));
  // The group's chat, its offer threads and DMs; a one-on-one chat shows in every group you share with that person.
  const conversations = scopeId
    ? allConversations.filter((c) =>
        c.groupId === scopeId ||
        (c.kind === "direct" && !c.offerId && c.participantIds.length === 2 && c.participantIds.every((id) => memberIds.has(id))))
    : allConversations;
  const chatGroups = groups.filter((group) => group.roles.some((role) => role !== "friend"));
  const [composerOpen, setComposerOpen] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const activeGroupId = groupId || (chatGroups.some((g) => g.id === scopeId) ? scopeId ?? "" : "") || chatGroups[0]?.id || "";
  const members = useQuery({
    ...chatMembersQuery(activeGroupId),
    enabled: composerOpen && !!activeGroupId,
  });
  const create = useServerFn(startChat);
  const navigate = Route.useNavigate();
  const qc = useQueryClient();

  if (search.conversation) {
    return (
      <ConversationPage
        conversationId={search.conversation}
        item={allConversations.find((c) => c.conversationId === search.conversation)}
      />
    );
  }

  async function openConversation() {
    if (!selected.length) return;
    setBusy(true);
    try {
      const result = await create({
        data: { groupId: activeGroupId, participantIds: selected },
      });
      setComposerOpen(false);
      setSelected([]);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["chat-inbox"] }),
        qc.invalidateQueries({ queryKey: ["chat-thread", result.conversationId] }),
      ]);
      await navigate({ search: { conversation: result.conversationId, group: activeGroupId } });
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title={current.group ? `${current.group.name} chat` : "Chat"} groupId={scopeId}>
      {chatGroups.length > 0 && (
        <div className="mb-3">
          <Button size="sm" onClick={() => setComposerOpen(true)}><Plus /> New chat</Button>
        </div>
      )}
      {conversations.length === 0 ? (
        <Empty>
          No conversations yet. <Link to="/start" className="font-semibold text-primary underline">Start or join a group</Link> to chat.
        </Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {conversations.map((conversation) => (
            <Link
              key={conversation.conversationId}
              to="/chat"
              search={{ conversation: conversation.conversationId, ...(scopeId ? { group: scopeId } : {}) }}
              resetScroll={false}
            >
              <Card className="flex items-center gap-3 p-3">
                {conversation.logo ? (
                  <img src={conversation.logo} alt="" className="size-11 shrink-0 object-contain" />
                ) : (
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <MessagesSquare className="size-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate font-semibold">{conversation.title}</p>
                    {conversation.lastMessageAt && (
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {inboxTime(conversation.lastMessageAt)}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{conversation.subtitle}</p>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {conversation.lastMessage
                      ? `${conversation.lastSender ? `${conversation.lastSender}: ` : ""}${conversation.lastMessage}`
                      : "No messages yet"}
                  </p>
                </div>
                {conversation.unread > 0 ? (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {conversation.unread > 99 ? "99+" : conversation.unread}
                  </span>
                ) : (
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog
        open={composerOpen}
        onOpenChange={(open) => {
          setComposerOpen(open);
          if (!open) setSelected([]);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New conversation</DialogTitle>
            <DialogDescription>Choose a group, then one person or several people. Everyone selected can read and reply.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="chat-group">Group</Label>
            <Select
              value={activeGroupId}
              onValueChange={(value) => {
                setGroupId(value);
                setSelected([]);
              }}
            >
              <SelectTrigger id="chat-group"><SelectValue placeholder="Choose a group" /></SelectTrigger>
              <SelectContent>
                {chatGroups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>People</Label>
            <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg border p-2">
              {members.isPending ? (
                <p className="p-3 text-sm text-muted-foreground">Loading members…</p>
              ) : members.isError ? (
                <p className="p-3 text-sm text-destructive">Couldn't load this group's members.</p>
              ) : !members.data?.length ? (
                <p className="p-3 text-sm text-muted-foreground">No other members have joined this group yet.</p>
              ) : (
                members.data.map((member) => {
                  const picked = selected.includes(member.userId);
                  return (
                    <button
                      key={member.userId}
                      type="button"
                      aria-pressed={picked}
                      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold ${picked ? "bg-primary/10 text-primary" : "hover:bg-secondary"}`}
                      onClick={() => setSelected((current) =>
                        picked
                          ? current.filter((id) => id !== member.userId)
                          : [...current, member.userId],
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{member.name}</span>
                      {picked && <Check className="size-4 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full" disabled={busy || !selected.length} onClick={openConversation}>
              {busy ? "Starting…" : selected.length > 1 ? "Start group chat" : "Start chat"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function ConversationPage({ conversationId, item }: { conversationId: string; item: ChatInboxItem | undefined }) {
  const { data: thread } = useSuspenseQuery(chatThreadQuery(conversationId));
  const offerId = item?.offerId ?? thread.offerId;
  return (
    <ChatPanel
      fullScreen
      thread={thread}
      groupId={thread.groupId}
      queryKey={["chat-thread", conversationId]}
      title={item?.title ?? thread.otherName ?? "Conversation"}
      {...(item ? { subtitle: item.subtitle } : {})}
      back={
        <Button asChild size="icon" variant="ghost" className="shrink-0">
          <Link to="/chat" search={{ group: thread.groupId }} aria-label="Back to chats" title="Back to chats">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
      }
      action={offerId ? (
        <Button asChild size="sm" variant="outline">
          <Link to="/offer/$offerId" params={{ offerId }}>View offer</Link>
        </Button>
      ) : undefined}
    />
  );
}

function inboxTime(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

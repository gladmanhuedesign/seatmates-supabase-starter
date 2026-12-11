import { useSuspenseQuery } from "@tanstack/react-query";
import { friendThreadsQuery } from "@/lib/queries";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AppShell, Card, Empty } from "@/components/app-shell";

export const Route = createFileRoute("/_authenticated/friend_/chat")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Chat — Rowbird" },
      { name: "description", content: "Messages with the people who offer you games." },
      { property: "og:title", content: "Chat — Rowbird" },
      { property: "og:description", content: "Messages with the people who offer you games." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(friendThreadsQuery()),
  errorComponent: () => <AppShell title="Chat"><Empty>Couldn't load your private chats. Please try again.</Empty></AppShell>,
  notFoundComponent: () => <AppShell title="Chat"><Empty>Chat not found.</Empty></AppShell>,
  component: FriendChatInbox,
});
function FriendChatInbox() {
  const { data: threads } = useSuspenseQuery(friendThreadsQuery());
  return <AppShell title="Chat">{!threads.length ? <Empty>No private conversations yet. Open an offer to message its holder.</Empty> : <div className="space-y-3">{threads.map((t) => <Card key={t.conversation_id} className="p-4"><Link to="/friend/offer/$offerId" params={{ offerId: t.offer_id }} className="block"><p className="font-semibold">{t.holder.full_name}{t.unread > 0 && <span className="ml-2 text-primary">{t.unread} unread</span>}</p><p className="text-xs text-primary">From {t.group_name}</p><p className="mt-1 truncate text-sm text-muted-foreground">{t.last_message ?? "Start a conversation"}</p></Link></Card>)}</div>}</AppShell>;
}

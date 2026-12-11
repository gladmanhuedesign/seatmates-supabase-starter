import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { AppShell, Card, Empty } from "@/components/app-shell";
import { markFriendNotificationsRead } from "@/lib/friends.functions";
import { friendNotificationsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/friend_/notifications")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Notifications — Rowbird" },
      { name: "description", content: "Updates about games your friends offer you." },
      { property: "og:title", content: "Notifications — Rowbird" },
      { property: "og:description", content: "Updates about games your friends offer you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(friendNotificationsQuery()),
  errorComponent: ({ error }: ErrorComponentProps) => <AppShell title="Notifications"><Empty>{error instanceof Error ? error.message : "Something went wrong"}</Empty></AppShell>,
  notFoundComponent: () => <AppShell title="Notifications"><Empty>Not found.</Empty></AppShell>,
  component: FriendNotificationsPage,
});

function FriendNotificationsPage() {
  const { data } = useSuspenseQuery(friendNotificationsQuery());
  const qc = useQueryClient();
  const markRead = useServerFn(markFriendNotificationsRead);
  const unread = data.filter((n) => !n.read_at).map((n) => n.id);
  const m = useMutation({
    mutationFn: (ids: string[]) => markRead({ data: { ids } }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["friend-home"] }); void qc.invalidateQueries({ queryKey: ["notifications"] }); },
  });
  // Opening the page marks what's shown as read; the unread dots stay until the next visit.
  useEffect(() => {
    if (unread.length) m.mutate(unread);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <AppShell title="Notifications">
      {data.length === 0 ? (
        <Empty>No notifications yet.</Empty>
      ) : (
        <ul className="grid gap-2">
          {data.map((n) => (
            <li key={n.id}>
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  {!n.read_at && <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />}
                  <div className="min-w-0">
                    {n.link ? <a href={n.link} className="font-semibold hover:underline">{n.title}</a> : <p className="font-semibold">{n.title}</p>}
                    {n.body ? <p className="text-sm text-muted-foreground">{n.body}</p> : null}
                    <p className="mt-1 text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm"><Link to="/friend" className="text-primary underline">Back to your offers</Link></p>
    </AppShell>
  );
}

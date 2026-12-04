import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Bell, CalendarClock, Ticket, UsersRound } from "lucide-react";
import { AppShell, Card, Empty } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { markNotificationsRead } from "@/lib/notifications.functions";
import { notificationsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/notifications")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Notifications — Rowbird" },
      { name: "description", content: "Offers, handoffs, trades and group updates." },
      { property: "og:title", content: "Notifications — Rowbird" },
      { property: "og:description", content: "Offers, handoffs, trades and group updates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationsQuery()),
  component: NotificationsPage,
});

const ICONS = { offer: Ticket, handoff: CalendarClock, trade: ArrowLeftRight, group: UsersRound } as Record<string, typeof Bell>;

function NotificationsPage() {
  const { data } = useSuspenseQuery(notificationsQuery());
  const markRead = useServerFn(markNotificationsRead);
  const qc = useQueryClient();
  const router = useRouter();

  async function read(ids?: string[]) {
    await markRead({ data: ids ? { ids } : {} });
    await qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <AppShell
      title="Notifications"
      action={data.unread > 0 ? <Button size="sm" variant="outline" onClick={() => read()}>Mark all read</Button> : undefined}
    >
      <div className="max-w-3xl">
        {data.items.length === 0 ? (
          <Empty>No notifications yet. Offers, handoffs, trades and group news will show up here.</Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {data.items.map((n) => {
              const Icon = ICONS[n.kind] ?? Bell;
              const body = (
                <Card className={`flex items-start gap-3 p-3 ${n.readAt ? "opacity-70" : "border-primary/50"}`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Icon className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{n.title}</p>
                    {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
                    <p className="mt-0.5 text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                  </div>
                  {!n.readAt && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                </Card>
              );
              return (
                <button
                  key={n.id}
                  type="button"
                  className="block w-full cursor-pointer text-left"
                  onClick={() => {
                    if (!n.readAt) void read([n.id]);
                    if (n.link) router.history.push(n.link);
                  }}
                >
                  {body}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

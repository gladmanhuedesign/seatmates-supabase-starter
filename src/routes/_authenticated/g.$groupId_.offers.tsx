import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { GroupHero } from "@/components/group-hero";
import { GroupTabs } from "@/components/group-nav";
import { groupQuery, homeQuery } from "@/lib/queries";
import { formatMoneySafe } from "@/lib/format";

/** Friends' Offers tab: this group's games offered to you, with the exact seats. */
export const Route = createFileRoute("/_authenticated/g/$groupId_/offers")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Offers — Rowbird" },
      { name: "description", content: "Games offered to you in this group." },
      { property: "og:title", content: "Offers — Rowbird" },
      { property: "og:description", content: "Games offered to you in this group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(groupQuery(params.groupId)),
    context.queryClient.ensureQueryData(homeQuery()),
  ]),
  component: OffersPage,
});

function OffersPage() {
  const { groupId } = Route.useParams();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data: home } = useSuspenseQuery(homeQuery());
  const offers = home.offersToMe.filter((o) => o.groupId === groupId);
  return (
    <AppShell heroSize="short" hero={<GroupHero group={group.group} isAdmin={group.isAdmin} compact />}>
      <GroupTabs groupId={groupId} isMember={group.isMember} isAdmin={group.isAdmin} title="Offers" />
      {offers.length === 0 ? (
        <Empty>Nothing offered to you right now. You'll get a notification when someone offers you a game.</Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {offers.map((o) => (
            <Link key={o.id} to="/offer/$offerId" params={{ offerId: o.id }}>
              <Card className="flex items-center gap-3 p-3">
                <DateStub iso={o.startsAt} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">vs {o.opponent}</p>
                  <p className="text-sm text-muted-foreground">{o.seats} seat{o.seats > 1 ? "s" : ""} · {o.priceCents > 0 ? formatMoneySafe(o.priceCents) : "Free"} · from {o.holder}</p>
                  {o.seatLine && <p className="truncate text-xs font-semibold text-foreground/80">{o.seatLine}</p>}
                </div>
                {o.claimed ? <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">You asked</span> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}

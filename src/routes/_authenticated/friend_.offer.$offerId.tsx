import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MessagesSquare } from "lucide-react";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { FriendAnswerButtons, OfferedBy, friendPrice, friendSeatLine, friendStatusText } from "@/components/friend-offer-card";
import { friendOfferQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/friend_/offer/$offerId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Offer — Rowbird" },
      { name: "description", content: "A game a friend offered you." },
      { property: "og:title", content: "Offer — Rowbird" },
      { property: "og:description", content: "A game a friend offered you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const offer = await context.queryClient.ensureQueryData(friendOfferQuery(params.offerId));
    if (!offer) throw notFound();
  },
  errorComponent: ({ error }: ErrorComponentProps) => <AppShell title="Offer"><Empty>{error instanceof Error ? error.message : "Something went wrong"}</Empty></AppShell>,
  notFoundComponent: () => (
    <AppShell title="Offer">
      <Empty>We couldn't find this offer. <Link to="/friend" className="text-primary underline">Back to your offers</Link></Empty>
    </AppShell>
  ),
  component: FriendOfferPage,
});

function FriendOfferPage() {
  const { offerId } = Route.useParams();
  const { data: item } = useSuspenseQuery(friendOfferQuery(offerId));
  if (!item) return null;
  const when = new Date(item.game.starts_at).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <AppShell title="Offer" back={<Link to="/friend" className="text-sm text-muted-foreground hover:text-foreground">← Offers</Link>}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">From {item.group_name}</p>
          <div className="mt-2 flex gap-3">
            <DateStub iso={item.game.starts_at} />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-extrabold">{item.game.team} vs {item.game.opponent}</h2>
              <p className="text-sm text-muted-foreground">{when}{item.game.venue ? ` · ${item.game.venue}` : ""}</p>
            </div>
          </div>
          <dl className="mt-4 grid gap-2 text-sm">
            <div><dt className="text-muted-foreground">Seats</dt><dd className="font-mono">{friendSeatLine(item)}</dd></div>
            <div><dt className="text-muted-foreground">Price</dt><dd>{friendPrice(item.price_cents)}</dd></div>
            <div><dt className="text-muted-foreground">Status</dt><dd>{friendStatusText(item.status)}</dd></div>
            {item.note ? <div><dt className="text-muted-foreground">Note</dt><dd className="italic">“{item.note}”</dd></div> : null}
          </dl>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <OfferedBy item={item} />
            <FriendAnswerButtons item={item} />
          </div>
        </Card>
        <Card className="flex flex-col items-center justify-center gap-2 p-6 text-center">
          <MessagesSquare className="size-6 text-muted-foreground" aria-hidden />
          <p className="font-semibold">Chat coming soon</p>
          <p className="text-sm text-muted-foreground">You'll be able to message {item.offered_by.full_name} about this game here.</p>
        </Card>
      </div>
    </AppShell>
  );
}

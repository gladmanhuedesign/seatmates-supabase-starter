import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AppShell, Empty, Section } from "@/components/app-shell";
import { FriendOfferCard } from "@/components/friend-offer-card";
import { friendHomeQuery } from "@/lib/queries";

// Circle Friends' home: offers sent to their linked contacts. Never shows group data.
export const Route = createFileRoute("/_authenticated/friend")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Your offers — Rowbird" },
      { name: "description", content: "Games your friends offer you." },
      { property: "og:title", content: "Your offers — Rowbird" },
      { property: "og:description", content: "Games your friends offer you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(friendHomeQuery()),
  errorComponent: ({ error }: ErrorComponentProps) => <AppShell title="Your offers"><Empty>{error instanceof Error ? error.message : "Something went wrong"}</Empty></AppShell>,
  notFoundComponent: () => <AppShell title="Your offers"><Empty>Not found.</Empty></AppShell>,
  component: FriendPage,
});

function FriendPage() {
  const { data } = useSuspenseQuery(friendHomeQuery());
  return (
    <AppShell title="Your offers">
      <Section title="Offers for you">
        {data.offers_for_you.length ? (
          <div className="grid gap-3 sm:grid-cols-2">{data.offers_for_you.map((o) => <FriendOfferCard key={o.offer_id} item={o} />)}</div>
        ) : (
          <Empty>No offers right now. When someone in your circle offers you a game, it'll show up here.</Empty>
        )}
      </Section>
      <Section title="Your games">
        {data.your_games.length ? (
          <div className="grid gap-3 sm:grid-cols-2">{data.your_games.map((o) => <FriendOfferCard key={o.offer_id} item={o} />)}</div>
        ) : (
          <Empty>No games yet.</Empty>
        )}
      </Section>
      {data.past.length > 0 && (
        <Section title="Past">
          <div className="grid gap-3 sm:grid-cols-2">{data.past.map((o) => <FriendOfferCard key={o.offer_id} item={o} />)}</div>
        </Section>
      )}
    </AppShell>
  );
}

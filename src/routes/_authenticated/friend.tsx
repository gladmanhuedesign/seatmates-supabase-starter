import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, Plus } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { JoinCodeDialog } from "@/components/group-switcher";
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
    <AppShell title="Your offers" aside={<StartGroupCard />}>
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

function StartGroupCard() {
  const [joinOpen, setJoinOpen] = useState(false);
  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-extrabold">Have season tickets too?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Start a group to split your own seats, or join one you were invited to.</p>
      <div className="mt-4 grid gap-2">
        <Link to="/groups/new" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Plus className="size-4" aria-hidden />Start a group</Link>
        <button type="button" onClick={() => setJoinOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-primary"><KeyRound className="size-4" aria-hidden />Join a group</button>
      </div>
      <JoinCodeDialog open={joinOpen} onOpenChange={setJoinOpen} />
    </Card>
  );
}

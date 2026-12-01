import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { TradeComposer } from "@/components/trade-composer";
import { Button } from "@/components/ui/button";
import { groupQuery, tradesQuery } from "@/lib/queries";

type Search = { to?: string; game?: string };

export const Route = createFileRoute("/_authenticated/g/$groupId_/trades_/new")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["to"] === "string" ? { to: s["to"] } : {}),
    ...(typeof s["game"] === "string" ? { game: s["game"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "New trade — Rowbird" },
      { name: "description", content: "Pick games on either side, add cash if you like, and send a trade." },
      { property: "og:title", content: "New trade — Rowbird" },
      { property: "og:description", content: "Pick games on either side, add cash if you like, and send a trade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(groupQuery(params.groupId)),
      context.queryClient.ensureQueryData(tradesQuery(params.groupId)),
    ]),
  component: NewTradePage,
});

function NewTradePage() {
  const { groupId } = Route.useParams();
  const search = Route.useSearch();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(tradesQuery(groupId));

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">{group.group.name}</p>
            <h1 className="truncate font-display text-2xl font-extrabold">{search.to ? "Propose a swap" : "New trade"}</h1>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/g/$groupId/trades" params={{ groupId }}><X /> Close</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
          Pick any games on either side, add cash if you like, and send it to one member. Seats only change hands once you both confirm.
        </p>
        <TradeComposer
          data={data}
          groupId={groupId}
          initialRecipientId={search.to}
          initialGameId={search.game}
          layout="page"
          onDone={() => {}}
        />
      </main>
    </div>
  );
}

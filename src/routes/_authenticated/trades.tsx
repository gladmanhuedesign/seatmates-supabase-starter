import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronRight } from "lucide-react";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { groupsQuery, tradesQuery } from "@/lib/queries";
import { formatMoneySafe, gameDate } from "@/lib/format";
import type { TradeView } from "@/lib/trades.functions";

/** Trades from every group in one place; proposing a trade still happens inside one group. */
export const Route = createFileRoute("/_authenticated/trades")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "All trades — Rowbird" },
      { name: "description", content: "Trades across all your groups." },
      { property: "og:title", content: "All trades — Rowbird" },
      { property: "og:description", content: "Trades across all your groups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const groups = await context.queryClient.ensureQueryData(groupsQuery());
    const members = groups.filter((g) => g.roles.some((r) => r !== "friend"));
    if (members.length === 1 && members[0]) throw redirect({ to: "/g/$groupId/trades", params: { groupId: members[0].id } });
  },
  component: AllTradesPage,
});

const STATUS: Record<TradeView["status"], string> = {
  pending: "Waiting", accepted: "Exchange pending", completed: "Completed", declined: "Declined", cancelled: "Cancelled", countered: "Countered",
};

function AllTradesPage() {
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const memberGroups = groups.filter((g) => g.roles.some((r) => r !== "friend"));
  const results = useQueries({ queries: memberGroups.map((g) => tradesQuery(g.id)) });
  const loading = results.some((r) => r.isPending);
  const trades = results
    .flatMap((r, i) => (r.data ? r.data.trades.map((t) => ({ t, me: r.data.me, groupName: memberGroups[i]?.name ?? "" })) : []))
    .sort((a, b) => b.t.createdAt.localeCompare(a.t.createdAt));
  const pending = trades.filter((x) => x.t.status === "pending");
  const exchanging = trades.filter((x) => x.t.status === "accepted");
  const past = trades.filter((x) => x.t.status !== "pending" && x.t.status !== "accepted");

  return (
    <AppShell title="All trades">
      <p className="mb-5 text-sm text-muted-foreground">To propose a trade or see a group's trade board, pick that group in the switcher at the top.</p>
      {loading && trades.length === 0 ? <Empty>Loading trades…</Empty> : (
        <>
          <Section title="Waiting for an answer">{pending.length ? <List items={pending} /> : <Empty>No pending trade proposals.</Empty>}</Section>
          {exchanging.length > 0 && <Section title="Exchanges to complete"><List items={exchanging} /></Section>}
          {past.length > 0 && <Section title="Trade history"><List items={past} /></Section>}
        </>
      )}
    </AppShell>
  );
}

function List({ items }: { items: { t: TradeView; me: string; groupName: string }[] }) {
  return (
    <div className="flex flex-col gap-2.5">
      {items.map(({ t, me, groupName }) => {
        const mine = t.items.filter((i) => i.holderId === t.proposerId).length;
        const theirs = t.items.filter((i) => i.holderId === t.recipientId).length;
        const other = t.proposerId === me ? t.recipientName : t.proposerName;
        return (
          <Link key={t.id} to="/g/$groupId/trades/$tradeId" params={{ groupId: t.groupId, tradeId: t.id }}>
            <Card className="flex items-center gap-3 p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary"><ArrowLeftRight className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t.proposerId === me ? `To ${other}` : `From ${other}`}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {groupName} · {mine} for {theirs}{t.cashCents > 0 ? ` · ${formatMoneySafe(t.cashCents)}` : ""} · {gameDate(t.createdAt)}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${t.status === "accepted" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{STATUS[t.status]}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

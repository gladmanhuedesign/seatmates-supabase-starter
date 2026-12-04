import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, Check, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { TradeComposer } from "@/components/trade-composer";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { groupQuery, tradeQuery, tradesQuery } from "@/lib/queries";
import { confirmTrade, respondToTrade, type TradeView } from "@/lib/trades.functions";
import { errMsg, formatMoneySafe, gameDate, gameTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/trades_/$tradeId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Trade proposal — Rowbird" },
      {
        name: "description",
        content: "Review, accept, decline, or counter a season-ticket trade.",
      },
      { property: "og:title", content: "Trade proposal — Rowbird" },
      {
        property: "og:description",
        content: "Review, accept, decline, or counter a season-ticket trade.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(groupQuery(params.groupId)),
      context.queryClient.ensureQueryData(tradeQuery(params.tradeId)),
      context.queryClient.ensureQueryData(tradesQuery(params.groupId)),
    ]),
  component: TradeDetailPage,
});

function TradeDetailPage() {
  const { groupId, tradeId } = Route.useParams();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(tradeQuery(tradeId));
  const { data: board } = useSuspenseQuery(tradesQuery(groupId));
  const respond = useServerFn(respondToTrade);
  const confirmExchange = useServerFn(confirmTrade);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [counterOpen, setCounterOpen] = useState(false);
  const trade = data.trade;
  const back = (
    <Link
      to="/g/$groupId/trades"
      params={{ groupId }}
      aria-label="Back to trades"
      className="-ml-1 p-1"
    >
      <ArrowLeft className="size-5" />
    </Link>
  );

  if (!trade)
    return (
      <AppShell title="Trade" back={back}>
        <Empty>This trade isn't available.</Empty>
      </AppShell>
    );

  async function act(action: "accept" | "decline" | "cancel") {
    if (
      action === "accept" &&
      !window.confirm("Accept this trade? Seats will be reserved until both people confirm ticket receipt and any cash payment.")
    )
      return;
    setBusy(true);
    try {
      await respond({ data: { tradeId, action } });
      await qc.invalidateQueries();
      toast.success(
        action === "accept"
          ? "Trade accepted — seats reserved"
          : action === "decline"
            ? "Trade declined"
            : "Trade cancelled",
      );
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const pending = trade.status === "pending";
  const cashPayer = trade.cashFrom === trade.proposerId ? trade.proposerName : trade.recipientName;
  const mineReceived = data.isProposer ? trade.proposerReceivedAt : trade.recipientReceivedAt;
  const myId = data.isProposer ? trade.proposerId : trade.recipientId;
  const isParticipant = data.isProposer || data.isRecipient;
  async function confirmStep(action: "tickets_received" | "cash_sent" | "cash_received" | "cancel") {
    if (!confirm(action === "cancel" ? "Cancel this accepted trade and release its seats?" : action === "tickets_received" ? "Confirm you have received all tickets owed to you in this trade?" : action === "cash_sent" ? "Confirm you sent the agreed cash payment outside Rowbird?" : "Confirm you received the agreed cash payment?")) return;
    setBusy(true);
    try { const result = await confirmExchange({ data: { tradeId, action } }); await qc.invalidateQueries(); toast.success(result.status === "completed" ? "Trade complete — ownership updated" : result.status === "cancelled" ? "Trade cancelled" : "Confirmation saved"); }
    catch (error) { toast.error(errMsg(error)); } finally { setBusy(false); }
  }

  return (
    <AppShell title="Trade proposal" back={back}>
      <Card className="mb-5 overflow-hidden">
        <div className="flex items-center gap-3 border-b p-4">
          <span className="flex size-11 items-center justify-center rounded-lg bg-secondary">
            <ArrowLeftRight className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-xl font-bold">
              {trade.proposerName} ↔ {trade.recipientName}
            </h2>
            <p className="text-sm capitalize text-muted-foreground">
              {trade.status} · {gameDate(trade.createdAt)}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x">
          <TradeSide name={trade.proposerName} trade={trade} holderId={trade.proposerId} />
          <TradeSide name={trade.recipientName} trade={trade} holderId={trade.recipientId} />
        </div>
        {trade.cashCents > 0 && (
          <div className="border-t bg-secondary/60 p-4 text-center">
            <p className="font-display text-xl font-bold">{formatMoneySafe(trade.cashCents)}</p>
            <p className="text-sm text-muted-foreground">
              {cashPayer} pays the other person outside Rowbird.
            </p>
          </div>
        )}
        {trade.note && <p className="border-t p-4 text-sm italic">“{trade.note}”</p>}
      </Card>

      {trade.status === "accepted" && (
        <section className="mb-5 space-y-3">
          <h2 className="text-lg font-semibold">Complete the exchange</h2>
          <p className="text-sm text-muted-foreground">Seats are reserved. Ownership moves after both members confirm ticket receipt and any cash payment.</p>
          <div className="space-y-2 text-sm">
            <p>{trade.proposerName}: {trade.proposerReceivedAt ? "Ticket receipt confirmed" : "Waiting for ticket confirmation"}</p>
            <p>{trade.recipientName}: {trade.recipientReceivedAt ? "Ticket receipt confirmed" : "Waiting for ticket confirmation"}</p>
            {trade.cashCents > 0 && <p>Cash: {trade.cashReceivedAt ? "Received and confirmed" : trade.cashSentAt ? "Sent — waiting for receipt confirmation" : "Waiting for payment"}</p>}
          </div>
          {isParticipant && !mineReceived && <Button className="w-full" disabled={busy} onClick={() => confirmStep("tickets_received")}><Check /> {trade.items.some((item) => item.holderId !== myId) ? "I received my tickets" : "Confirm no tickets are owed to me"}</Button>}
          {isParticipant && trade.cashCents > 0 && myId === trade.cashFrom && !trade.cashSentAt && <Button variant="outline" className="w-full" disabled={busy} onClick={() => confirmStep("cash_sent")}>I sent {formatMoneySafe(trade.cashCents)}</Button>}
          {isParticipant && trade.cashCents > 0 && myId !== trade.cashFrom && !trade.cashReceivedAt && <Button variant="outline" className="w-full" disabled={busy || !trade.cashSentAt} onClick={() => confirmStep("cash_received")}>I received {formatMoneySafe(trade.cashCents)}</Button>}
          {isParticipant && !trade.proposerReceivedAt && !trade.recipientReceivedAt && !trade.cashSentAt && !trade.cashReceivedAt && <Button variant="ghost" className="text-destructive" disabled={busy} onClick={() => confirmStep("cancel")}>Cancel accepted trade</Button>}
        </section>
      )}
      {(trade.status === "accepted" || trade.status === "completed") && (
        <Button asChild variant="outline" className="mb-5 w-full">
          <Link to="/g/$groupId/chat" params={{ groupId }}>
            <MessageCircle /> See the update in group chat
          </Link>
        </Button>
      )}
      {trade.status === "completed" && <p className="mb-5 text-sm font-semibold text-primary">Exchange complete · seat ownership updated</p>}

      {pending && data.isRecipient && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <Button className="h-12" disabled={busy} onClick={() => act("accept")}>
            <Check /> Accept
          </Button>
          <Button variant="outline" className="h-12" disabled={busy} onClick={() => act("decline")}>
            <X /> Decline
          </Button>
          <Button
            variant="secondary"
            className="col-span-2"
            disabled={busy}
            onClick={() => setCounterOpen(true)}
          >
            <ArrowLeftRight /> Counter this trade
          </Button>
        </div>
      )}
      {pending && data.isProposer && (
        <Button
          variant="outline"
          className="w-full text-destructive"
          disabled={busy}
          onClick={() => act("cancel")}
        >
          Cancel proposal
        </Button>
      )}
      {pending && !data.isRecipient && !data.isProposer && (
        <p className="text-center text-sm text-muted-foreground">
          Waiting for {trade.recipientName} to answer.
        </p>
      )}
      {!pending && trade.counterOf && (
        <Button asChild variant="outline" className="w-full">
          <Link to="/g/$groupId/trades/$tradeId" params={{ groupId, tradeId: trade.counterOf }}>
            View earlier proposal
          </Link>
        </Button>
      )}

      <Sheet open={counterOpen} onOpenChange={setCounterOpen}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-2xl">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">Counteroffer</SheetTitle>
            <SheetDescription>
              You are now proposing to {trade.proposerName}. Your counter replaces the earlier
              proposal.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-8">
            <TradeComposer
              data={board}
              groupId={groupId}
              original={trade}
              onDone={() => setCounterOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}

function TradeSide({
  name,
  trade,
  holderId,
}: {
  name: string;
  trade: TradeView;
  holderId: string;
}) {
  const items = trade.items.filter((i) => i.holderId === holderId);
  return (
    <div className="min-w-0 p-3">
      <p className="mb-3 truncate text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {name} gives
      </p>
      {items.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">No games</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              <DateStub iso={item.game.startsAt} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">vs {item.game.opponent}</p>
                <p className="text-xs text-muted-foreground">{gameTime(item.game.startsAt)}</p>
                <p className="mt-0.5 font-mono text-[10px]">Seats {item.seats.join(", ")}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

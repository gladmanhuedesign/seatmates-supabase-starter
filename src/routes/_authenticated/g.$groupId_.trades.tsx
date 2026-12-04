import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { GroupTabs } from "@/components/group-nav";
import { GroupHero } from "@/components/group-hero";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  closeTradePost,
  createTradePost,
  type getTrades,
  type TradeView,
} from "@/lib/trades.functions";
import { groupQuery, tradesQuery } from "@/lib/queries";
import { gameMonth, lookingForLabel } from "@/lib/game-status";
import { TradePostFields, draftFrom, lookingForFrom, type PostDraft } from "@/components/trade-post-fields";
import { errMsg, formatMoneySafe, gameDate } from "@/lib/format";

type Search = { new?: boolean; to?: string; game?: string };

export const Route = createFileRoute("/_authenticated/g/$groupId_/trades")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s["new"] === true || s["new"] === "1" ? { new: true } : {}),
    ...(typeof s["to"] === "string" ? { to: s["to"] } : {}),
    ...(typeof s["game"] === "string" ? { game: s["game"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Trades — Rowbird" },
      { name: "description", content: "Propose swaps and see your group's open trade board." },
      { property: "og:title", content: "Trades — Rowbird" },
      {
        property: "og:description",
        content: "Propose swaps and see your group's open trade board.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: ({ search, params }) => {
    // Older links opened the composer as a sheet with ?new=1; send them to the full page.
    if (search.new) {
      throw redirect({
        to: "/g/$groupId/trades/new",
        params: { groupId: params.groupId },
        search: { ...(search.to ? { to: search.to } : {}), ...(search.game ? { game: search.game } : {}) },
      });
    }
  },
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(groupQuery(params.groupId)),
      context.queryClient.ensureQueryData(tradesQuery(params.groupId)),
    ]),
  component: TradesPage,
});

const STATUS: Record<TradeView["status"], string> = {
  pending: "Waiting",
  accepted: "Exchange pending",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
  countered: "Countered",
};

function TradesPage() {
  const { groupId } = Route.useParams();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(tradesQuery(groupId));
  const qc = useQueryClient();
  const closePost = useServerFn(closeTradePost);
  const pending = data.trades.filter((t) => t.status === "pending");
  const incoming = pending.filter((t) => t.recipientId === data.me);
  const sent = pending.filter((t) => t.proposerId === data.me);
  const past = data.trades.filter((t) => t.status !== "pending");
  const exchanging = past.filter((t) => t.status === "accepted");

  return (
    <AppShell heroSize="short" hero={<GroupHero group={group.group} isAdmin={group.isAdmin} compact />}>
      <GroupTabs groupId={groupId} isMember={group.isMember} isAdmin={group.isAdmin} title="Trades" />
      <Button asChild className="mb-6 h-11 w-full">
        <Link to="/g/$groupId/trades/new" params={{ groupId }}>
          <Plus /> Propose a trade
        </Link>
      </Button>

      <Section title="Needs your answer">
        {incoming.length === 0 ? (
          <Empty>No trade offers waiting on you.</Empty>
        ) : (
          <TradeList trades={incoming} me={data.me} tone="incoming" />
        )}
      </Section>

      <Section title="Sent by you">
        {sent.length === 0 ? (
          <Empty>You haven't sent any trade offers.</Empty>
        ) : (
          <TradeList trades={sent} me={data.me} tone="sent" />
        )}
      </Section>

      <Section title="Trade board" action={<NewBoardPost data={data} groupId={groupId} />}>
        {data.posts.length === 0 ? (
          <Empty>No games on the board yet. Post one you'd swap and say what you want.</Empty>
        ) : (
          <div className="space-y-2">
            {data.posts.map((post) => (
              <Card key={post.id} className="p-3">
                <div className="flex items-start gap-3">
                  {post.game && <DateStub iso={post.game.startsAt} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-primary">
                      {post.userId === data.me ? "You're open to trades" : `${post.name} is open to trades`}
                    </p>
                    <p className="truncate font-semibold">
                      {post.game ? `vs ${post.game.opponent}` : "Game unavailable"}
                    </p>
                    {post.lookingFor && <p className="mt-1 text-sm font-semibold">Looking for {lookingForLabel(post.lookingFor)}</p>}
                    {post.note && <p className="mt-1 text-sm text-muted-foreground">“{post.note}”</p>}
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  {post.userId === data.me ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await closePost({ data: { postId: post.id } });
                          await qc.invalidateQueries({ queryKey: ["trades", groupId] });
                        } catch (e) {
                          toast.error(errMsg(e));
                        }
                      }}
                    >
                      <X /> Remove
                    </Button>
                  ) : (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/g/$groupId/trades/new" params={{ groupId }} search={{ to: post.userId, game: post.gameId, post: post.id }}>
                        <ArrowLeftRight /> Propose a trade
                      </Link>
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </Section>

      {past.length > 0 && (
        <Section title="Trade history">
          <TradeList trades={past.filter((t) => t.status !== "accepted")} me={data.me} />
        </Section>
      )}
      {exchanging.length > 0 && <Section title="Exchanges to complete"><TradeList trades={exchanging} me={data.me} /></Section>}

    </AppShell>
  );
}

function TradeList({
  trades,
  me,
  tone,
}: {
  trades: TradeView[];
  me: string;
  tone?: "incoming" | "sent";
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {trades.map((trade) => {
        const mine = trade.items.filter((i) => i.holderId === trade.proposerId).length;
        const theirs = trade.items.filter((i) => i.holderId === trade.recipientId).length;
        const other = trade.proposerId === me ? trade.recipientName : trade.proposerName;
        return (
          <Link
            key={trade.id}
            to="/g/$groupId/trades/$tradeId"
            params={{ groupId: trade.groupId, tradeId: trade.id }}
          >
            <Card
              className={`flex cursor-pointer items-center gap-3 p-3 transition-colors hover:bg-secondary/60 ${tone === "incoming" ? "border-l-4 border-l-accent" : tone === "sent" ? "border-l-4 border-l-muted-foreground/40" : ""}`}
            >
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tone === "incoming" ? "bg-accent text-accent-foreground" : "bg-secondary"}`}
              >
                {tone === "incoming" ? (
                  <ArrowDownLeft className="size-5" />
                ) : tone === "sent" ? (
                  <ArrowUpRight className="size-5" />
                ) : (
                  <ArrowLeftRight className="size-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {trade.proposerId === me ? `To ${other}` : `From ${other}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {mine} for {theirs}
                  {trade.cashCents > 0 ? ` · ${formatMoneySafe(trade.cashCents)}` : ""} ·{" "}
                  {gameDate(trade.createdAt)}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${trade.status === "accepted" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
              >
                {tone === "incoming" ? "Your move" : tone === "sent" ? "Awaiting reply" : STATUS[trade.status]}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

type TradeData = Awaited<ReturnType<typeof getTrades>>;

function NewBoardPost({ data, groupId }: { data: TradeData; groupId: string }) {
  const qc = useQueryClient();
  const post = useServerFn(createTradePost);
  const ownGames = data.games.flatMap((entry) => {
    const holder = entry.holders.find((h) => h.userId === data.me);
    if (!holder) return [];
    const locked = data.offers.some(
      (o) =>
        o.team_game_id === entry.game.id &&
        o.holder_id === data.me &&
        o.seats.some((s) => holder.seats.includes(s)),
    );
    return locked ? [] : [entry.game];
  });
  const [gameId, setGameId] = useState("");
  const [draft, setDraft] = useState<PostDraft>(draftFrom(null));
  const [open, setOpen] = useState(false);
  const future = data.games.filter((g) => new Date(g.game.startsAt).getTime() > Date.now());
  const opponents = [...new Set(future.map((g) => g.game.opponent))].sort();
  const months = [...new Set(future.map((g) => gameMonth(g.game.startsAt)))];
  async function submit() {
    const lookingFor = lookingForFrom(draft);
    if (!gameId) {
      toast.error("Choose one of your games");
      return;
    }
    if (typeof lookingFor === "string") {
      toast.error(lookingFor);
      return;
    }
    try {
      await post({ data: { groupId, gameId, note: draft.note, lookingFor } });
      setGameId("");
      setDraft(draftFrom(null));
      setOpen(false);
      await qc.invalidateQueries({ queryKey: ["trades", groupId] });
      toast.success("Added to the trade board");
    } catch (e) {
      toast.error(errMsg(e));
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" disabled={!ownGames.length}>
          <Plus /> Offer game for trade
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Post a game you'd swap</DialogTitle>
          <DialogDescription>Your group will see it and can send you trade offers. Friends and circle contacts won't.</DialogDescription>
        </DialogHeader>
      <div className="space-y-3">
        <div>
          <Label htmlFor="board-game">Game</Label>
          <Select value={gameId} onValueChange={setGameId}>
            <SelectTrigger id="board-game" className="mt-1">
              <SelectValue placeholder="Choose one of your games" />
            </SelectTrigger>
            <SelectContent>
              {ownGames.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {gameDate(g.startsAt)} · vs {g.opponent}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <TradePostFields value={draft} onChange={setDraft} opponents={opponents} months={months} />
        <Button className="w-full" onClick={submit}>
          Post to the board
        </Button>
      </div>
      </DialogContent>
    </Dialog>
  );
}

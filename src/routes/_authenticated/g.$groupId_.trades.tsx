import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeftRight, ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { GroupHero } from "@/components/group-hero";
import { TradeComposer } from "@/components/trade-composer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  closeTradePost,
  createTradePost,
  type getTrades,
  type TradeView,
} from "@/lib/trades.functions";
import { groupQuery, tradesQuery } from "@/lib/queries";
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
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(tradesQuery(groupId));
  const qc = useQueryClient();
  const closePost = useServerFn(closeTradePost);
  const pending = data.trades.filter((t) => t.status === "pending");
  const past = data.trades.filter((t) => t.status !== "pending");
  const exchanging = past.filter((t) => t.status === "accepted");
  const closeComposer = () => navigate({ search: {} });

  return (
    <AppShell back={<GroupBack />} heroSize="short" hero={<GroupHero group={group.group} isAdmin={group.isAdmin} compact />}>
      <GroupTabs groupId={groupId} isMember={group.isMember} isAdmin={group.isAdmin} />
      <Button className="mb-6 h-11 w-full" onClick={() => navigate({ search: { new: true } })}>
        <Plus /> Propose a trade
      </Button>

      <Section title="Open trade board">
        {data.posts.length === 0 ? (
          <Empty>No open trade requests. Post a game below with what you'd want in return.</Empty>
        ) : (
          <div className="space-y-2">
            {data.posts.map((post) => (
              <Card key={post.id} className="p-3">
                <div className="flex items-start gap-3">
                  {post.game && <DateStub iso={post.game.startsAt} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-primary">
                      {post.userId === data.me ? "Your request" : post.name}
                    </p>
                    <p className="truncate font-semibold">
                      {post.game ? `vs ${post.game.opponent}` : "Game unavailable"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">“{post.note}”</p>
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
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        navigate({ search: { new: true, to: post.userId, game: post.gameId } })
                      }
                    >
                      <ArrowLeftRight /> Propose a swap
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </Section>

      <Section title="Waiting for an answer">
        {pending.length === 0 ? (
          <Empty>No pending trade proposals.</Empty>
        ) : (
          <TradeList trades={pending} me={data.me} />
        )}
      </Section>

      {past.length > 0 && (
        <Section title="Trade history">
          <TradeList trades={past.filter((t) => t.status !== "accepted")} me={data.me} />
        </Section>
      )}
      {exchanging.length > 0 && <Section title="Exchanges to complete"><TradeList trades={exchanging} me={data.me} /></Section>}

      <NewBoardPost data={data} groupId={groupId} />

      <Sheet open={!!search.new} onOpenChange={(open) => !open && closeComposer()}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-2xl">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">
              {search.to ? "Propose a swap" : "New trade"}
            </SheetTitle>
            <SheetDescription>
              Pick any games on either side, add cash if you like, and send it to one member.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-8">
            <TradeComposer
              data={data}
              groupId={groupId}
              initialRecipientId={search.to}
              initialRequestedGameId={search.game}
              onDone={closeComposer}
            />
          </div>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}

function TradeList({ trades, me }: { trades: TradeView[]; me: string }) {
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
            <Card className="flex items-center gap-3 p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
                <ArrowLeftRight className="size-5" />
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
                {STATUS[trade.status]}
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
  const [note, setNote] = useState("");
  async function submit() {
    if (!gameId || note.trim().length < 2) {
      toast.error("Choose a game and say what you want");
      return;
    }
    try {
      await post({ data: { groupId, gameId, note } });
      setGameId("");
      setNote("");
      await qc.invalidateQueries({ queryKey: ["trades", groupId] });
      toast.success("Added to the trade board");
    } catch (e) {
      toast.error(errMsg(e));
    }
  }
  return (
    <Card className="p-4">
      <h2 className="font-display text-lg font-bold">Post a game you'd swap</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        For example: “I'd swap this for any Saturday.”
      </p>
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
        <div>
          <Label htmlFor="board-note">What would you want?</Label>
          <Input
            id="board-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Any weekend, a rival game, cash…"
          />
        </div>
        <Button variant="outline" className="w-full" onClick={submit} disabled={!ownGames.length}>
          Post to the board
        </Button>
      </div>
    </Card>
  );
}

import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Ban, Check, Heart } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { counterTrade, createTrade, type getTrades, type TradeView } from "@/lib/trades.functions";
import { errMsg, formatMoneySafe, gameDate, gameTime } from "@/lib/format";
import { tradeTermsError, type Preference } from "@/lib/rules";
import { matchesLookingFor } from "@/lib/game-status";

type TradeData = Awaited<ReturnType<typeof getTrades>>;
type CashFrom = "proposer" | "recipient" | null;

export function TradeComposer({
  data,
  groupId,
  original,
  initialRecipientId,
  initialGameId,
  layout = "sheet",
  onDone,
  postId,
}: {
  /** Responding to an "open to trades" post: your games that fit what they want come first. */
  postId?: string | undefined;
  data: TradeData;
  groupId: string;
  original?: TradeView;
  initialRecipientId?: string | undefined;
  /** A game to start selected: goes on your side if you hold it, otherwise on the holder's side. */
  initialGameId?: string | undefined;
  layout?: "sheet" | "page";
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createTrade);
  const counter = useServerFn(counterTrade);
  const others = data.members.filter((m) => m.userId !== data.me);
  const fixedRecipient = original?.proposerId;
  const initial = useMemo(
    () => initialSelection(data, initialGameId, initialRecipientId),
    // Only the first render's values matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [recipientId, setRecipientId] = useState(
    fixedRecipient ?? initial.recipientId ?? others[0]?.userId ?? "",
  );
  const [mine, setMine] = useState<string[]>(() =>
    original
      ? original.items.filter((i) => i.holderId === original.recipientId).map((i) => i.gameId)
      : initial.mine,
  );
  const [theirs, setTheirs] = useState<string[]>(() =>
    original
      ? original.items.filter((i) => i.holderId === original.proposerId).map((i) => i.gameId)
      : initial.theirs,
  );
  const [cashFrom, setCashFrom] = useState<CashFrom>(() => {
    if (!original || original.cashCents === 0) return null;
    return original.cashFrom === original.recipientId ? "proposer" : "recipient";
  });
  const [cash, setCash] = useState(original?.cashCents ? String(original.cashCents / 100) : "");
  const [note, setNote] = useState(original?.note ?? "");
  const [busy, setBusy] = useState(false);
  const post = postId ? data.posts.find((p) => p.id === postId) : undefined;
  const matches = useMemo(() => {
    if (!post?.lookingFor || original) return undefined;
    return new Set(gamesFor(data, data.me).filter((g) => matchesLookingFor(g, post.lookingFor)).map((g) => g.id));
  }, [data, post, original]);
  const myGames = useMemo(() => {
    const all = gamesFor(data, data.me);
    return matches ? [...all.filter((g) => matches.has(g.id)), ...all.filter((g) => !matches.has(g.id))] : all;
  }, [data, matches]);
  const theirGames = useMemo(() => gamesFor(data, recipientId), [data, recipientId]);

  function chooseRecipient(id: string) {
    setRecipientId(id);
    setTheirs([]);
  }

  function toggle(side: "mine" | "theirs", gameId: string) {
    const setter = side === "mine" ? setMine : setTheirs;
    setter((current) =>
      current.includes(gameId) ? current.filter((id) => id !== gameId) : [...current, gameId],
    );
  }

  async function submit() {
    const cashCents = cashFrom ? Math.round(Number(cash) * 100) : 0;
    if (cashFrom && (!Number.isFinite(cashCents) || cashCents <= 0)) {
      toast.error("Enter the cash amount");
      return;
    }
    const payload = { myGameIds: mine, theirGameIds: theirs, cashCents, cashFrom, note };
    const invalid = tradeTermsError(payload);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    if (!recipientId) {
      toast.error("Choose another member");
      return;
    }
    setBusy(true);
    try {
      const result = original
        ? await counter({ data: { tradeId: original.id, ...payload } })
        : await create({ data: { groupId, recipientId, ...payload } });
      await qc.invalidateQueries();
      toast.success(original ? "Counteroffer sent" : "Trade proposed");
      onDone();
      await navigate({
        to: "/g/$groupId/trades/$tradeId",
        params: { groupId, tradeId: result.id },
      });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const page = layout === "page";
  const recipientName = others.find((m) => m.userId === recipientId)?.name ?? "They";
  const submitButton = (
    <Button className={page ? "h-12 w-full sm:w-auto sm:px-8" : "h-12 w-full"} disabled={busy || !recipientId} onClick={submit}>
      {original ? "Send counteroffer" : "Propose trade"}
    </Button>
  );

  return (
    <div className={page ? "space-y-6 pb-28" : "space-y-5"}>
      <div className={page ? "max-w-sm" : ""}>
        <Label htmlFor="trade-person">Trade with</Label>
        <Select value={recipientId} onValueChange={chooseRecipient} disabled={!!original}>
          <SelectTrigger id="trade-person" className="mt-1.5 h-11">
            <SelectValue placeholder="Choose a member" />
          </SelectTrigger>
          <SelectContent>
            {others.map((m) => (
              <SelectItem key={m.userId} value={m.userId}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className={page ? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-start" : "space-y-5"}>
      <GamePicker
        tall={page}
        title="You give"
        games={myGames}
        selected={mine}
        offers={data.offers}
        userId={data.me}
        prefLines={[
          { label: "You", prefs: data.memberPrefs[data.me] },
          { label: recipientName === "They" ? "They" : recipientName, prefs: data.memberPrefs[recipientId] },
        ]}
        matches={matches}
        onToggle={(id) => toggle("mine", id)}
      />
      <div className={page ? "flex justify-center lg:pt-10" : "flex justify-center"}>
        <span className="rounded-full bg-secondary p-2">
          <ArrowLeftRight className="size-4" />
        </span>
      </div>
      <GamePicker
        tall={page}
        title={`${recipientName} give${recipientName === "They" ? "" : "s"}`}
        games={theirGames}
        selected={theirs}
        offers={data.offers}
        userId={recipientId}
        prefLines={[
          { label: recipientName === "They" ? "They" : recipientName, prefs: data.memberPrefs[recipientId] },
          { label: "You", prefs: data.memberPrefs[data.me] },
        ]}
        onToggle={(id) => toggle("theirs", id)}
      />
      </div>

      <div className={page ? "grid gap-5 lg:grid-cols-2" : "space-y-5"}>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div>
          <Label htmlFor="cash-from">Cash</Label>
          <Select
            value={cashFrom ?? "none"}
            onValueChange={(v) => setCashFrom(v === "none" ? null : (v as CashFrom))}
          >
            <SelectTrigger id="cash-from" className="mt-1.5 h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No cash</SelectItem>
              <SelectItem value="proposer">You pay</SelectItem>
              <SelectItem value="recipient">They pay</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="cash-amount">Amount</Label>
          <Input
            id="cash-amount"
            className="mt-1.5 h-11"
            inputMode="decimal"
            placeholder="$0"
            value={cash}
            onChange={(e) => setCash(e.target.value)}
            disabled={!cashFrom}
          />
        </div>
      </div>
      {cashFrom && cashCentsPreview(cash) > 0 && (
        <p className="-mt-3 text-xs text-muted-foreground">
          {cashFrom === "proposer" ? "You pay" : "They pay"}{" "}
          {formatMoneySafe(cashCentsPreview(cash))} outside Rowbird after you both agree.
        </p>
      )}

      <div>
        <Label htmlFor="trade-note">Note (optional)</Label>
        <Textarea
          id="trade-note"
          className="mt-1.5"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder="Anything to explain about the swap?"
        />
      </div>
      </div>
      {page ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur">
          <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:px-6">
            <p className="min-w-0 truncate text-sm text-muted-foreground">
              You give <span className="font-bold text-foreground">{mine.length}</span> · {recipientName} give{recipientName === "They" ? "" : "s"}{" "}
              <span className="font-bold text-foreground">{theirs.length}</span>
              {cashFrom && cashCentsPreview(cash) > 0 ? ` · ${formatMoneySafe(cashCentsPreview(cash))} cash` : ""}
            </p>
            {submitButton}
          </div>
        </div>
      ) : (
        submitButton
      )}
    </div>
  );
}

export function initialSelection(data: TradeData, gameId: string | undefined, preferredRecipient: string | undefined) {
  const entry = gameId ? data.games.find((g) => g.game.id === gameId) : undefined;
  if (!entry) return { recipientId: preferredRecipient, mine: [] as string[], theirs: [] as string[] };
  if (entry.holders.some((h) => h.userId === data.me)) {
    return { recipientId: preferredRecipient, mine: [entry.game.id], theirs: [] as string[] };
  }
  const holder =
    entry.holders.find((h) => h.userId === preferredRecipient) ??
    entry.holders.find((h) => h.userId !== data.me);
  if (!holder) return { recipientId: preferredRecipient, mine: [] as string[], theirs: [] as string[] };
  return { recipientId: holder.userId, mine: [] as string[], theirs: [entry.game.id] };
}

function gamesFor(data: TradeData, userId: string) {
  if (!userId) return [];
  return data.games.flatMap((entry) => {
    const holder = entry.holders.find((h) => h.userId === userId);
    return holder ? [{ ...entry.game, seats: [...holder.seats].sort() }] : [];
  });
}

type ComposerGame = TradeData["games"][number]["game"] & { seats: string[] };

function GamePicker({
  tall = false,
  title,
  games,
  selected,
  offers,
  userId,
  prefLines = [],
  onToggle,
  matches,
}: {
  matches?: Set<string> | undefined;
  tall?: boolean;
  title: string;
  games: ComposerGame[];
  selected: string[];
  offers: { team_game_id: string; holder_id: string; seats: string[] }[];
  userId: string;
  prefLines?: { label: string; prefs?: Record<string, Preference> | undefined }[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-lg font-bold">{title}</h3>
        <span className="text-xs text-muted-foreground">{selected.length} selected</span>
      </div>
      {games.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
          No games to offer.
        </p>
      ) : (
        <div className={`${tall ? "max-h-[55vh]" : "max-h-56"} space-y-1.5 overflow-y-auto pr-1`}>
          {games.map((game, index) => {
            const heading = matches && matches.size > 0 && (index === 0 || (!matches.has(game.id) && matches.has(games[index - 1]?.id ?? "")))
              ? (matches.has(game.id) ? "Matches what they want" : "Your other games")
              : null;
            const active = selected.includes(game.id);
            const marks = prefLines.flatMap((line) => {
              const pref = line.prefs?.[game.id];
              return pref === "cant" || pref === "want" ? [{ label: line.label, pref }] : [];
            });
            const locked = offers.some(
              (o) =>
                o.team_game_id === game.id &&
                o.holder_id === userId &&
                o.seats.some((s) => game.seats.includes(s)),
            );
            return (
              <div key={game.id}>
              {heading && <p className={`px-1 pb-1 text-xs font-bold uppercase tracking-wide ${matches?.has(game.id) ? "text-primary" : "pt-2 text-muted-foreground"}`}>{heading}</p>}
              <button
                type="button"
                disabled={locked}
                aria-pressed={active}
                onClick={() => onToggle(game.id)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-left disabled:opacity-50 ${active ? "border-primary bg-primary/5" : "bg-card"}`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded border ${active ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
                >
                  {active && <Check className="size-3" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">vs {game.opponent}</span>
                  <span className="block text-xs text-muted-foreground">
                    {gameDate(game.startsAt)} · {gameTime(game.startsAt)}
                  </span>
                  {marks.length > 0 && (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {marks.map((m) => (
                        <span key={m.label} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${m.pref === "cant" ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"}`}>
                          {m.pref === "cant" ? <Ban className="size-3" /> : <Heart className="size-3 text-accent fill-accent" />}
                          {m.label === "You"
                            ? m.pref === "cant" ? "You can't go" : "You really want"
                            : m.pref === "cant" ? `${m.label} can't go` : `${m.label} really wants`}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right text-xs font-semibold">
                  {locked
                    ? "Offer active"
                    : `Seat${game.seats.length > 1 ? "s" : ""} ${game.seats.join(", ")}`}
                </span>
              </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function cashCentsPreview(value: string) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) : 0;
}

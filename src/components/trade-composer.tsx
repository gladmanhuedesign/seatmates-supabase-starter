import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Check } from "lucide-react";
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
import { tradeTermsError } from "@/lib/rules";

type TradeData = Awaited<ReturnType<typeof getTrades>>;
type CashFrom = "proposer" | "recipient" | null;

export function TradeComposer({
  data,
  groupId,
  original,
  initialRecipientId,
  initialRequestedGameId,
  onDone,
}: {
  data: TradeData;
  groupId: string;
  original?: TradeView;
  initialRecipientId?: string | undefined;
  initialRequestedGameId?: string | undefined;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createTrade);
  const counter = useServerFn(counterTrade);
  const others = data.members.filter((m) => m.userId !== data.me);
  const fixedRecipient = original?.proposerId;
  const [recipientId, setRecipientId] = useState(
    fixedRecipient ?? initialRecipientId ?? others[0]?.userId ?? "",
  );
  const [mine, setMine] = useState<string[]>(() =>
    original
      ? original.items.filter((i) => i.holderId === original.recipientId).map((i) => i.gameId)
      : [],
  );
  const [theirs, setTheirs] = useState<string[]>(() =>
    original
      ? original.items.filter((i) => i.holderId === original.proposerId).map((i) => i.gameId)
      : initialRequestedGameId
        ? [initialRequestedGameId]
        : [],
  );
  const [cashFrom, setCashFrom] = useState<CashFrom>(() => {
    if (!original || original.cashCents === 0) return null;
    return original.cashFrom === original.recipientId ? "proposer" : "recipient";
  });
  const [cash, setCash] = useState(original?.cashCents ? String(original.cashCents / 100) : "");
  const [note, setNote] = useState(original?.note ?? "");
  const [busy, setBusy] = useState(false);
  const myGames = useMemo(() => gamesFor(data, data.me), [data]);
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

  return (
    <div className="space-y-5">
      <div>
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

      <GamePicker
        title="You give"
        games={myGames}
        selected={mine}
        offers={data.offers}
        userId={data.me}
        onToggle={(id) => toggle("mine", id)}
      />
      <div className="flex justify-center">
        <span className="rounded-full bg-secondary p-2">
          <ArrowLeftRight className="size-4" />
        </span>
      </div>
      <GamePicker
        title={`${others.find((m) => m.userId === recipientId)?.name ?? "They"} give`}
        games={theirGames}
        selected={theirs}
        offers={data.offers}
        userId={recipientId}
        onToggle={(id) => toggle("theirs", id)}
      />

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
      <Button className="h-12 w-full" disabled={busy || !recipientId} onClick={submit}>
        {original ? "Send counteroffer" : "Propose trade"}
      </Button>
    </div>
  );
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
  title,
  games,
  selected,
  offers,
  userId,
  onToggle,
}: {
  title: string;
  games: ComposerGame[];
  selected: string[];
  offers: { team_game_id: string; holder_id: string; seats: string[] }[];
  userId: string;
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
        <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {games.map((game) => {
            const active = selected.includes(game.id);
            const locked = offers.some(
              (o) =>
                o.team_game_id === game.id &&
                o.holder_id === userId &&
                o.seats.some((s) => game.seats.includes(s)),
            );
            return (
              <button
                key={game.id}
                type="button"
                disabled={locked}
                aria-pressed={active}
                onClick={() => onToggle(game.id)}
                className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left disabled:opacity-50 ${active ? "border-primary bg-primary/5" : "bg-card"}`}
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
                </span>
                <span className="shrink-0 text-right text-xs font-semibold">
                  {locked
                    ? "Offer active"
                    : `Seat${game.seats.length > 1 ? "s" : ""} ${game.seats.join(", ")}`}
                </span>
              </button>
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

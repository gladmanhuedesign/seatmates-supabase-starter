import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Gift, Loader2, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { getGameAction, startGameAction } from "@/lib/game-actions.functions";
import { withdrawOffer } from "@/lib/offers.functions";
import { closeTradePost, respondToTrade } from "@/lib/trades.functions";
import { groupQuery } from "@/lib/queries";
import { gameMonth, lookingForLabel, switchPrompt, type GameActionKind } from "@/lib/game-status";
import { errMsg, gameDate } from "@/lib/format";
import { TradePostFields, draftFrom, lookingForFrom, type PostDraft } from "@/components/trade-post-fields";

const OPTIONS: { kind: GameActionKind; title: string; desc: string; icon: typeof Gift }[] = [
  { kind: "offer", title: "Someone can have it", desc: "Give it away or sell it to your group or circle.", icon: Gift },
  { kind: "post", title: "Open to trades", desc: "Let your group know you'd swap it. They'll send you trade offers.", icon: Repeat },
  { kind: "swap", title: "Swap for a specific game", desc: "Pick a game another member holds and propose a swap.", icon: ArrowLeftRight },
];

/** Label for the button that opens this sheet. */
export function offerOrTradeLabel(state: GameActionKind | null | undefined) {
  return state ? "Manage" : "Offer or trade";
}

/** One button, three choices: offer it, open it to trades, or swap for a specific game. */
export function OfferOrTradeSheet({
  groupId, game, open, onOpenChange, startWith,
}: {
  groupId: string;
  game: { id: string; startsAt: string; opponent: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Jump straight to this choice (asking to switch if needed), e.g. from the "no trade yet" reminder. */
  startWith?: GameActionKind | undefined;
}) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchState = useServerFn(getGameAction);
  const start = useServerFn(startGameAction);
  const withdraw = useServerFn(withdrawOffer);
  const closePost = useServerFn(closeTradePost);
  const respond = useServerFn(respondToTrade);
  const stateQ = useQuery({ queryKey: ["game-action", groupId, game.id], queryFn: () => fetchState({ data: { groupId, gameId: game.id } }), enabled: open });
  const groupQ = useQuery({ ...groupQuery(groupId), enabled: open });
  const [view, setView] = useState<"choose" | "post">("choose");
  const [replacing, setReplacing] = useState(false);
  const [askSwitch, setAskSwitch] = useState<GameActionKind | null>(null);
  const [draft, setDraft] = useState<PostDraft>(draftFrom(null));
  const [busy, setBusy] = useState(false);
  const autoStarted = useRef(false);
  const current = stateQ.data?.kind ?? null;

  const future = (groupQ.data?.games ?? []).filter((g) => new Date(g.starts_at).getTime() > Date.now());
  const opponents = [...new Set(future.map((g) => g.opponent_name))].sort();
  const months = [...new Set(future.map((g) => gameMonth(g.starts_at)))];

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["game-action", groupId, game.id] }),
      qc.invalidateQueries({ queryKey: ["group", groupId] }),
      qc.invalidateQueries({ queryKey: ["home"] }),
      qc.invalidateQueries({ queryKey: ["trades", groupId] }),
    ]);
  }

  async function proceed(kind: GameActionKind, replace: boolean) {
    if (kind === "post") {
      setReplacing(replace);
      setDraft(draftFrom(stateQ.data?.post?.lookingFor, stateQ.data?.post?.note ?? ""));
      setView("post");
      return;
    }
    setBusy(true);
    try {
      if (replace) {
        await start({ data: { groupId, gameId: game.id, kind, replace: true } });
        await refresh();
      }
      onOpenChange(false);
      if (kind === "offer") await navigate({ to: "/g/$groupId/offer/$gameId", params: { groupId, gameId: game.id } });
      else await navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { game: game.id } });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function choose(kind: GameActionKind) {
    if (current && current !== kind) setAskSwitch(kind);
    else void proceed(kind, false);
  }

  useEffect(() => {
    if (!open) { setView("choose"); autoStarted.current = false; return; }
    if (startWith && stateQ.data && !autoStarted.current) {
      autoStarted.current = true;
      if (stateQ.data.kind !== startWith) choose(startWith);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startWith, stateQ.data]);

  async function savePost() {
    const lf = lookingForFrom(draft);
    if (typeof lf === "string") { toast.error(lf); return; }
    setBusy(true);
    try {
      await start({ data: { groupId, gameId: game.id, kind: "post", replace: replacing, lookingFor: lf, note: draft.note } });
      await refresh();
      toast.success(current === "post" ? "Post updated" : "Your group can now send you trade offers");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function cancelCurrent() {
    const s = stateQ.data;
    if (!s) return;
    setBusy(true);
    try {
      if (s.kind === "offer" && s.offerId) await withdraw({ data: { offerId: s.offerId, reason: "withdrawn" } });
      if (s.kind === "post" && s.post) await closePost({ data: { postId: s.post.id } });
      if (s.kind === "swap") for (const sw of s.swaps) await respond({ data: { tradeId: sw.tradeId, action: sw.sentByMe ? "cancel" : "decline" } });
      await refresh();
      toast.success("Cancelled");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function editCurrent() {
    const s = stateQ.data;
    if (!s) return;
    if (s.kind === "offer" && s.offerId) { onOpenChange(false); void navigate({ to: "/offer/$offerId", params: { offerId: s.offerId } }); }
    if (s.kind === "post") void proceed("post", false);
    const first = s.swaps[0];
    if (s.kind === "swap" && first) { onOpenChange(false); void navigate({ to: "/g/$groupId/trades/$tradeId", params: { groupId, tradeId: first.tradeId } }); }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side={isMobile ? "bottom" : "right"} className={isMobile ? "max-h-[90vh] overflow-y-auto rounded-t-2xl" : "w-full overflow-y-auto sm:max-w-md"}>
          <SheetHeader>
            <SheetTitle>{view === "post" ? "Open to trades" : current ? "Manage this game" : "Offer or trade"}</SheetTitle>
            <SheetDescription>vs {game.opponent} · {gameDate(game.startsAt)}</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {stateQ.isLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : view === "post" ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Only your group's members see this. Friends and circle contacts don't.</p>
                <TradePostFields value={draft} onChange={setDraft} opponents={opponents} months={months} />
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setView("choose")} disabled={busy}>Back</Button>
                  <Button className="flex-1" onClick={savePost} disabled={busy}>{current === "post" ? "Save" : "Open to trades"}</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {OPTIONS.map((o) => {
                  const active = current === o.kind;
                  const Icon = o.icon;
                  return (
                    <div key={o.kind} className={`rounded-xl border p-4 ${active ? "border-primary bg-primary/10" : "bg-card"}`}>
                      <button type="button" disabled={busy || active} onClick={() => choose(o.kind)} className="flex w-full cursor-pointer items-start gap-3 text-left disabled:cursor-default">
                        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-secondary"}`}><Icon className="size-5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 font-display text-lg font-bold">{o.title}{active && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">Now</span>}</span>
                          <span className="block text-sm text-muted-foreground">{o.desc}</span>
                          {active && o.kind === "post" && stateQ.data?.post?.lookingFor && <span className="mt-1 block text-sm font-semibold">Looking for {lookingForLabel(stateQ.data.post.lookingFor)}</span>}
                          {active && o.kind === "swap" && stateQ.data?.swaps.map((s) => <span key={s.tradeId} className="mt-1 block text-sm font-semibold">{s.sentByMe ? "Sent to" : "From"} {s.withName}</span>)}
                        </span>
                      </button>
                      {active && (
                        <div className="mt-3 flex gap-2 pl-[52px]">
                          <Button size="sm" variant="outline" onClick={editCurrent} disabled={busy}>{o.kind === "swap" ? "View" : "Edit"}</Button>
                          <Button size="sm" variant="ghost" onClick={cancelCurrent} disabled={busy}>Cancel {o.kind === "offer" ? "offer" : o.kind === "post" ? "post" : "swap"}</Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={!!askSwitch} onOpenChange={(o) => !o && setAskSwitch(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch?</AlertDialogTitle>
            <AlertDialogDescription>{askSwitch && current ? switchPrompt(current, askSwitch) : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const k = askSwitch; setAskSwitch(null); if (k) void proceed(k, true); }}>Switch</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

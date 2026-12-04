import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { createOffer } from "@/lib/offers.functions";
import { DEFAULT_TIER_ORDER, TIER_LABELS, type TierSource } from "@/lib/rules";
import { errMsg, gameDate } from "@/lib/format";

const AUDIENCE_HINT: Record<TierSource, string> = {
  inner: "Your closest people",
  group: "Everyone in this group",
  outer: "Friends of people in this group",
};

export function OfferDialog({
  open,
  onOpenChange,
  groupId,
  game,
  mySeats,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  groupId: string;
  game: { id: string; starts_at: string; opponent_name: string };
  mySeats: string[];
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const create = useServerFn(createOffer);
  const [seats, setSeats] = useState<string[]>(mySeats);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [first, setFirst] = useState(false);
  const [audiences, setAudiences] = useState<TierSource[]>(["inner"]);
  // Every picked group hears at once; the rest follow only when the holder sends it on.
  const [busy, setBusy] = useState(false);

  function toggleAudience(t: TierSource) {
    setAudiences((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  }

  async function submit() {
    if (seats.length === 0) { toast.error("Pick at least one seat"); return; }
    if (audiences.length === 0) { toast.error("Pick at least one group to offer it to"); return; }
    const dollars = price.trim() === "" ? 0 : Number(price);
    if (!Number.isFinite(dollars) || dollars < 0) { toast.error("Enter a price, or leave it blank for free"); return; }
    setBusy(true);
    try {
      const { id } = await create({
        data: { groupId, gameId: game.id, seats, priceCents: Math.round(dollars * 100), note, claimRule: first ? "first" : "award", audiences },
      });
      await qc.invalidateQueries();
      onOpenChange(false);
      navigate({ to: "/offer/$offerId", params: { offerId: id } });
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Can't go?</DialogTitle>
          <DialogDescription>vs {game.opponent_name} · {gameDate(game.starts_at)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div>
            <Label>Seats to offer</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {mySeats.map((s) => {
                const on = seats.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSeats(on ? seats.filter((x) => x !== s) : [...seats, s])}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
                  >
                    Seat {s}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="price">Price for all ($)</Label>
              <Input id="price" inputMode="decimal" placeholder="Free" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note">Note (optional)</Label>
            <Textarea id="note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Parking pass included" />
          </div>
          <div>
            <Label>Offer it to</Label>
            <div role="group" aria-label="Offer it to" className="mt-2 space-y-1.5">
              {DEFAULT_TIER_ORDER.map((t) => {
                const on = audiences.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleAudience(t)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-left ${on ? "border-primary bg-primary/10" : "bg-card"}`}
                  >
                    <span className={`flex size-4 shrink-0 items-center justify-center rounded border-2 ${on ? "border-primary bg-primary" : "border-muted-foreground"}`}>
                      {on && <Check className="size-3 text-primary-foreground" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{TIER_LABELS[t]}</span>
                      <span className="block text-xs text-muted-foreground">{AUDIENCE_HINT[t]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">Everyone you pick gets notified now. It won't go to anyone else until you send it on from the offer page.</p>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2.5">
            <span>
              <span className="block font-semibold">First to claim gets it</span>
              <span className="text-xs text-muted-foreground">Otherwise you pick who gets it.</span>
            </span>
            <Switch checked={first} onCheckedChange={setFirst} />
          </label>
          <Button className="h-11 w-full" onClick={submit} disabled={busy}>{busy ? "Sending…" : "Send offer"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

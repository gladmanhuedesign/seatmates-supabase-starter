import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, DateStub } from "@/components/app-shell";
import { respondFriendOffer, type FriendOfferItem } from "@/lib/friends.functions";
import { friendStepText } from "./friend-payment-panel";
import { seatLine } from "@/lib/seat-line";

const STATUS_TEXT: Record<FriendOfferItem["status"], string> = {
  open: "Open",
  claimed: "You asked for it",
  passed: "You passed",
  expired: "Expired",
  withdrawn: "Withdrawn",
  closed: "No longer available",
  awarded: "Your game",
  completed: "Tickets received",
};

export function friendSeatLine(item: FriendOfferItem) {
  return seatLine(item.seat_package, item.seats);
}

export function friendPrice(cents: number) {
  return cents > 0 ? `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)} per game` : "Free";
}

export function OfferedBy({ item }: { item: FriendOfferItem }) {
  const name = item.offered_by.full_name;
  const initials = name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="flex min-w-0 items-center gap-2">
      {item.offered_by.avatar_url ? (
        <img src={item.offered_by.avatar_url} alt="" width={28} height={28} className="size-7 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-bold">{initials}</span>
      )}
      <span className="min-w-0 truncate text-sm text-muted-foreground">Offered by <span className="font-semibold text-foreground">{name}</span></span>
    </div>
  );
}

/** Claim / Pass for a signed-in Friend. Refreshes the friend lists and the offer after answering. */
export function FriendAnswerButtons({ item }: { item: FriendOfferItem }) {
  const qc = useQueryClient();
  const respond = useServerFn(respondFriendOffer);
  const m = useMutation({
    mutationFn: (answer: "claim" | "pass") => respond({ data: { offerId: item.offer_id, answer } }),
    onSuccess: (r) => {
      toast.success(r.answer === "claimed" ? "You asked for this game" : "You passed on this game");
      void qc.invalidateQueries({ queryKey: ["friend-home"] });
      void qc.invalidateQueries({ queryKey: ["friend-offer", item.offer_id] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save your answer"),
  });
  if (!item.can_respond) return null;
  return (
    <div className="flex gap-2">
      <Button size="sm" disabled={m.isPending} onClick={() => m.mutate("claim")}>Claim</Button>
      <Button size="sm" variant="outline" disabled={m.isPending} onClick={() => m.mutate("pass")}>Pass</Button>
    </div>
  );
}

export function FriendOfferCard({ item }: { item: FriendOfferItem }) {
  const when = new Date(item.game.starts_at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <Card className="p-4">
      <div className="flex gap-3">
        <DateStub iso={item.game.starts_at} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">From {item.group_name}</p>
          <Link to="/friend/offer/$offerId" params={{ offerId: item.offer_id }} className="block truncate font-display text-lg font-bold hover:underline">
            {item.game.team} vs {item.game.opponent}
          </Link>
          <p className="text-sm text-muted-foreground">{when}{item.game.venue ? ` · ${item.game.venue}` : ""}</p>
          <p className="mt-1 font-mono text-sm">{friendSeatLine(item)}</p>
          <p className="text-sm">{friendPrice(item.price_cents)}{item.status !== "open" ? <span className="ml-2 text-muted-foreground">· {STATUS_TEXT[item.status]}</span> : null}</p>
          {item.note ? <p className="mt-1 text-sm italic text-muted-foreground">“{item.note}”</p> : null}
        </div>
      </div>
      {item.handoff && <p className="mt-2 text-sm font-semibold text-primary">{friendStepText(item.handoff.status, item.offered_by.full_name)}</p>}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <OfferedBy item={item} />
        <FriendAnswerButtons item={item} />
      </div>
    </Card>
  );
}

export function friendStatusText(s: FriendOfferItem["status"]) {
  return STATUS_TEXT[s];
}

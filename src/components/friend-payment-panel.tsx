import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Card } from "./app-shell";
import { markFriendPaid, confirmFriendReceived, holderFriendStep, FRIEND_PAYMENT_APPS, type FriendOfferItem } from "@/lib/friends.functions";
import { timeLeft, formatMoneySafe } from "@/lib/format";

export function friendStepText(status: string, holder: string) {
  return ({ awaiting_payment: `Pay ${holder}`, payment_sent: `Waiting for ${holder} to confirm`, awaiting_transfer: "Tickets on the way", transferred: "Tickets on the way — confirm they arrived", complete: "Tickets received", lapsed: "Payment time ran out" } as Record<string, string>)[status] ?? status;
}
export function FriendPaymentPanel({ item }: { item: FriendOfferItem }) {
  const h = item.handoff;
  const [app, setApp] = useState<typeof FRIEND_PAYMENT_APPS[number]>("Venmo");
  const paid = useServerFn(markFriendPaid);
  const received = useServerFn(confirmFriendReceived);
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: (action: "paid" | "received") => action === "paid" ? paid({ data: { handoffId: h!.id, app } }) : received({ data: { handoffId: h!.id } }), onSuccess: () => { void qc.invalidateQueries(); }, onError: (e) => toast.error(e.message) });
  if (!h) return null;
  return <Card className="mt-4 space-y-3 p-4">
    <h2 className="font-display text-lg font-bold">{friendStepText(h.status, item.offered_by.full_name)}</h2>
    {h.status === "awaiting_payment" && <>
      <p className="text-sm">{formatMoneySafe(h.amount_cents)} · {timeLeft(h.pay_deadline)}</p>
      <dl className="space-y-1 text-sm">{Object.entries(h.payment_handles ?? {}).filter(([, v]) => v).map(([k,v]) => <div key={k}><dt className="inline capitalize text-muted-foreground">{k}: </dt><dd className="inline break-all">{v}</dd></div>)}</dl>
      {!Object.values(h.payment_handles ?? {}).some(Boolean) && <p className="text-sm text-muted-foreground">Ask the holder in the private chat how to pay.</p>}
      <label className="block text-sm">Paid with <select value={app} onChange={(e) => setApp(e.target.value as typeof app)} className="ml-2 rounded-md border bg-card p-2">{FRIEND_PAYMENT_APPS.map((a) => <option key={a}>{a}</option>)}</select></label>
      <Button disabled={m.isPending} onClick={() => m.mutate("paid")}>I've paid</Button>
    </>}
    {h.status === "transferred" && <Button disabled={m.isPending} onClick={() => m.mutate("received")}>Tickets received</Button>}
  </Card>;
}
export type HolderFriendHandoff = { id: string; status: string; amountCents: number; payDeadline: string | null; appUsed: string | null; buyerName: string; friendUserId: string | null; paidAt: string | null; confirmedAt: string | null };
export function HolderFriendPanel({ h }: { h: HolderFriendHandoff }) {
  const qc = useQueryClient();
  const step = useServerFn(holderFriendStep);
  const [app, setApp] = useState<typeof FRIEND_PAYMENT_APPS[number]>("Other");
  const m = useMutation({ mutationFn: (action: "record_paid" | "confirm_paid" | "deny_paid" | "tickets_sent" | "record_received") => step({ data: { handoffId: h.id, action, app } }), onSuccess: () => { void qc.invalidateQueries(); }, onError: (e) => toast.error(e.message) });
  return <Card className="mb-5 space-y-3 p-4">
    <h2 className="font-display text-lg font-bold">Given to {h.buyerName} (friend)</h2>
    <p className="text-sm text-muted-foreground">{friendStepText(h.status, "you")}. Seats stay with you; this payment isn't part of the group ledger.</p>
    <p className="text-sm">{h.amountCents ? formatMoneySafe(h.amountCents) : "Free"}{h.appUsed ? ` · ${h.appUsed}` : ""}{h.payDeadline ? ` · ${timeLeft(h.payDeadline)}` : ""}</p>
    {h.paidAt && <p className="text-xs text-muted-foreground">Paid: {new Date(h.paidAt).toLocaleString()}{h.confirmedAt ? ` · Confirmed: ${new Date(h.confirmedAt).toLocaleString()}` : ""}</p>}
    {!h.friendUserId && h.status === "awaiting_payment" && <><label className="block text-sm">Paid with <select value={app} onChange={(e) => setApp(e.target.value as typeof app)} className="ml-2 rounded-md border bg-card p-2">{FRIEND_PAYMENT_APPS.map((a) => <option key={a}>{a}</option>)}</select></label><Button disabled={m.isPending} onClick={() => m.mutate("record_paid")}>Record their payment</Button></>}
    {h.status === "payment_sent" && <div className="flex gap-2"><Button disabled={m.isPending} onClick={() => m.mutate("confirm_paid")}>Confirm payment</Button><Button variant="outline" disabled={m.isPending} onClick={() => m.mutate("deny_paid")}>Not received</Button></div>}
    {h.status === "awaiting_transfer" && <Button disabled={m.isPending} onClick={() => m.mutate("tickets_sent")}>Tickets sent</Button>}
    {!h.friendUserId && h.status === "transferred" && <Button disabled={m.isPending} onClick={() => m.mutate("record_received")}>Record tickets received</Button>}
  </Card>;
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { seatLine } from "@/lib/seat-line";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, TriangleAlert, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { TeamBadge } from "@/components/team-badge";
import { HolderFriendPanel } from "@/components/friend-payment-panel";
import { awardFriend } from "@/lib/friends.functions";
import { ChatPanel } from "@/components/chat-panel";
import { OfferRecipientPicker } from "@/components/offer-recipient-picker";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { offerAudienceQuery, offerChatQuery, offerQuery } from "@/lib/queries";
import { awardOffer, claimOffer, expandOffer, handoffStep, makeOfferFree, offerToNextGroup, withdrawOffer, type getOffer } from "@/lib/offers.functions";
import { cashAppLink, needsUnclaimedWarning, paypalLink, venmoLinks, type OfferSelection } from "@/lib/rules";
import { errMsg, formatMoneySafe, gameDate, gameTime, timeLeft } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/offer/$offerId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Game offer — Rowbird" },
      { name: "description", content: "A game offered through Rowbird." },
      { property: "og:title", content: "Game offer — Rowbird" },
      { property: "og:description", content: "A game offered through Rowbird." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(offerQuery(params.offerId)),
    context.queryClient.ensureQueryData(offerChatQuery(params.offerId)),
  ]),
  component: OfferPage,
});

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  awarded: "Awarded",
  completed: "Done",
  withdrawn: "Pulled back",
  kept: "Kept",
  selling: "Selling elsewhere",
};

function OfferPage() {
  const { offerId } = Route.useParams();
  const qc = useQueryClient();
  const { data: o } = useSuspenseQuery(offerQuery(offerId));
  const { data: chat } = useSuspenseQuery(offerChatQuery(offerId));
  const claim = useServerFn(claimOffer);
  const award = useServerFn(awardOffer);
  const giveFriend = useServerFn(awardFriend);
  const withdraw = useServerFn(withdrawOffer);
  const free = useServerFn(makeOfferFree);
  const widen = useServerFn(offerToNextGroup);
  const [busy, setBusy] = useState(false);
  const [expanding, setExpanding] = useState(false);

  const back = <Link to="/home" aria-label="Back" className="-ml-1 p-1"><ArrowLeft className="size-5" /></Link>;
  if (!o) {
    return (
      <AppShell title="Offer" back={back}>
        <Empty>This offer isn't available to you. It may not have reached you yet, or it was pulled back.</Empty>
      </AppShell>
    );
  }

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      await qc.invalidateQueries();
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  };

  const hoursUntil = (new Date(o.game.starts_at).getTime() - Date.now()) / 3_600_000;
  const warn = o.canManage && needsUnclaimedWarning(o.status, o.claimCount, hoursUntil);

  return (
    <AppShell title="Offer" back={back} groupId={o.groupId}>
      <Card className="mb-5 overflow-hidden">
        <div className="flex items-center gap-4 p-4">
          <DateStub iso={o.game.starts_at} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{o.groupName}</p>
            <h2 className="truncate font-display text-2xl font-extrabold">vs {o.game.opponent_name}</h2>
            <p className="text-sm text-muted-foreground">{gameDate(o.game.starts_at)} · {gameTime(o.game.starts_at)}</p>
          </div>
          <TeamBadge leagueId={o.opponentLeagueId} colors={o.opponentColors} size={48} className="shrink-0" />
        </div>
        <div className="stitch" />
        <div className="grid grid-cols-3 divide-x text-center">
          <Stat label="Seats" value={`${o.seats.length} · ${o.seats.join(", ")}`} />
          <Stat label="Price" value={o.priceCents > 0 ? formatMoneySafe(o.priceCents) : "Free"} />
          <Stat label="Status" value={STATUS_LABEL[o.status] ?? o.status} />
        </div>
        <div className="space-y-1 border-t px-4 py-3 text-sm">
          <p className="font-semibold">{seatLine(o.pkg, o.seats)}</p>
          <p className="text-muted-foreground">Offered by {o.isHolder ? "you" : o.holderName}{o.claimRule === "first" ? " · first to claim gets it" : ""}</p>
          {o.note && <p className="italic">"{o.note}"</p>}
        </div>
      </Card>

      {warn && (
        <Card className="mb-5 border-accent p-4">
          <p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-5 text-accent" /> Nobody's claimed it and the game is close</p>
          <p className="mt-1 text-sm text-muted-foreground">Sell, give away, or keep?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {o.priceCents > 0 && <Button size="sm" disabled={busy} onClick={() => run(() => free({ data: { offerId } }), "It's free now")}>Give it away</Button>}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => withdraw({ data: { offerId, reason: "selling" } }), "Marked as selling elsewhere")}>I'll sell it</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => withdraw({ data: { offerId, reason: "kept" } }), "Kept")}>Keep it</Button>
          </div>
        </Card>
      )}

      {o.handoff?.givenToFriend ? <HolderFriendPanel h={o.handoff} /> : o.handoff && <div id="handoff"><HandoffPanel offerId={offerId} h={o.handoff} seatText={seatLine(o.pkg, o.seats)} gameLabel={`vs ${o.game.opponent_name} ${gameDate(o.game.starts_at)}`} /></div>}

      {chat && (
        <div className="mb-7 space-y-5">
          <ChatPanel thread={chat.thread} groupId={o.groupId} queryKey={["offer-chat", offerId]} title="Offer chat" />
          {chat.direct && <ChatPanel thread={chat.direct} groupId={o.groupId} queryKey={["offer-chat", offerId]} title={`Private chat with ${chat.direct.otherName ?? "the other person"}`} />}
        </div>
      )}

      {o.canClaim && (
        <div className="mb-5">
          {o.iClaimed ? (
            <Card className="flex items-center gap-3 p-4">
              <Check className="size-5 text-success" />
              <p className="flex-1 font-semibold">You asked for it. {o.claimRule === "award" ? "The holder will pick soon." : ""}</p>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => claim({ data: { offerId, want: false } }))}>Never mind</Button>
            </Card>
          ) : (
            <Button
              className="h-12 w-full text-base"
              disabled={busy}
              onClick={() => run(async () => {
                const r = await claim({ data: { offerId, want: true } });
                if (r.awarded) toast.success("It's yours!");
              })}
            >
              I want it
            </Button>
          )}
        </div>
      )}

      {o.canManage && o.status === "open" && (
        <>
          <Section title={`Who wants it (${o.claims.length})`}>
            {o.claims.length === 0 ? (
              <Empty>No one yet.</Empty>
            ) : (
              <div className="space-y-2">
                {o.claims.map((c) => (
                  <Card key={c.userId} className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{c.name || "Someone"}{c.friend ? " (friend)" : ""}</p>
                      <p className="text-xs text-muted-foreground">{new Date(c.at).toLocaleString()}</p>
                    </div>
                    <Button size="sm" disabled={busy} onClick={() => run(() => c.contactId ? giveFriend({ data: { offerId, contactId: c.contactId } }) : award({ data: { offerId, userId: c.userId } }), `Awarded to ${c.name}`)}>Award</Button>
                  </Card>
                ))}
              </div>
            )}
          </Section>
          <Section title="Who's heard">
            <HeardAudience offer={o} />
            {(() => {
              const next = o.status === "open" ? o.tiers.find((t) => t.idx === o.currentTier + 1) : undefined;
              return next && o.isHolder ? (
                <div className="mt-3 space-y-1.5">
                  <p className="text-xs text-muted-foreground">Groups you didn't pick stay quiet until you send it on.</p>
                  <Button variant="outline" className="w-full" disabled={busy} onClick={() => run(() => widen({ data: { offerId } }), `Sent to ${next.label}`)}>
                    Also offer to {next.label}
                  </Button>
                </div>
              ) : null;
            })()}
            {o.isHolder && (
              <div className="mt-3 border-t pt-3">
                <Button variant={expanding ? "ghost" : "outline"} className="w-full" onClick={() => setExpanding((open) => !open)}>
                  <UserPlus className="size-4" /> {expanding ? "Close people picker" : "Add people"}
                </Button>
                {expanding && <OfferExpansion offerId={offerId} groupId={o.groupId} onClose={() => setExpanding(false)} />}
              </div>
            )}
          </Section>
          <Button variant="ghost" className="w-full text-destructive" disabled={busy} onClick={() => confirm("Pull this offer back?") && run(() => withdraw({ data: { offerId, reason: "withdrawn" } }), "Offer pulled back")}>
            Pull back offer
          </Button>
        </>
      )}
    </AppShell>
  );
}

function HeardAudience({ offer }: { offer: OfferData }) {
  const isWide = (label: string) => /outer|group-wide|members.*inner/i.test(label);
  const directTiers = offer.tiers.filter((t) => !isWide(t.label));
  const directIds = new Set(directTiers.flatMap((t) => t.people.map((p) => p.userId)));
  const groups = [
    { label: "Your inner circle", tiers: directTiers.filter((t) => /inner/i.test(t.label)), contacts: offer.contactInvites.filter((c) => c.isInner), collapsible: false },
    { label: "Group members", tiers: directTiers.filter((t) => !/inner/i.test(t.label)), contacts: [], collapsible: false },
    { label: "Group-wide circle", tiers: offer.tiers.filter((t) => isWide(t.label)), contacts: offer.contactInvites.filter((c) => !c.isInner), collapsible: true },
  ];

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const people = group.tiers.flatMap((t) => t.opened ? t.people : [])
          .filter((p) => !group.collapsible || !directIds.has(p.userId));
        const uniquePeople = [...new Map(people.map((p) => [p.userId, p])).values()];
        if (!group.tiers.length && !group.contacts.length) return null;
        const count = uniquePeople.length + group.contacts.length;
        const heading = (
          <span className="flex items-center justify-between gap-3">
            <span className="font-semibold">{group.label}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{count} {count === 1 ? "person" : "people"}</span>
          </span>
        );
        const names = (
          <ul className="mt-2 space-y-2">
            {uniquePeople.map((person) => (
              <li key={person.userId} className="flex items-center gap-3 text-sm">
                <MemberAvatar name={person.name} size={28} />
                <span className="min-w-0 flex-1 break-words font-medium">{person.name}</span>
                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Offered</span>
              </li>
            ))}
            {group.contacts.map((contact) => (
              <li key={contact.contactId} className="flex items-center gap-3 text-sm">
                <MemberAvatar name={contact.name} size={28} />
                <span className="min-w-0 flex-1 break-words font-medium">{contact.name}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${contact.status === "passed" ? "bg-muted text-muted-foreground" : contact.status === "claimed" ? "bg-success/10 text-success" : "bg-primary/10 text-primary"}`}>
                  {{ claimed: "Wants it", passed: "Passed", viewed: "Opened", sent: "Offered" }[contact.status]}
                </span>
              </li>
            ))}
            {group.tiers.filter((t) => !t.opened).map((t) => (
              <li key={t.idx} className="text-xs text-muted-foreground">Not offered yet · {t.count} {t.count === 1 ? "person" : "people"}</li>
            ))}
          </ul>
        );
        return group.collapsible ? (
          <details key={group.label} className="border-t pt-3">
            <summary className="cursor-pointer text-sm">{heading}</summary>
            {names}
          </details>
        ) : (
          <div key={group.label} className="text-sm">
            {heading}
            {names}
          </div>
        );
      })}
    </div>
  );
}

function OfferExpansion({ offerId, groupId, onClose }: { offerId: string; groupId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const expand = useServerFn(expandOffer);
  const audienceQuery = useQuery(offerAudienceQuery(groupId, offerId));
  const [selection, setSelection] = useState<OfferSelection>({ innerUserIds: [], groupUserIds: [], includeOuter: false, innerContactIds: [] });
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      const result = await expand({ data: { offerId, selection } });
      await qc.invalidateQueries();
      toast.success(`Sent to ${result.count} new ${result.count === 1 ? "person" : "people"}`);
      onClose();
    } catch (error) {
      toast.error(errMsg(error));
    }
    setBusy(false);
  }

  if (audienceQuery.isLoading) return <p className="mt-3 text-center text-sm text-muted-foreground">Loading people…</p>;
  if (audienceQuery.error) return <p className="mt-3 text-center text-sm text-destructive">{errMsg(audienceQuery.error)}</p>;
  if (!audienceQuery.data) return null;

  return (
    <div className="mt-3 space-y-3 rounded-xl border bg-secondary/20 p-3">
      <p className="text-xs text-muted-foreground">Everyone already included keeps their access. Only new recipients are notified.</p>
      <OfferRecipientPicker audience={audienceQuery.data} value={selection} onChange={setSelection} disabled={busy} />
      <Button className="w-full" disabled={busy} onClick={submit}>{busy ? "Adding…" : "Send to newly selected people"}</Button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 py-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="truncate font-display text-lg font-bold">{value}</p>
    </div>
  );
}

type OfferData = NonNullable<Awaited<ReturnType<typeof getOffer>>>;
type Handoff = NonNullable<OfferData["handoff"]>;
type PayApp = "venmo" | "cashapp" | "paypal" | "zelle" | "cash" | "other";
const APP_LABELS: Record<PayApp, string> = { venmo: "Venmo", cashapp: "Cash App", paypal: "PayPal", zelle: "Zelle", cash: "Cash", other: "Other" };

const STEPS = [
  { key: "awaiting_payment", label: "Pay" },
  { key: "payment_sent", label: "Confirm" },
  { key: "awaiting_transfer", label: "Transfer" },
  { key: "transferred", label: "Accept" },
  { key: "complete", label: "Done" },
] as const;

function HandoffPanel({ offerId, h, gameLabel, seatText }: { offerId: string; h: Handoff; gameLabel: string; seatText: string }) {
  const qc = useQueryClient();
  const step = useServerFn(handoffStep);
  const [busy, setBusy] = useState(false);
  const [app, setApp] = useState<PayApp | null>(null);
  const free = h.amountCents === 0;
  const steps = free ? STEPS.filter((s) => s.key !== "awaiting_payment" && s.key !== "payment_sent") : STEPS;
  const idx = steps.findIndex((s) => s.key === h.status);

  const act = async (action: "mark_sent" | "confirm_paid" | "deny_paid" | "mark_transferred" | "accept" | "override", app?: PayApp) => {
    setBusy(true);
    try {
      await step({ data: { handoffId: h.id, action, ...(app ? { app } : {}) } });
      await qc.invalidateQueries();
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  };
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast.success("Copied"));
  const note = `Rowbird ${gameLabel}`;

  if (h.status === "lapsed") return null;

  return (
    <Section title={h.status === "complete" ? "Handoff complete" : "Handoff"}>
      <Card className="p-4">
        <p className="mb-3 rounded-lg bg-secondary px-3 py-2 text-sm"><span className="text-muted-foreground">Seats being transferred: </span><span className="font-semibold">{seatText}</span></p>
        <ol className="mb-4 flex items-center gap-1">
          {steps.map((s, i) => (
            <li key={s.key} className="flex flex-1 flex-col items-center gap-1">
              <span className={`h-1.5 w-full rounded-full ${i < idx || h.status === "complete" ? "bg-success" : i === idx ? "bg-primary" : "bg-muted"}`} />
              <span className={`text-[10px] font-bold uppercase ${i === idx ? "text-primary" : "text-muted-foreground"}`}>{s.label}</span>
            </li>
          ))}
        </ol>
        <p className="mb-3 text-sm text-muted-foreground">
          {h.buyerName} gets the tickets{free ? " (free)" : ` for ${formatMoneySafe(h.amountCents)}`}. {h.senderName} sends them in Ticketmaster.
        </p>

        {h.status === "awaiting_payment" && h.iAm.buyer && (
          <div className="space-y-3">
            {h.disputed && <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">The seller hasn't received your payment yet. Check it went through.</p>}
            <p className="font-semibold">Pay {formatMoneySafe(h.amountCents)} <span className="font-normal text-muted-foreground">· {timeLeft(h.payDeadline)}</span></p>
            <PayButtons handles={h.sellerHandles} amountCents={h.amountCents} note={note} onCopy={copy} />
            <div>
              <p className="mb-1.5 text-sm font-semibold">Paid with</p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(APP_LABELS) as PayApp[]).map((k) => (
                  <button key={k} type="button" aria-pressed={app === k} onClick={() => setApp(k)} className={`rounded-full border px-3 py-1 text-sm font-semibold ${app === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
                    {APP_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>
            <Button className="h-11 w-full" disabled={busy || !app} onClick={() => app && act("mark_sent", app)}>I sent it</Button>
          </div>
        )}
        {h.status === "awaiting_payment" && !h.iAm.buyer && <p className="text-sm">Waiting for {h.buyerName} to pay · {timeLeft(h.payDeadline)}. If time runs out, you can pick someone else.</p>}

        {h.status === "payment_sent" && h.iAm.seller && (
          <div className="space-y-2">
            <p className="font-semibold">{h.buyerName} says they paid{h.appUsed ? ` with ${h.appUsed}` : ""}. Did you get it?</p>
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={busy} onClick={() => act("confirm_paid")}>Got it</Button>
              <Button variant="outline" disabled={busy} onClick={() => act("deny_paid")}>Haven't received it</Button>
            </div>
          </div>
        )}
        {h.status === "payment_sent" && !h.iAm.seller && <p className="text-sm">Waiting for the seller to confirm the payment.</p>}

        {h.status === "awaiting_transfer" && h.iAm.sender && (
          <div className="space-y-3">
            <p className="font-semibold">Send the tickets to {h.buyerName}</p>
            {h.buyerEmail ? (
              <div className="flex gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg border bg-muted px-3 py-2 text-sm">{h.buyerEmail}</code>
                <Button variant="outline" size="icon" onClick={() => copy(h.buyerEmail!)} aria-label="Copy buyer email"><Copy /></Button>
              </div>
            ) : (
              <p className="text-sm text-accent">{h.buyerName} hasn't added a transfer email yet. Ask them to add it in their profile.</p>
            )}
            <Button asChild variant="outline" className="w-full">
              <a href="https://www.ticketmaster.com/user/orders" target="_blank" rel="noreferrer"><ExternalLink /> Open Ticketmaster</a>
            </Button>
            <Button className="h-11 w-full" disabled={busy} onClick={() => act("mark_transferred")}>Transferred</Button>
          </div>
        )}
        {h.status === "awaiting_transfer" && !h.iAm.sender && <p className="text-sm">Waiting for {h.senderName} to send the tickets.</p>}

        {h.status === "transferred" && h.iAm.buyer && (
          <div className="space-y-2">
            <p className="font-semibold">Tickets are on the way. Accept them in Ticketmaster, then tap below.</p>
            <Button className="h-11 w-full" disabled={busy} onClick={() => act("accept")}>Got them</Button>
          </div>
        )}
        {h.status === "transferred" && !h.iAm.buyer && <p className="text-sm">Waiting for {h.buyerName} to accept the tickets.</p>}

        {h.status === "complete" && <p className="flex items-center gap-2 font-semibold text-success"><Check className="size-5" /> All done. The calendar and ledger are updated.</p>}

        {h.iAm.owner && h.status !== "complete" && (
          <Button variant="ghost" size="sm" className="mt-3 w-full text-muted-foreground" disabled={busy} onClick={() => confirm("Mark the current step done for everyone?") && act("override")}>
            Owner: mark this step done
          </Button>
        )}
      </Card>
    </Section>
  );
}

function PayButtons({
  handles, amountCents, note, onCopy,
}: {
  handles: { venmo: string | null; cashapp: string | null; paypal: string | null; zelle: string | null } | null;
  amountCents: number;
  note: string;
  onCopy: (t: string) => void;
}) {
  if (!handles || (!handles.venmo && !handles.cashapp && !handles.paypal && !handles.zelle)) {
    return <p className="text-sm text-accent">The seller hasn't added payment handles yet. Ask them how they'd like to be paid.</p>;
  }
  return (
    <div className="space-y-2">
      {handles.venmo && (() => {
        const v = venmoLinks(handles.venmo, amountCents, note);
        return (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Button asChild variant="outline"><a href={v.app}>Pay with Venmo</a></Button>
            <Button asChild variant="ghost" size="sm"><a href={v.web} target="_blank" rel="noreferrer">Web</a></Button>
          </div>
        );
      })()}
      {handles.cashapp && <Button asChild variant="outline" className="w-full"><a href={cashAppLink(handles.cashapp, amountCents)} target="_blank" rel="noreferrer">Pay with Cash App</a></Button>}
      {handles.paypal && <Button asChild variant="outline" className="w-full"><a href={paypalLink(handles.paypal, amountCents)} target="_blank" rel="noreferrer">Pay with PayPal</a></Button>}
      {handles.zelle && (
        <div className="rounded-lg border bg-muted/50 p-3 text-sm">
          <p className="font-semibold">Zelle</p>
          <div className="mt-1 flex gap-2">
            <code className="min-w-0 flex-1 truncate">{handles.zelle}</code>
            <Button size="sm" variant="outline" onClick={() => onCopy(handles.zelle!)}><Copy /> Copy</Button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Open your bank app → Zelle → Send, paste this, enter {formatMoneySafe(amountCents)}.</p>
        </div>
      )}
    </div>
  );
}

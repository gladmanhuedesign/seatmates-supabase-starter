import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { OfferRecipientPicker } from "@/components/offer-recipient-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createOffer } from "@/lib/offers.functions";
import { groupQuery, offerAudienceQuery } from "@/lib/queries";
import type { OfferSelection } from "@/lib/rules";
import { errMsg, gameDate, gameTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/offer/$gameId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Offer a game — Rowbird" },
      { name: "description", content: "Choose seats and exactly who should receive your game offer." },
      { property: "og:title", content: "Offer a game — Rowbird" },
      { property: "og:description", content: "Choose seats and exactly who should receive your game offer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(groupQuery(params.groupId)),
    context.queryClient.ensureQueryData(offerAudienceQuery(params.groupId)),
  ]),
  component: OfferGamePage,
});

function OfferGamePage() {
  const { groupId, gameId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createOffer);
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const { data: audience } = useSuspenseQuery(offerAudienceQuery(groupId));
  const game = data.games.find((g) => g.id === gameId);
  const offeredSeats = new Set([
    ...data.offers.filter((o) => o.team_game_id === gameId).flatMap((o) => o.seats),
    ...data.reservations.filter((r) => r.team_game_id === gameId).map((r) => r.seat),
  ]);
  const mySeats = data.holdings
    .filter((h) => h.team_game_id === gameId && h.holder_id === data.me && !offeredSeats.has(h.seat))
    .map((h) => h.seat);
  const [seats, setSeats] = useState<string[]>(mySeats);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [first, setFirst] = useState(false);
  const [selection, setSelection] = useState<OfferSelection>(() => ({
    innerUserIds: [],
    groupUserIds: [],
    includeOuter: false,
    innerContactIds: audience.innerContacts.map((p) => p.userId),
  }));
  const [busy, setBusy] = useState(false);

  const back = (
    <Link
      to="/g/$groupId"
      params={{ groupId }}
      search={{ game: gameId }}
      aria-label="Back to game"
      className="-ml-1 rounded-full p-1 hover:bg-secondary"
    >
      <ArrowLeft className="size-5" />
    </Link>
  );

  if (!game) {
    return <AppShell title="Can't go?" back={back}><Empty>This game isn't part of your group's plan.</Empty></AppShell>;
  }

  const future = new Date(game.starts_at).getTime() > Date.now();
  if (!data.isMember || !future || mySeats.length === 0) {
    return (
      <AppShell title="Can't go?" back={back}>
        <Empty>{!future ? "This game has already started." : "You don't have any available seats to offer for this game."}</Empty>
      </AppShell>
    );
  }

  async function submit() {
    if (!game) return;
    if (seats.length === 0) { toast.error("Pick at least one seat"); return; }
    if (!selection.includeOuter && (selection.innerContactIds?.length ?? 0) + selection.groupUserIds.length === 0) {
      toast.error("Pick at least one person or audience");
      return;
    }
    const dollars = price.trim() === "" ? 0 : Number(price);
    if (!Number.isFinite(dollars) || dollars < 0) { toast.error("Enter a price, or leave it blank for free"); return; }
    setBusy(true);
    try {
      const { id } = await create({
        data: {
          groupId,
          gameId: game.id,
          seats,
          priceCents: Math.round(dollars * 100),
          note,
          claimRule: first ? "first" : "award",
          selection,
        },
      });
      await qc.invalidateQueries();
      toast.success("Offer sent to your selected people");
      navigate({ to: "/offer/$offerId", params: { offerId: id } });
    } catch (error) {
      toast.error(errMsg(error));
    }
    setBusy(false);
  }

  return (
    <AppShell title="Can't go?" back={back}>
      <Card className="mb-6 overflow-hidden">
        <div className="flex items-center gap-4 p-4 sm:p-5">
          <DateStub iso={game.starts_at} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{data.group.name}</p>
            <h2 className="truncate font-display text-2xl font-extrabold sm:text-3xl">vs {game.opponent_name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{gameDate(game.starts_at)} · {gameTime(game.starts_at)}</p>
          </div>
          {game.opponent_logo && <img src={game.opponent_logo} alt="" className="size-14 shrink-0 object-contain" />}
        </div>
      </Card>

      <Section title="1. Choose seats">
        <Card className="flex flex-wrap gap-2 p-4">
          {mySeats.map((seat) => {
            const selected = seats.includes(seat);
            return (
              <button
                key={seat}
                type="button"
                aria-pressed={selected}
                disabled={busy}
                onClick={() => setSeats(selected ? seats.filter((s) => s !== seat) : [...seats, seat])}
                className={`cursor-pointer rounded-lg border px-4 py-2 font-mono text-sm font-semibold ${selected ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}
              >
                Seat {seat}
              </button>
            );
          })}
        </Card>
      </Section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        <Section title="2. Choose people">
          <OfferRecipientPicker audience={audience} value={selection} onChange={setSelection} disabled={busy} />
        </Section>

        <div className="lg:sticky lg:top-24">
          <Section title="3. Offer details">
            <Card className="space-y-5 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="offer-price">Price for all selected seats ($)</Label>
                <Input id="offer-price" inputMode="decimal" placeholder="Free" value={price} onChange={(e) => setPrice(e.target.value)} disabled={busy} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="offer-note">Note (optional)</Label>
                <Textarea id="offer-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Parking pass included" disabled={busy} />
              </div>
              <label className="flex items-center justify-between gap-3 rounded-lg border bg-secondary/40 px-3 py-2.5">
                <span>
                  <span className="block font-semibold">First to claim gets it</span>
                  <span className="text-xs text-muted-foreground">Otherwise you pick who gets it.</span>
                </span>
                <Switch checked={first} onCheckedChange={setFirst} disabled={busy} />
              </label>
              <Button className="h-12 w-full text-base" onClick={submit} disabled={busy}>
                {busy ? "Sending…" : "Send offer"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Nobody else hears about it until you add them from the offer page.
              </p>
            </Card>
          </Section>
        </div>
      </div>
    </AppShell>
  );
}

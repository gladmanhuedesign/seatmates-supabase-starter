import { useState } from "react";
import { seatLine, type SeatPackage } from "@/lib/seat-line";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { createOffer } from "@/lib/offers.functions";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Ban, Heart, X } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { MemberAvatar } from "@/components/member-avatar";
import { TeamBadge } from "@/components/team-badge";
import { GamePreferenceControl } from "@/components/game-preference-control";
import { getStadiumInteriorPhoto } from "@/lib/stadium-photo.functions";
import { cachedPhotoData, PHOTO_CACHE_MS, stadiumImageUrl } from "@/lib/stadium-photo-cache";
import { photoSrcSet } from "@/lib/stadium-photo-library";
import { defaultInteriorPhoto } from "@/lib/default-interior-photos";
import { gameDate, gameTime } from "@/lib/format";
import type { TeamColors } from "@/lib/team-colors";
import { GameStatusPill, type GameStatus } from "@/components/game-status-pill";
import { OfferOrTradeSheet, offerOrTradeLabel } from "@/components/offer-or-trade-sheet";
import { lookingForLabel, type LookingFor } from "@/lib/game-status";

type Member = { userId: string; name: string; avatar?: string | null; color: number };
type Pref = "cant" | "want";

export function GameDetailSheet({
  groupId, groupName, game, home, awayColors, seats, pkgSeats, members, memberById, me, offers, reservedSeats,
  preference, memberPrefs, canEditPreference, onClose, pkg, status = null, posts = [],
}: {
  /** What the game is doing now (up for grabs, open to trades, swap proposed). */
  status?: GameStatus | null;
  /** Open "open to trades" posts on this game (group members only). */
  posts?: { id: string; userId: string; note: string; lookingFor: LookingFor | null }[];
  /** Section, row and extras, so an offer shows exactly which seats it covers. */
  pkg?: SeatPackage | null;
  groupId: string;
  groupName: string;
  game: { id: string; starts_at: string; opponent_name: string; moved_at: string | null; previous_starts_at: string | null };
  home: { name: string; leagueId: number | null; colors: TeamColors | null };
  awayColors: TeamColors | null;
  seats: { seat: string; holder_id: string | null }[];
  pkgSeats: string[];
  members: Member[];
  memberById: Map<string, Member>;
  me: string;
  offers: { id: string; seats: string[]; holder_id: string }[];
  reservedSeats: string[];
  preference: Pref | undefined;
  memberPrefs: Record<string, Record<string, Pref>> | null;
  canEditPreference: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createOffer);
  const [offerTo, setOfferTo] = useState<Member | null>(null);
  const [sending, setSending] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const fetchPhoto = useServerFn(getStadiumInteriorPhoto);
  const { data: photoData } = useQuery({
    queryKey: ["stadium-interior-photo", "sport-default-v1", home.name],
    queryFn: () => cachedPhotoData(`interior-sport-default-v1:${home.name}`, () => fetchPhoto({ data: { teamName: home.name } })),
    enabled: !!home.name,
    staleTime: PHOTO_CACHE_MS,
    gcTime: Infinity,
  });
  const photo = photoData?.photo ?? defaultInteriorPhoto(home.leagueId);

  const offeredSeats = new Set([...offers.flatMap((o) => o.seats), ...reservedSeats]);
  const mySeats = seats.filter((s) => s.holder_id === me && !offeredSeats.has(s.seat)).map((s) => s.seat);
  const future = new Date(game.starts_at).getTime() > Date.now();
  const allSeats = pkgSeats.length ? pkgSeats : seats.map((s) => s.seat);
  const otherHolder = seats.find((s) => s.holder_id && s.holder_id !== me)?.holder_id ?? null;
  const others = members.filter((m) => m.userId !== me);
  const ownsAny = seats.some((s) => s.holder_id === me);

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" overlayClassName="bg-black/60 backdrop-blur-sm" className="mx-auto flex h-[88vh] min-h-[75vh] max-w-3xl flex-col gap-0 overflow-hidden rounded-t-2xl bg-background p-0 [&>button:not([data-game-close])]:hidden">
        {photo && <img src={stadiumImageUrl(photo.url, 960)} srcSet={photo.srcSet ?? photoSrcSet(photo.url)} sizes="(min-width: 768px) 850px, 110vw" alt="" aria-hidden fetchPriority="high" className="pointer-events-none absolute inset-0 z-0 h-full w-full scale-110 object-cover blur-[1px] brightness-[0.7]" />}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]" style={{ backgroundImage: panelTint(awayColors, home.colors) }} />
        <SheetClose data-game-close className="absolute right-3 top-3 z-20 grid size-9 cursor-pointer place-items-center rounded-full bg-black/50 text-chalk backdrop-blur-sm transition hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-ring">
          <X className="size-5" />
          <span className="sr-only">Close</span>
        </SheetClose>
        <header className="relative z-10 shrink-0 px-5 pb-3 pt-12 text-center sm:px-7">
          <div className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
              <TeamSide name={game.opponent_name} leagueId={home.leagueId} colors={awayColors} />
              <span className="font-display text-2xl text-chalk/70 sm:text-3xl">@</span>
              <TeamSide name={home.name} leagueId={home.leagueId} colors={home.colors} />
            </div>
            <div className="space-y-1">
              <SheetTitle className="sr-only">{game.opponent_name} at {home.name}</SheetTitle>
              <SheetDescription className="font-mono text-base font-semibold text-chalk sm:text-lg">
                {gameDate(game.starts_at)} · {gameTime(game.starts_at)}
              </SheetDescription>
              {photo?.venue && <p className="text-sm text-chalk/85">{photo.venue}</p>}
              <p className="text-sm text-chalk/70">{groupName}</p>
              {status && <div className="pt-1"><GameStatusPill status={status} /></div>}
              {photo?.credit && (
                <a href={photo.source} target="_blank" rel="noreferrer" className="mx-auto block max-w-full truncate pt-2 text-[10px] text-chalk/50 hover:text-chalk/80">
                  Photo: {photo.credit}{photo.license ? ` (${photo.license})` : ""}{photo.source.includes('commons.wikimedia.org') ? ', Wikimedia Commons' : ''}
                </a>
              )}
            </div>
          </div>
        </header>

        <div className="relative z-10 min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
          {reservedSeats.length > 0 && <p className="text-sm font-semibold text-accent">Seats {reservedSeats.join(", ")} reserved for a trade awaiting exchange confirmation.</p>}
          {game.moved_at && <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">This game moved{game.previous_starts_at ? ` from ${gameDate(game.previous_starts_at)}` : ""}.</p>}

          {posts.filter((p) => p.userId !== me).map((p) => {
            const holder = memberById.get(p.userId);
            return (
              <div key={p.id} className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2.5 sm:flex-row sm:items-center">
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-bold">{holder?.name || "A member"}</span> is open to trades
                  {p.lookingFor ? <>: Looking for {lookingForLabel(p.lookingFor)}</> : ""}
                  {p.note && <span className="block text-muted-foreground">“{p.note}”</span>}
                </p>
                {future && (
                  <Button size="sm" className="shrink-0" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: p.userId, game: game.id, post: p.id } })}>Propose a trade</Button>
                )}
              </div>
            );
          })}

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Seats</h3>
            <div className="grid grid-cols-2 gap-2">
              {allSeats.map((seat) => {
                const h = seats.find((s) => s.seat === seat);
                const m = h?.holder_id ? memberById.get(h.holder_id) : undefined;
                return (
                  <div key={seat} className="flex min-w-0 items-center gap-2 rounded-lg border bg-card/70 px-3 py-2">
                    {h?.holder_id ? <MemberAvatar name={m?.name} avatar={m?.avatar} color={m?.color} size={20} /> : <span className="size-3 shrink-0 rounded-full bg-muted" />}
                    <span className="font-mono text-sm">Seat {seat}</span>
                    <span className="ml-auto truncate text-sm font-semibold">{h?.holder_id ? (h.holder_id === me ? "You" : m?.name ?? "Friend") : "—"}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {canEditPreference && (
            <GamePreferenceControl groupId={groupId} gameId={game.id} gameLabel={`${game.opponent_name} on ${gameDate(game.starts_at)}`} value={preference} />
          )}

          {memberPrefs && others.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Group answers</h3>
              <ul className="divide-y rounded-lg border bg-card/70">
                {others.map((m) => {
                  const p = memberPrefs[m.userId]?.[game.id];
                  return (
                    <li key={m.userId} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                      <MemberAvatar name={m.name} avatar={m.avatar} color={m.color} size={24} />
                      <span className="min-w-0 truncate text-sm font-semibold">{m.name || "Member"}</span>
                      <span className="ml-auto shrink-0">
                        {p === "cant" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-semibold text-destructive"><Ban className="size-3" />Can't go</span>
                        ) : p === "want" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary"><Heart className="size-3 text-accent fill-accent" />Really want</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">No answer</span>
                        )}
                      </span>
                      {future && ownsAny && (
                        <span className="flex shrink-0 gap-1.5">
                          <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: m.userId, game: game.id } })}>Trade to</Button>
                          {mySeats.length > 0 && (
                            <Button size="sm" className="h-8 px-2.5 text-xs" onClick={() => setOfferTo(m)}>Offer it to</Button>
                          )}
                        </span>
                      )}
                      {future && !ownsAny && seats.some((s) => s.holder_id === m.userId) && (
                        <Button size="sm" className="h-8 shrink-0 px-2.5 text-xs" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: m.userId, game: game.id } })}>Ask to swap</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {offers.map((o) => (
            <Button key={o.id} variant="outline" className="h-auto w-full flex-col items-start gap-0.5 whitespace-normal py-2 text-left" onClick={() => navigate({ to: "/offer/$offerId", params: { offerId: o.id } })}>
              <span className="text-xs font-bold uppercase tracking-wide text-accent">Offered · {o.seats.length} seat{o.seats.length > 1 ? "s" : ""}</span>
              <span>{seatLine(pkg, o.seats)}</span>
            </Button>
          ))}
        </div>

        {future && (mySeats.length > 0 || ownsAny || otherHolder) && (
          <footer className="relative z-10 flex shrink-0 gap-2 border-t bg-background/80 px-5 py-3 backdrop-blur-sm sm:px-7">
            {ownsAny && (
              <Button className="h-11 flex-1" onClick={() => setActionsOpen(true)}>{offerOrTradeLabel(status?.mine ? status.kind : null)}</Button>
            )}
            {!ownsAny && otherHolder && (
              <Button className="h-11 flex-1" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: otherHolder, game: game.id } })}>Ask to swap</Button>
            )}
          </footer>
        )}
      </SheetContent>
      {ownsAny && (
        <OfferOrTradeSheet groupId={groupId} game={{ id: game.id, startsAt: game.starts_at, opponent: game.opponent_name }} open={actionsOpen} onOpenChange={setActionsOpen} />
      )}
      <AlertDialog open={!!offerTo} onOpenChange={(o) => !o && !sending && setOfferTo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Offer this game to {offerTo?.name || "this member"}?</AlertDialogTitle>
            <AlertDialogDescription>
              {offerTo?.name || "They"} will be notified right away about {mySeats.length > 1 ? `seats ${mySeats.join(", ")}` : `seat ${mySeats[0] ?? ""}`} for {game.opponent_name} on {gameDate(game.starts_at)}. Nobody else is told.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={sending}
              onClick={async (e) => {
                e.preventDefault();
                if (!offerTo) return;
                setSending(true);
                try {
                  const { id } = await create({ data: { groupId, gameId: game.id, seats: mySeats, priceCents: 0, note: "", claimRule: "award", selection: { innerUserIds: [], groupUserIds: [offerTo.userId], includeOuter: false, innerContactIds: [] } } });
                  await qc.invalidateQueries();
                  toast.success(`Offered to ${offerTo.name || "member"}`);
                  setOfferTo(null);
                  navigate({ to: "/offer/$offerId", params: { offerId: id } });
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Couldn't send the offer");
                } finally {
                  setSending(false);
                }
              }}
            >
              {sending ? "Sending…" : "Yes, offer it"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
}

const PANEL_INK = "11,12,14";

function rgba(hex: string | undefined, alpha: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return `rgba(${PANEL_INK},${alpha})`;
  const n = parseInt(m[1] ?? "", 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/**
 * The panel wash: the away club's color comes in from the left, the home club's
 * from the right, both pulled back with charcoal so the text stays readable.
 * The photo shows through from the first pixel to the last; only the header gets
 * a soft scrim so the two team names keep their contrast.
 */
function panelTint(away: TeamColors | null, home: TeamColors | null) {
  const layers = [
    `linear-gradient(180deg, rgba(${PANEL_INK},0.66) 0%, rgba(${PANEL_INK},0.34) 20%, rgba(${PANEL_INK},0) 42%)`,
    away?.secondary ? `linear-gradient(to right, ${rgba(away.secondary, 0.16)} 0%, rgba(${PANEL_INK},0) 32%)` : "",
    home?.secondary ? `linear-gradient(to left, ${rgba(home.secondary, 0.16)} 0%, rgba(${PANEL_INK},0) 32%)` : "",
    `linear-gradient(105deg, ${rgba(away?.primary, 0.32)} 0%, rgba(${PANEL_INK},0.34) 50%, ${rgba(home?.primary, 0.32)} 100%)`,
    `linear-gradient(180deg, rgba(${PANEL_INK},0.08) 0%, rgba(${PANEL_INK},0.42) 45%, rgba(${PANEL_INK},0.68) 100%)`,
  ];
  return layers.filter(Boolean).join(", ");
}

function TeamSide({ name, leagueId, colors }: { name: string; leagueId: number | null; colors: TeamColors | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <TeamBadge leagueId={leagueId} colors={colors} size={52} className="shrink-0 drop-shadow-lg" />
      <span className="min-w-0 font-display text-2xl leading-tight tracking-tight text-chalk drop-shadow sm:text-4xl">{name}</span>
    </div>
  );
}

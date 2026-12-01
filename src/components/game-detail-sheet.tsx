import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Ban, Heart } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { MemberAvatar } from "@/components/member-avatar";
import { TeamBadge } from "@/components/team-badge";
import { GamePreferenceControl } from "@/components/game-preference-control";
import { getStadiumInteriorPhoto } from "@/lib/stadium-photo.functions";
import { cachedPhotoData, PHOTO_CACHE_MS, stadiumImageUrl } from "@/lib/stadium-photo-cache";
import { gameDate, gameTime } from "@/lib/format";
import type { TeamColors } from "@/lib/team-colors";

type Member = { userId: string; name: string; avatar?: string | null; color: number };
type Pref = "cant" | "want";

export function GameDetailSheet({
  groupId, groupName, game, home, awayColors, seats, pkgSeats, members, memberById, me, offers, reservedSeats,
  preference, memberPrefs, canEditPreference, onClose,
}: {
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
  const fetchPhoto = useServerFn(getStadiumInteriorPhoto);
  const { data: photoData } = useQuery({
    queryKey: ["stadium-interior-photo", home.name],
    queryFn: () => cachedPhotoData(`interior:${home.name}`, () => fetchPhoto({ data: { teamName: home.name } })),
    enabled: !!home.name,
    staleTime: PHOTO_CACHE_MS,
    gcTime: Infinity,
  });
  const photo = photoData?.photo;

  const offeredSeats = new Set([...offers.flatMap((o) => o.seats), ...reservedSeats]);
  const mySeats = seats.filter((s) => s.holder_id === me && !offeredSeats.has(s.seat)).map((s) => s.seat);
  const future = new Date(game.starts_at).getTime() > Date.now();
  const allSeats = pkgSeats.length ? pkgSeats : seats.map((s) => s.seat);
  const otherHolder = seats.find((s) => s.holder_id && s.holder_id !== me)?.holder_id ?? null;
  const others = members.filter((m) => m.userId !== me);
  const ownsAny = seats.some((s) => s.holder_id === me);

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto flex h-[88vh] min-h-[75vh] max-w-3xl flex-col gap-0 overflow-hidden rounded-t-2xl p-0">
        <header className="relative h-56 shrink-0 overflow-hidden bg-linear-to-br from-field to-background sm:h-64">
          {photo && <img src={stadiumImageUrl(photo.url)} alt="" aria-hidden fetchPriority="high" className="absolute inset-0 size-full object-cover" />}
          <div className="absolute inset-0 bg-linear-to-b from-black/40 via-black/30 to-background" />
          <div className="absolute inset-x-0 bottom-0 space-y-3 px-5 pb-4 sm:px-7">
            <div className="flex items-center gap-3 sm:gap-5">
              <TeamSide name={game.opponent_name} leagueId={home.leagueId} colors={awayColors} />
              <span className="font-display text-2xl text-chalk/70">@</span>
              <TeamSide name={home.name} leagueId={home.leagueId} colors={home.colors} />
            </div>
            <div>
              <SheetTitle className="sr-only">{game.opponent_name} at {home.name}</SheetTitle>
              <SheetDescription className="font-mono text-sm text-chalk/90">
                {gameDate(game.starts_at)} · {gameTime(game.starts_at)} · {groupName}
              </SheetDescription>
              {photo && (
                <a href={photo.source} target="_blank" rel="noreferrer" className="mt-1 block truncate text-[10px] text-chalk/60">
                  {photo.venue} · Photo: {photo.credit}{photo.license ? ` (${photo.license})` : ""}, Wikimedia Commons
                </a>
              )}
            </div>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
          {reservedSeats.length > 0 && <p className="text-sm font-semibold text-accent">Seats {reservedSeats.join(", ")} reserved for a trade awaiting exchange confirmation.</p>}
          {game.moved_at && <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">This game moved{game.previous_starts_at ? ` from ${gameDate(game.previous_starts_at)}` : ""}.</p>}

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Seats</h3>
            <div className="grid grid-cols-2 gap-2">
              {allSeats.map((seat) => {
                const h = seats.find((s) => s.seat === seat);
                const m = h?.holder_id ? memberById.get(h.holder_id) : undefined;
                return (
                  <div key={seat} className="flex min-w-0 items-center gap-2 rounded-lg border bg-card px-3 py-2">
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
              <ul className="divide-y rounded-lg border bg-card">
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary"><Heart className="size-3" />Really want</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">No answer</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {offers.map((o) => (
            <Button key={o.id} variant="outline" className="w-full" onClick={() => navigate({ to: "/offer/$offerId", params: { offerId: o.id } })}>
              View offer for seat{o.seats.length > 1 ? "s" : ""} {o.seats.join(", ")}
            </Button>
          ))}
        </div>

        {future && (mySeats.length > 0 || ownsAny || otherHolder) && (
          <footer className="flex shrink-0 gap-2 border-t bg-background/95 px-5 py-3 sm:px-7">
            {mySeats.length > 0 && (
              <Button className="h-11 flex-1" onClick={() => navigate({ to: "/g/$groupId/offer/$gameId", params: { groupId, gameId: game.id } })}>Offer it up</Button>
            )}
            {ownsAny && (
              <Button variant="outline" className="h-11 flex-1" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { game: game.id } })}>Trade it</Button>
            )}
            {!ownsAny && otherHolder && (
              <Button className="h-11 flex-1" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: otherHolder, game: game.id } })}>Request to trade</Button>
            )}
          </footer>
        )}
      </SheetContent>
    </Sheet>
  );
}

function TeamSide({ name, leagueId, colors }: { name: string; leagueId: number | null; colors: TeamColors | null }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
      <TeamBadge leagueId={leagueId} colors={colors} size={48} className="shrink-0 drop-shadow-lg" />
      <span className="min-w-0 font-display text-lg leading-tight text-chalk drop-shadow sm:text-2xl">{name}</span>
    </div>
  );
}

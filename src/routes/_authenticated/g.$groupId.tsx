import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Ban, CalendarDays, Heart, List, TriangleAlert } from "lucide-react";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { MonthCalendar } from "@/components/month-calendar";
import { GroupOverview } from "@/components/group-overview";
import { GroupHero } from "@/components/group-hero";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { awayGamesQuery, groupQuery } from "@/lib/queries";
import { formatMoneySafe, gameDate, gameTime, memberBg } from "@/lib/format";
import { calendarDayChoice, canEditPreferences } from "@/lib/rules";
import { GamePreferenceControl } from "@/components/game-preference-control";
import { GamePreferenceMenu, GamePreferenceStatus } from "@/components/game-preference-menu";

type Search = { game?: string; holder?: string; view?: "list" | "calendar" };

export const Route = createFileRoute("/_authenticated/g/$groupId")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["game"] === "string" ? { game: s["game"] } : {}),
    ...(typeof s["holder"] === "string" ? { holder: s["holder"] } : {}),
    ...(s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Group season — Rowbird" },
      { name: "description", content: "Your group's season: every home game and who holds it." },
      { property: "og:title", content: "Group season — Rowbird" },
      { property: "og:description", content: "Your group's season: every home game and who holds it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupQuery(params.groupId)),
  component: SeasonPage,
});

function SeasonPage() {
  const { groupId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const view = search.view ?? "list";
  const [dayGames, setDayGames] = useState<(typeof data.games)>([]);
  const memberById = useMemo(() => new Map(data.members.map((m) => [m.userId, m])), [data.members]);

  const awayQ = useQuery({ ...awayGamesQuery(groupId), enabled: data.isMember && (search.view ?? "list") === "calendar" });
  const awayCal = (awayQ.data ?? []).map((g) => ({ ...g, starts_at: g.startsAt }));
  const holdingsByGame = useMemo(() => {
    const map = new Map<string, { seat: string; holder_id: string | null }[]>();
    for (const h of data.holdings) {
      const arr = map.get(h.team_game_id) ?? [];
      arr.push(h);
      map.set(h.team_game_id, arr);
    }
    return map;
  }, [data.holdings]);
  const hasAssignments = data.holdings.some((h) => h.holder_id);
  const canEditPrefs = data.isMember && canEditPreferences(data.group.assignStartedAt, hasAssignments);

  const games = data.games.filter((g) => {
    if (!data.isMember && !holdingsByGame.has(g.id)) return false;
    if (!search.holder) return true;
    return (holdingsByGame.get(g.id) ?? []).some((h) => h.holder_id === search.holder);
  });
  const upcoming = games.filter((g) => new Date(g.starts_at).getTime() > Date.now() - 4 * 3600_000);
  const selected = data.games.find((g) => g.id === search.game) ?? null;

  return (
    <AppShell
      back={<GroupBack />}
      hero={<GroupHero group={data.group} isAdmin={data.isAdmin} />}
      lead={<GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />}
      aside={
        <>

      {data.myDuesOwedCents > 0 && (
        <Card className="mb-3 flex items-center gap-3 border-l-4 border-l-accent p-4">
          <TriangleAlert className="size-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <p className="font-semibold">You owe {formatMoneySafe(data.myDuesOwedCents)} in season dues</p>
            <p className="text-sm text-muted-foreground">Pay your group admin. They'll mark it received here.</p>
          </div>
        </Card>
      )}

      {data.isMember && (
        <GroupOverview
          groupId={groupId}
          isAdmin={data.isAdmin}
          me={data.me}
          team={data.group.team?.name ?? null}
          season={data.group.season}
          pkg={data.pkg}
          members={data.members}
          peopleCount={data.group.peopleCount}
          prefDeadline={data.group.prefDeadline}
          assignStartedAt={data.group.assignStartedAt}
          hasAssignments={hasAssignments}
          gameCount={data.games.length}
          assignMethod={data.group.assignMethod}
        />
      )}
        </>
      }
    >

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto font-display text-lg font-bold">Home games</p>
        <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "list" }) })}><List /> List</Button>
        <Button size="sm" variant={view === "calendar" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "calendar" }) })}><CalendarDays /> Calendar</Button>
      </div>

      {data.isMember && data.members.length > 1 && (
        <div className="-mx-4 mb-4 overflow-x-auto px-4">
          <div className="flex w-max gap-1.5">
            <button
              type="button"
              onClick={() => navigate({ search: ({ holder: _omit, ...p }) => p })}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${!search.holder ? "border-foreground bg-foreground text-background" : "bg-card"}`}
            >
              Everyone
            </button>
            {data.members.filter((m) => m.roles.some((r) => r !== "friend")).map((m) => (
              <button
                key={m.userId}
                type="button"
                onClick={() => navigate({ search: (p) => ({ ...p, holder: m.userId }) })}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${search.holder === m.userId ? "border-foreground bg-foreground text-background" : "bg-card"}`}
              >
                <MemberAvatar name={m.name} avatar={m.avatar} color={m.color} size={18} />
                {m.userId === data.me ? "Me" : m.name || "Member"}
              </button>
            ))}
          </div>
        </div>
      )}

      {data.games.length === 0 ? (
        <Empty>
          No games loaded yet.{" "}
          {data.isAdmin ? <Link to="/g/$groupId/setup" params={{ groupId }} className="font-semibold text-primary underline">Load the schedule in Setup</Link> : "Ask an admin to load the schedule."}
        </Empty>
      ) : view === "calendar" ? (
        <MonthCalendar
          games={games}
          onPick={(_day, gs) => {
            const selection = calendarDayChoice(gs);
            if (selection.direct) { const gameId = selection.direct.id; void navigate({ search: (p) => ({ ...p, game: gameId }) }); }
            else setDayGames(selection.choices);
          }}
          contextGames={search.holder ? [] : awayCal}
          renderContext={(day, gs) => (
            <div className="flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-md border border-dashed border-border p-1 text-xs text-muted-foreground" title={gs.map((g) => `Away @ ${g.homeName}`).join(", ")}>
              <span>{day}</span>
              <span className="text-[9px] font-semibold uppercase md:hidden">Away</span>
              {gs.map((g) => (
                <div key={g.starts_at} className="hidden leading-tight md:block">
                  <p className="font-mono text-[10px]">{gameTime(g.starts_at)}</p>
                  <p className="truncate text-[11px]">@ {g.homeName}</p>
                </div>
              ))}
            </div>
          )}
          renderDay={(day, gs) => {
            const g = gs[0];
            if (!g) return null;
            const holders = [...new Set((holdingsByGame.get(g.id) ?? []).map((h) => h.holder_id))];
            const first = holders[0] ? memberById.get(holders[0]) : undefined;
            const names = holders.map((id) => (id === data.me ? "You" : (id && memberById.get(id)?.name) || "Unassigned"));
            const preference = data.myPrefs[g.id];
            return (
              <div
                className={`flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-md p-1 text-xs font-bold ${holders.length && holders[0] ? `${memberBg(first?.color)} text-chalk` : "bg-secondary"}`}
              >
                <span className="flex w-full items-center gap-1">
                  <span>{day}{gs.length > 1 && <span className="ml-1 text-[9px]">· {gs.length} games</span>}</span>
                  {preference === "cant" && <Ban aria-label="You can't go" className="ml-auto size-3 shrink-0" />}
                  {preference === "want" && <Heart aria-label="You really want this game" className="ml-auto size-3 shrink-0" />}
                </span>
                <span className="w-full truncate text-[9px] font-semibold opacity-90 md:hidden">{g.opponent_name.split(" ").slice(-1)[0]}</span>
                <div className="hidden min-w-0 leading-tight md:block">
                  <p className="font-mono text-[10px] opacity-90">{gameTime(g.starts_at)}</p>
                  <p className="truncate text-[11px]">vs {g.opponent_name}</p>
                  <p className="truncate text-[10px] font-semibold opacity-90">{names.length ? names.join(", ") : "Unassigned"}</p>
                </div>
              </div>
            );
          }}
        />
      ) : upcoming.length === 0 ? (
        <Empty>No upcoming games{search.holder ? " for this person" : ""}.</Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {upcoming.map((g) => {
            const hs = holdingsByGame.get(g.id) ?? [];
            const holders = [...new Set(hs.map((h) => h.holder_id))];
            const mine = hs.filter((h) => h.holder_id === data.me).length;
            const offered = data.offers.some((o) => o.team_game_id === g.id);
            const reserved = data.reservations.some((r) => r.team_game_id === g.id);
            return (
              <Card key={g.id} className={`p-3 ${mine ? "border-primary/60" : ""}`}>
                <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => navigate({ search: (p) => ({ ...p, game: g.id }) })}>
                  <DateStub iso={g.starts_at} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">vs {g.opponent_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {gameTime(g.starts_at)}
                      {g.status !== "scheduled" ? ` · ${g.status}` : ""}
                    </p>
                    {g.moved_at && <p className="text-xs font-bold text-accent">Moved{g.previous_starts_at ? ` from ${gameDate(g.previous_starts_at)}` : ""}</p>}
                  </div>
                  <div className="flex min-w-0 shrink-0 flex-col items-end gap-1">
                    {holders.length === 0 ? (
                      <span className="text-xs text-muted-foreground">Unassigned</span>
                    ) : (
                      holders.map((id) => {
                        const m = id ? memberById.get(id) : undefined;
                        return (
                          <span key={id ?? "none"} className={`flex max-w-44 items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-xs font-bold text-background ${id ? memberBg(m?.color) : "bg-muted text-muted-foreground"}`}>
                            {id && <MemberAvatar name={m?.name} avatar={m?.avatar} color={m?.color} size={18} />}
                            <span className="truncate">{id === data.me ? "You" : m?.name ?? "Unassigned"}</span>
                          </span>
                        );
                      })
                    )}
                    {offered && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-foreground">Offered</span>}
                    {reserved && <span className="text-xs font-semibold text-accent">Trade reserved</span>}
                  </div>
                </button>
                {data.isMember && (canEditPrefs || new Date(g.starts_at).getTime() > Date.now()) && (() => {
                  const offeredSeats = new Set([...data.offers.filter((o) => o.team_game_id === g.id).flatMap((o) => o.seats), ...data.reservations.filter((r) => r.team_game_id === g.id).map((r) => r.seat)]);
                  const myFree = hs.filter((h) => h.holder_id === data.me && !offeredSeats.has(h.seat)).map((h) => h.seat);
                  const other = holders.find((id) => id && id !== data.me);
                  const future = new Date(g.starts_at).getTime() > Date.now();
                  const canOffer = future && myFree.length > 0;
                  const canRequest = future && !canOffer && !!other && !reserved;
                  if (!canOffer && !canRequest && !canEditPrefs) return null;
                  return (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2">
                      {canOffer && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => navigate({ to: "/g/$groupId/offer/$gameId", params: { groupId, gameId: g.id } })}>Offer it up</Button>
                          <Button size="sm" variant="ghost" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { game: g.id } })}>Trade it</Button>
                        </>
                      )}
                      {canRequest && other && (
                        <Button size="sm" variant="outline" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: other, game: g.id } })}>Request to trade</Button>
                      )}
                      {canEditPrefs && (
                        <div className="ml-auto flex items-center gap-1">
                          <GamePreferenceStatus value={data.myPrefs[g.id]} />
                          <GamePreferenceMenu
                            groupId={groupId}
                            gameId={g.id}
                            gameLabel={`${g.opponent_name} on ${gameDate(g.starts_at)}`}
                            value={data.myPrefs[g.id]}
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={dayGames.length > 0} onOpenChange={(open) => { if (!open) setDayGames([]); }}>
        <SheetContent side="bottom" className="mx-auto max-w-2xl">
          <SheetHeader><SheetTitle>Games on {dayGames[0] ? gameDate(dayGames[0].starts_at) : "this day"}</SheetTitle><SheetDescription>{dayGames.length} home games</SheetDescription></SheetHeader>
          <div className="flex flex-col gap-2 px-4 pb-6">
            {dayGames.map((game, index) => {
              const holders = [...new Set((holdingsByGame.get(game.id) ?? []).map((h) => h.holder_id))];
              const names = holders.map((id) => id === data.me ? "You" : (id && memberById.get(id)?.name) || "Unassigned");
              return <Button key={game.id} variant="outline" className="h-auto justify-start whitespace-normal p-3 text-left" onClick={() => { setDayGames([]); void navigate({ search: (p) => ({ ...p, game: game.id }) }); }}><DateStub iso={game.starts_at} /><span className="min-w-0"><span className="block font-semibold">Game {index + 1} · vs {game.opponent_name}</span><span className="block text-xs text-muted-foreground">{gameTime(game.starts_at)} · {names.length ? names.join(", ") : "Unassigned"}</span></span></Button>;
            })}
          </div>
        </SheetContent>
      </Sheet>

      {selected && (
        <GameSheet
          key={selected.id}
          groupId={groupId}
          game={selected}
          seats={holdingsByGame.get(selected.id) ?? []}
          pkgSeats={data.pkg.seats}
          memberById={memberById}
          me={data.me}
          offers={data.offers.filter((o) => o.team_game_id === selected.id)}
          reservedSeats={data.reservations.filter((r) => r.team_game_id === selected.id).map((r) => r.seat)}
          preference={data.myPrefs[selected.id]}
          canEditPreference={canEditPrefs}
          onClose={() => navigate({ search: ({ game: _omit, ...p }) => p })}
        />
      )}
    </AppShell>
  );
}

type Member = { userId: string; name: string; avatar?: string | null; color: number };

function GameSheet({
  groupId, game, seats, pkgSeats, memberById, me, offers, reservedSeats, preference, canEditPreference, onClose,
}: {
  groupId: string;
  game: { id: string; starts_at: string; opponent_name: string; moved_at: string | null; previous_starts_at: string | null };
  seats: { seat: string; holder_id: string | null }[];
  pkgSeats: string[];
  memberById: Map<string, Member>;
  me: string;
  offers: { id: string; seats: string[]; holder_id: string }[];
  reservedSeats: string[];
  preference: "cant" | "want" | undefined;
  canEditPreference: boolean;
  onClose: () => void;
}) {
  const offeredSeats = new Set([...offers.flatMap((o) => o.seats), ...reservedSeats]);
  const mySeats = seats.filter((s) => s.holder_id === me && !offeredSeats.has(s.seat)).map((s) => s.seat);
  const future = new Date(game.starts_at).getTime() > Date.now();
  const allSeats = pkgSeats.length ? pkgSeats : seats.map((s) => s.seat);
  const navigate = useNavigate();

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-2xl rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl">vs {game.opponent_name}</SheetTitle>
          <SheetDescription>{gameDate(game.starts_at)} · {gameTime(game.starts_at)}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          {reservedSeats.length > 0 && <p className="text-sm font-semibold text-accent">Seats {reservedSeats.join(", ")} reserved for a trade awaiting exchange confirmation.</p>}
          {game.moved_at && <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">This game moved{game.previous_starts_at ? ` from ${gameDate(game.previous_starts_at)}` : ""}.</p>}
          {canEditPreference && (
            <GamePreferenceControl
              groupId={groupId}
              gameId={game.id}
              gameLabel={`${game.opponent_name} on ${gameDate(game.starts_at)}`}
              value={preference}
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            {allSeats.map((seat) => {
              const h = seats.find((s) => s.seat === seat);
              const m = h?.holder_id ? memberById.get(h.holder_id) : undefined;
              return (
                <div key={seat} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
                  {h?.holder_id ? (
                    <MemberAvatar name={m?.name} avatar={m?.avatar} color={m?.color} size={20} />
                  ) : (
                    <span className="size-3 shrink-0 rounded-full bg-muted" />
                  )}
                  <span className="font-mono text-sm">Seat {seat}</span>
                  <span className="ml-auto truncate text-sm font-semibold">{h?.holder_id ? (h.holder_id === me ? "You" : m?.name ?? "Friend") : "—"}</span>
                </div>
              );
            })}
          </div>
          {offers.map((o) => (
            <Button key={o.id} variant="outline" className="w-full" onClick={() => navigate({ to: "/offer/$offerId", params: { offerId: o.id } })}>
              View offer for seat{o.seats.length > 1 ? "s" : ""} {o.seats.join(", ")}
            </Button>
          ))}
          {future && mySeats.length > 0 && (
            <Button className="h-11 w-full" onClick={() => navigate({ to: "/g/$groupId/offer/$gameId", params: { groupId, gameId: game.id } })}>Can't go? Offer it</Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

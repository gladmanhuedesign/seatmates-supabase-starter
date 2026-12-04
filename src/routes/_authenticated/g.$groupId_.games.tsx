import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Ban, CalendarDays, Heart, List, TriangleAlert } from "lucide-react";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { GroupTabs } from "@/components/group-nav";
import { MonthCalendar } from "@/components/month-calendar";
import { GroupOverview } from "@/components/group-overview";
import { GroupHero } from "@/components/group-hero";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { awayGamesQuery, groupQuery } from "@/lib/queries";
import { formatMoneySafe, gameDate, gameTime, memberBg } from "@/lib/format";
import { calendarDayChoice, canEditPreferences } from "@/lib/rules";
import { GameDetailSheet } from "@/components/game-detail-sheet";
import { colorsFromRow } from "@/lib/team-colors";
import { GamePreferenceMenu, GamePreferenceStatus } from "@/components/game-preference-menu";
import { GameStatusPill, groupGameStatus } from "@/components/game-status-pill";
import { OfferOrTradeSheet, offerOrTradeLabel } from "@/components/offer-or-trade-sheet";
import { gameActionState } from "@/lib/game-status";

type Search = { game?: string; holder?: string; view?: "list" | "calendar"; switch?: "offer" };

export const Route = createFileRoute("/_authenticated/g/$groupId_/games")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["game"] === "string" ? { game: s["game"] } : {}),
    ...(typeof s["holder"] === "string" ? { holder: s["holder"] } : {}),
    ...(s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {}),
    ...(s["switch"] === "offer" ? { switch: "offer" as const } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Games — Rowbird" },
      { name: "description", content: "Your group's season: every home game and who holds it." },
      { property: "og:title", content: "Games — Rowbird" },
      { property: "og:description", content: "Your group's season: every home game and who holds it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupQuery(params.groupId)),
  component: GamesPage,
});

function GamesPage() {
  const { groupId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const view = search.view ?? "list";
  const [dayGames, setDayGames] = useState<(typeof data.games)>([]);
  const [actionGame, setActionGame] = useState<(typeof data.games)[number] | null>(null);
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
  const teamColors = colorsFromRow(data.group.team);
  const selected = data.games.find((g) => g.id === search.game) ?? null;

  return (
    <AppShell
     
      heroSize="short"
      hero={<GroupHero group={data.group} isAdmin={data.isAdmin} compact />}
      lead={<GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} title="Games" />}
    >

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="mr-auto" />
        <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "list" }) })}><List /> List</Button>
        <Button size="sm" variant={view === "calendar" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "calendar" }) })}><CalendarDays /> Calendar</Button>
      </div>

      {data.isMember && (
        <div className="-mx-4 mb-4 overflow-x-auto px-4">
          <div className="flex w-max gap-1.5">
            <button
              type="button"
              onClick={() => navigate({ search: ({ holder: _omit, ...p }) => p })}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${!search.holder ? "border-foreground bg-foreground text-background" : "bg-card"}`}
            >
              Everyone
            </button>
            <button
              type="button"
              onClick={() => navigate({ search: (p) => ({ ...p, holder: data.me }) })}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${search.holder === data.me ? "border-foreground bg-foreground text-background" : "bg-card"}`}
            >
              Mine
            </button>
            {data.members.filter((m) => m.userId !== data.me && m.roles.some((r) => r !== "friend")).map((m) => (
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
            const isMine = holders.includes(data.me);
            return (
              <div
                className={`flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-md border border-l-4 bg-card p-1 text-xs font-bold transition hover:bg-secondary ${isMine ? "" : "border-l-border"}`}
                style={isMine && teamColors ? { borderLeftColor: teamColors.primary, backgroundImage: `linear-gradient(135deg, ${teamColors.primary}40, transparent 75%)` } : undefined}
              >
                <span className="flex w-full items-center gap-1">
                  <span>{day}{gs.length > 1 && <span className="ml-1 text-[9px] text-muted-foreground">· {gs.length} games</span>}</span>
                  {preference === "cant" && <Ban aria-label="You can't go" className="ml-auto size-3 shrink-0 text-destructive" />}
                  {preference === "want" && <Heart aria-label="You really want this game" className="ml-auto size-3 shrink-0 text-primary" />}
                </span>
                <span className="w-full truncate text-[9px] font-semibold text-muted-foreground md:hidden">{g.opponent_name.split(" ").slice(-1)[0]}</span>
                {first && <span className={`size-1.5 rounded-full md:hidden ${memberBg(first.color)}`} />}
                <div className="hidden min-w-0 leading-tight md:block">
                  <p className="font-mono text-[10px] text-muted-foreground">{gameTime(g.starts_at)}</p>
                  <p className="truncate text-[11px]">vs {g.opponent_name}</p>
                  {(() => { const st = groupGameStatus(data, g.id); return st ? <div className="mt-0.5"><GameStatusPill status={st} compact /></div> : null; })()}
                  <span className={`mt-1 inline-block max-w-full truncate rounded-full px-1.5 py-px text-[10px] font-semibold ${holders[0] ? `${memberBg(first?.color)} text-chalk` : "bg-secondary text-muted-foreground"}`}>{names.length ? names.join(", ") : "Unassigned"}</span>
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
              <Card
                key={g.id}
                className={`flex flex-col gap-2 border-l-4 p-3 sm:flex-row sm:items-center sm:gap-3 ${mine ? "" : "border-l-border opacity-90"}`}
                style={mine && teamColors ? { borderLeftColor: teamColors.primary, backgroundImage: `linear-gradient(90deg, ${teamColors.primary}33, transparent 60%)` } : undefined}
              >
                <button type="button" className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left" onClick={() => navigate({ search: (p) => ({ ...p, game: g.id }) })}>
                  <DateStub iso={g.starts_at} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{data.group.team?.name ? `${data.group.team.name} vs ` : "vs "}{g.opponent_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {gameTime(g.starts_at)}
                      {g.status !== "scheduled" ? ` · ${g.status}` : ""}
                    </p>
                    {(() => { const st = groupGameStatus(data, g.id); const pill = st ? <GameStatusPill status={st} /> : offered ? <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-foreground">Offered</span> : null; return pill || reserved ? <div className="mt-1.5 flex flex-wrap items-center gap-2">{pill}{reserved && <span className="text-xs font-semibold text-accent">Trade reserved</span>}</div> : null; })()}
                    {g.moved_at && <p className="text-xs font-bold text-accent">Moved{g.previous_starts_at ? ` from ${gameDate(g.previous_starts_at)}` : ""}</p>}
                  </div>
                </button>
                  <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-1 sm:order-2 sm:flex-col sm:items-end">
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
                  </div>
                {data.isMember && (canEditPrefs || new Date(g.starts_at).getTime() > Date.now()) && (() => {
                  const offeredSeats = new Set([...data.offers.filter((o) => o.team_game_id === g.id).flatMap((o) => o.seats), ...data.reservations.filter((r) => r.team_game_id === g.id).map((r) => r.seat)]);
                  const myFree = hs.filter((h) => h.holder_id === data.me && !offeredSeats.has(h.seat)).map((h) => h.seat);
                  const other = holders.find((id) => id && id !== data.me);
                  const future = new Date(g.starts_at).getTime() > Date.now();
                  const canOffer = future && (myFree.length > 0 || mine > 0);
                  const canRequest = future && !canOffer && !!other && !reserved;
                  if (!canOffer && !canRequest && !canEditPrefs) return null;
                  return (
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:contents">
                      {canOffer && (
                        <Button size="sm" onClick={() => setActionGame(g)}>{offerOrTradeLabel(gameActionState({ gameId: g.id, holderId: data.me, offers: data.offers, posts: data.posts, swaps: data.swaps }))}</Button>
                      )}
                      {canRequest && other && (
                        <Button size="sm" variant="outline" onClick={() => navigate({ to: "/g/$groupId/trades/new", params: { groupId }, search: { to: other, game: g.id } })}>Ask to swap</Button>
                      )}
                      {canEditPrefs && (
                        <div className="ml-auto flex items-center gap-1 sm:order-3 sm:ml-0">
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

      {actionGame && (
        <OfferOrTradeSheet groupId={groupId} game={{ id: actionGame.id, startsAt: actionGame.starts_at, opponent: actionGame.opponent_name }} open onOpenChange={(o) => { if (!o) setActionGame(null); }} />
      )}
      {selected && search.switch && (
        <OfferOrTradeSheet groupId={groupId} game={{ id: selected.id, startsAt: selected.starts_at, opponent: selected.opponent_name }} open startWith={search.switch} onOpenChange={(o) => { if (!o) void navigate({ search: ({ switch: _s, ...p }) => p }); }} />
      )}
      {selected && !search.switch && (
        <GameDetailSheet
          key={selected.id}
          groupId={groupId}
          groupName={data.group.name}
          game={selected}
          home={{ name: data.group.team?.name ?? "", leagueId: data.group.team?.league_id ?? null, colors: colorsFromRow(data.group.team) }}
          awayColors={data.opponentColors[selected.opponent_name] ?? null}
          seats={holdingsByGame.get(selected.id) ?? []}
          pkgSeats={data.pkg.seats}
      pkg={data.pkg}
          members={data.members}
          memberById={memberById}
          me={data.me}
          offers={data.offers.filter((o) => o.team_game_id === selected.id)}
          reservedSeats={data.reservations.filter((r) => r.team_game_id === selected.id).map((r) => r.seat)}
          preference={data.myPrefs[selected.id]}
          memberPrefs={data.memberPrefs}
          canEditPreference={canEditPrefs}
          status={groupGameStatus(data, selected.id)}
          posts={data.posts.filter((p) => p.gameId === selected.id)}
          onClose={() => navigate({ search: ({ game: _omit, ...p }) => p })}
        />
      )}
    </AppShell>
  );
}

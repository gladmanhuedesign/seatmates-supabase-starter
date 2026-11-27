import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { OfferDialog } from "@/components/offer-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { groupQuery } from "@/lib/queries";
import { gameDate, gameTime, memberBg } from "@/lib/format";

type Search = { game?: string; holder?: string; view?: "list" | "calendar" };

export const Route = createFileRoute("/_authenticated/g/$groupId")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["game"] === "string" ? { game: s["game"] } : {}),
    ...(typeof s["holder"] === "string" ? { holder: s["holder"] } : {}),
    ...(s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Season — Rowbird" },
      { name: "description", content: "Your group's season: every home game and who holds it." },
      { property: "og:title", content: "Season — Rowbird" },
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
  const memberById = useMemo(() => new Map(data.members.map((m) => [m.userId, m])), [data.members]);

  const holdingsByGame = useMemo(() => {
    const map = new Map<string, { seat: string; holder_id: string | null }[]>();
    for (const h of data.holdings) {
      const arr = map.get(h.team_game_id) ?? [];
      arr.push(h);
      map.set(h.team_game_id, arr);
    }
    return map;
  }, [data.holdings]);

  const games = data.games.filter((g) => {
    if (!data.isMember && !holdingsByGame.has(g.id)) return false;
    if (!search.holder) return true;
    return (holdingsByGame.get(g.id) ?? []).some((h) => h.holder_id === search.holder);
  });
  const upcoming = games.filter((g) => new Date(g.starts_at).getTime() > Date.now() - 4 * 3600_000);
  const selected = data.games.find((g) => g.id === search.game) ?? null;

  return (
    <AppShell title={data.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />

      {data.isMember && !data.group.assignStartedAt && !data.members.find((m) => m.userId === data.me)?.submittedAt && (
        <Card className="mb-4 p-3">
          <p className="font-semibold">Which games can you make it to?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            <Link to="/g/$groupId/prefs" params={{ groupId }} className="font-semibold text-primary underline">
              Say which you can't go to and which you really want
            </Link>{" "}
            before games get handed out.
          </p>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">
          {data.group.team?.name ?? "No team"} · {data.group.season}
          {data.pkg.section ? ` · Sec ${data.pkg.section}, Row ${data.pkg.row}` : ""}
        </p>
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
                <span className={`size-2.5 rounded-full ${memberBg(m.color)}`} />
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
        <MonthCalendar games={games} holdingsByGame={holdingsByGame} memberById={memberById} onPick={(id) => navigate({ search: (p) => ({ ...p, game: id }) })} />
      ) : upcoming.length === 0 ? (
        <Empty>No upcoming games{search.holder ? " for this person" : ""}.</Empty>
      ) : (
        <div className="space-y-2">
          {upcoming.map((g) => {
            const hs = holdingsByGame.get(g.id) ?? [];
            const holders = [...new Set(hs.map((h) => h.holder_id))];
            const mine = hs.filter((h) => h.holder_id === data.me).length;
            const offered = data.offers.some((o) => o.team_game_id === g.id);
            return (
              <button key={g.id} type="button" className="block w-full text-left" onClick={() => navigate({ search: (p) => ({ ...p, game: g.id }) })}>
                <Card className={`flex items-center gap-3 p-3 ${mine ? "border-primary/60" : ""}`}>
                  <DateStub iso={g.starts_at} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">vs {g.opponent_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {gameTime(g.starts_at)}
                      {g.status !== "scheduled" ? ` · ${g.status}` : ""}
                    </p>
                    {g.moved_at && <p className="text-xs font-bold text-accent">Moved{g.previous_starts_at ? ` from ${gameDate(g.previous_starts_at)}` : ""}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <div className="flex -space-x-1">
                      {holders.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Unassigned</span>
                      ) : (
                        holders.map((id) => {
                          const m = id ? memberById.get(id) : undefined;
                          return <span key={id ?? "none"} title={m?.name} className={`size-4 rounded-full ring-2 ring-card ${id ? memberBg(m?.color) : "bg-muted"}`} />;
                        })
                      )}
                    </div>
                    {offered && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-foreground">Offered</span>}
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      )}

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
          onClose={() => navigate({ search: ({ game: _omit, ...p }) => p })}
        />
      )}
    </AppShell>
  );
}

type Member = { userId: string; name: string; color: number };

function GameSheet({
  groupId, game, seats, pkgSeats, memberById, me, offers, onClose,
}: {
  groupId: string;
  game: { id: string; starts_at: string; opponent_name: string; moved_at: string | null; previous_starts_at: string | null };
  seats: { seat: string; holder_id: string | null }[];
  pkgSeats: string[];
  memberById: Map<string, Member>;
  me: string;
  offers: { id: string; seats: string[]; holder_id: string }[];
  onClose: () => void;
}) {
  const [offerOpen, setOfferOpen] = useState(false);
  const offeredSeats = new Set(offers.flatMap((o) => o.seats));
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
          {game.moved_at && <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">This game moved{game.previous_starts_at ? ` from ${gameDate(game.previous_starts_at)}` : ""}.</p>}
          <div className="grid grid-cols-2 gap-2">
            {allSeats.map((seat) => {
              const h = seats.find((s) => s.seat === seat);
              const m = h?.holder_id ? memberById.get(h.holder_id) : undefined;
              return (
                <div key={seat} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
                  <span className={`size-3 rounded-full ${h?.holder_id ? memberBg(m?.color) : "bg-muted"}`} />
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
            <Button className="h-11 w-full" onClick={() => setOfferOpen(true)}>Can't go? Offer it</Button>
          )}
        </div>
        {offerOpen && <OfferDialog open={offerOpen} onOpenChange={setOfferOpen} groupId={groupId} game={game} mySeats={mySeats} />}
      </SheetContent>
    </Sheet>
  );
}

function MonthCalendar({
  games, holdingsByGame, memberById, onPick,
}: {
  games: { id: string; starts_at: string; opponent_name: string }[];
  holdingsByGame: Map<string, { seat: string; holder_id: string | null }[]>;
  memberById: Map<string, Member>;
  onPick: (id: string) => void;
}) {
  const firstUpcoming = games.find((g) => new Date(g.starts_at).getTime() > Date.now()) ?? games[0];
  const start = firstUpcoming ? new Date(firstUpcoming.starts_at) : new Date();
  const [cursor, setCursor] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const lead = cursor.getDay();
  const byDay = new Map<number, typeof games>();
  for (const g of games) {
    const d = new Date(g.starts_at);
    if (d.getFullYear() === cursor.getFullYear() && d.getMonth() === cursor.getMonth()) {
      byDay.set(d.getDate(), [...(byDay.get(d.getDate()) ?? []), g]);
    }
  }
  return (
    <Card className="p-3">
      <div className="mb-3 flex items-center justify-between">
        <Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft /></Button>
        <p className="font-display text-lg font-bold">{cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
        <Button size="icon" variant="ghost" aria-label="Next month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight /></Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-muted-foreground">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }).map((_, i) => <div key={`l${i}`} />)}
        {Array.from({ length: days }).map((_, i) => {
          const day = i + 1;
          const gs = byDay.get(day) ?? [];
          const g = gs[0];
          if (!g) return <div key={day} className="aspect-square rounded-md p-1 text-xs text-muted-foreground">{day}</div>;
          const holders = [...new Set((holdingsByGame.get(g.id) ?? []).map((h) => h.holder_id))];
          const first = holders[0] ? memberById.get(holders[0]) : undefined;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onPick(g.id)}
              aria-label={`${day}: vs ${g.opponent_name}`}
              className={`flex aspect-square flex-col items-start justify-between rounded-md p-1 text-left text-xs font-bold ${holders.length && holders[0] ? `${memberBg(first?.color)} text-chalk` : "bg-secondary"}`}
            >
              <span>{day}</span>
              <span className="w-full truncate text-[9px] font-semibold opacity-90">{g.opponent_name.split(" ").slice(-1)[0]}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

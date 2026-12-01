import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, List } from "lucide-react";
import { MonthCalendar } from "@/components/month-calendar";
import { Button } from "@/components/ui/button";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { groupQuery, homeQuery } from "@/lib/queries";
import { gameDate, gameTime } from "@/lib/format";
import { useState } from "react";
import { GroupGameSheet } from "@/components/group-game-sheet";
import { TeamBadge } from "@/components/team-badge";
import { badgeInk, type TeamColors } from "@/lib/team-colors";

const teamFill = (c: TeamColors | null) => (c ? { backgroundColor: c.primary, color: badgeInk(c), borderBottom: `3px solid ${c.secondary}` } : undefined);
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type Search = { view?: "list" | "calendar" };

export const Route = createFileRoute("/_authenticated/tickets")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => (s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {}),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "My tickets — Rowbird" },
      { name: "description", content: "Every game you hold, next game first." },
      { property: "og:title", content: "My tickets — Rowbird" },
      { property: "og:description", content: "Every game you hold, next game first." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery()),
  component: TicketsPage,
});

function TicketsPage() {
  const { data } = useSuspenseQuery(homeQuery());
  const inProgress = data.tasks;
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = search.view ?? "list";
  const calGames = data.myGames.map((g) => ({ ...g, id: `${g.groupId}-${g.gameId}`, starts_at: g.startsAt, opponent_name: g.opponent }));
  const [picked, setPicked] = useState<typeof calGames | null>(null);
  const qc = useQueryClient();
  const warmGroup = (groupId: string) => void qc.prefetchQuery(groupQuery(groupId));
  const [openGame, setOpenGame] = useState<{ groupId: string; gameId: string } | null>(null);
  return (
    <AppShell title="My tickets">
      {inProgress.length > 0 && (
        <Section title="Handoffs in progress">
          <div className="flex flex-col gap-2.5">
            {inProgress.map((t) => (
              <Link key={t.id} to="/offer/$offerId" params={{ offerId: t.offerId }}>
                <Card className="flex items-center gap-3 p-3">
                  <DateStub iso={t.startsAt} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">vs {t.opponent}</p>
                    <p className="text-sm text-muted-foreground">{t.need ?? "Waiting on the other person"}</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      )}
      <Section title="Upcoming">
        <div className="mb-3 flex gap-2">
          <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => navigate({ search: { view: "list" } })}><List /> List</Button>
          <Button size="sm" variant={view === "calendar" ? "default" : "outline"} onClick={() => navigate({ search: { view: "calendar" } })}><CalendarDays /> Calendar</Button>
        </div>
        {data.myGames.length === 0 ? (
          <Empty>You don't hold any upcoming games.</Empty>
        ) : view === "calendar" ? (
          <MonthCalendar
            games={calGames}
            onPick={(_day, gs) => setPicked(gs)}
            renderDay={(day, gs) => (
              <div className={`flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-md p-1 text-xs font-bold ${gs[0]?.homeColors ? "" : "bg-primary text-primary-foreground"}`} style={teamFill(gs[0]?.homeColors ?? null)}>
                <span>{day}</span>
                <div className="flex flex-wrap gap-0.5 md:hidden">
                  {gs.map((g) => <TeamBadge key={g.id} leagueId={g.leagueId} colors={g.awayColors ?? g.homeColors} size={16} />)}
                </div>
                {gs.map((g) => (
                  <div key={g.id} className="hidden min-w-0 rounded bg-background/15 p-1 leading-tight md:block">
                    <p className="font-mono text-[10px] opacity-90">{gameTime(g.startsAt)}</p>
                    <p className="truncate text-[11px]">{g.opponent} @</p>
                    <p className="truncate text-[11px]">{g.homeName || "Home"}</p>
                    <p className="truncate text-[10px] font-semibold opacity-80">{g.groupName}</p>
                  </div>
                ))}
              </div>
            )}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {data.myGames.map((g, i) => (
              <button type="button" key={`${g.groupId}-${g.gameId}`} className="block w-full cursor-pointer text-left" onPointerEnter={() => warmGroup(g.groupId)} onFocus={() => warmGroup(g.groupId)} onTouchStart={() => warmGroup(g.groupId)} onClick={() => setOpenGame({ groupId: g.groupId, gameId: g.gameId })}>
                <Card className={`flex items-center gap-3 border-l-4 p-3 ${i === 0 ? "border-primary" : ""}`} style={g.homeColors ? { borderLeftColor: g.homeColors.primary, backgroundImage: `linear-gradient(90deg, ${g.homeColors.primary}33, transparent 60%)` } : undefined}>
                  <TeamBadge leagueId={g.leagueId} colors={g.homeColors} size={28} className="shrink-0" />
                  <DateStub iso={g.startsAt} />
                  <div className="min-w-0 flex-1">
                    {i === 0 && <p className="text-xs font-bold uppercase tracking-widest text-primary">Next up</p>}
                    <p className="truncate font-semibold">vs {g.opponent}</p>
                    <p className="text-sm text-muted-foreground">{gameTime(g.startsAt)} · Seat{g.seats.length > 1 ? "s" : ""} {g.seats.join(", ")}</p>
                    {g.moved && <p className="text-xs font-bold text-accent">Game moved</p>}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </button>
            ))}
          </div>
        )}
      </Section>
      <Sheet open={!!picked} onOpenChange={(o) => !o && setPicked(null)}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{picked?.[0] ? gameDate(picked[0].startsAt) : ""}</SheetTitle>
            <SheetDescription>Your tickets for this day</SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-6">
            {picked?.map((g) => (
              <Card key={g.id} className="space-y-3 border-l-4 p-4" style={g.homeColors ? { borderLeftColor: g.homeColors.primary } : undefined}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
                  <TeamBadge leagueId={g.leagueId} colors={g.awayColors} size={32} />
                  <p className="truncate font-semibold">{g.opponent} <span className="text-muted-foreground">· Away</span></p>
                  <TeamBadge leagueId={g.leagueId} colors={g.homeColors} size={32} />
                  <p className="truncate font-semibold">{g.homeName || "Home team"} <span className="text-muted-foreground">· Home</span></p>
                </div>
                <div className="text-sm text-muted-foreground">
                  <p>{gameTime(g.startsAt)}</p>
                  <p>{g.groupName} · Seat{g.seats.length > 1 ? "s" : ""} {g.seats.join(", ")}</p>
                  {g.moved && <p className="font-bold text-accent">Game moved</p>}
                </div>
                <Button size="sm" className="w-full" onClick={() => { setPicked(null); setOpenGame({ groupId: g.groupId, gameId: g.gameId }); }}>Open game</Button>
              </Card>
            ))}
          </div>
        </SheetContent>
      </Sheet>
      {openGame && <GroupGameSheet groupId={openGame.groupId} gameId={openGame.gameId} onClose={() => setOpenGame(null)} />}
    </AppShell>
  );
}

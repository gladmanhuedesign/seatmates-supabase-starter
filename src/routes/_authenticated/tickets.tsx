import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, List } from "lucide-react";
import { MonthCalendar } from "@/components/month-calendar";
import { Button } from "@/components/ui/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { homeQuery } from "@/lib/queries";
import { gameTime } from "@/lib/format";

type Search = { view?: "list" | "calendar" };

export const Route = createFileRoute("/_authenticated/tickets")({
  validateSearch: (s: Record<string, unknown>): Search => (s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {}),
  head: () => ({
    meta: [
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
  return (
    <AppShell title="My tickets">
      {inProgress.length > 0 && (
        <Section title="Handoffs in progress">
          <div className="space-y-2">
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
            onPick={(_day, gs) => {
              const g = gs[0];
              if (g) navigate({ to: "/g/$groupId", params: { groupId: g.groupId }, search: { game: g.gameId } });
            }}
            renderDay={(day, gs) => (
              <div className="flex h-full w-full flex-col items-start justify-between rounded-md bg-primary p-1 text-xs font-bold text-primary-foreground">
                <span>{day}</span>
                <span className="w-full truncate text-[9px] font-semibold opacity-90">{gs.map((g) => g.opponent.split(" ").slice(-1)[0]).join(", ")}</span>
              </div>
            )}
          />
        ) : (
          <div className="space-y-2">
            {data.myGames.map((g, i) => (
              <Link key={`${g.groupId}-${g.gameId}`} to="/g/$groupId" params={{ groupId: g.groupId }} search={{ game: g.gameId }}>
                <Card className={`flex items-center gap-3 p-3 ${i === 0 ? "border-primary" : ""}`}>
                  <DateStub iso={g.startsAt} />
                  <div className="min-w-0 flex-1">
                    {i === 0 && <p className="text-xs font-bold uppercase tracking-widest text-primary">Next up</p>}
                    <p className="truncate font-semibold">vs {g.opponent}</p>
                    <p className="text-sm text-muted-foreground">{gameTime(g.startsAt)} · Seat{g.seats.length > 1 ? "s" : ""} {g.seats.join(", ")}</p>
                    {g.moved && <p className="text-xs font-bold text-accent">Game moved</p>}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        )}
      </Section>
    </AppShell>
  );
}

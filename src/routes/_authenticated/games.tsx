import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CalendarDays, List } from "lucide-react";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { MonthCalendar } from "@/components/month-calendar";
import { GroupGameSheet } from "@/components/group-game-sheet";
import { TeamBadge } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { groupQuery, groupsQuery } from "@/lib/queries";
import { gameTime, memberBg } from "@/lib/format";

type Search = { mine?: boolean; view?: "list" | "calendar" };

/** Every group's games in one list or calendar, with a Mine filter. */
export const Route = createFileRoute("/_authenticated/games")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s["mine"] === true || s["mine"] === "1" || s["mine"] === 1 ? { mine: true } : {}),
    ...(s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "All games — Rowbird" },
      { name: "description", content: "Every game across all your groups." },
      { property: "og:title", content: "All games — Rowbird" },
      { property: "og:description", content: "Every game across all your groups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const groups = await context.queryClient.ensureQueryData(groupsQuery());
    const members = groups.filter((g) => g.roles.some((r) => r !== "friend"));
    if (members.length === 1 && members[0]) throw redirect({ to: "/g/$groupId/games", params: { groupId: members[0].id } });
  },
  component: AllGamesPage,
});

type Row = {
  key: string; id: string; groupId: string; groupName: string; team: string; leagueId: number | null;
  colors: Parameters<typeof TeamBadge>[0]["colors"]; starts_at: string; opponent_name: string; status: string;
  holders: { id: string; name: string; color: number | undefined; me: boolean }[];
};

function AllGamesPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = search.view ?? "list";
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const memberGroups = groups.filter((g) => g.roles.some((r) => r !== "friend"));
  const results = useQueries({ queries: memberGroups.map((g) => groupQuery(g.id)) });
  const loading = results.some((r) => r.isPending);
  const [open, setOpen] = useState<{ groupId: string; gameId: string } | null>(null);

  const rows = useMemo(() => {
    const out: Row[] = [];
    results.forEach((r, i) => {
      const g = memberGroups[i];
      const d = r.data;
      if (!g || !d) return;
      const byId = new Map(d.members.map((m) => [m.userId, m]));
      for (const game of d.games) {
        const ids = [...new Set(d.holdings.filter((h) => h.team_game_id === game.id && h.holder_id).map((h) => h.holder_id as string))];
        out.push({
          key: `${g.id}:${game.id}`, id: game.id, groupId: g.id, groupName: g.name, team: g.team ?? "", leagueId: g.leagueId, colors: g.colors,
          starts_at: game.starts_at, opponent_name: game.opponent_name, status: game.status,
          holders: ids.map((id) => ({ id, name: id === d.me ? "You" : byId.get(id)?.name || "Member", color: byId.get(id)?.color, me: id === d.me })),
        });
      }
    });
    return out.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results.map((r) => r.dataUpdatedAt).join(",")]);

  const shown = search.mine ? rows.filter((r) => r.holders.some((h) => h.me)) : rows;
  const cutoff = Date.now() - 4 * 3600 * 1000;
  const upcoming = shown.filter((r) => new Date(r.starts_at).getTime() > cutoff);
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm font-semibold ${on ? "border-foreground bg-foreground text-background" : "bg-card"}`;

  return (
    <AppShell>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-2xl font-extrabold">All games</h1>
        <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "list" }) })}><List /> List</Button>
        <Button size="sm" variant={view === "calendar" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "calendar" }) })}><CalendarDays /> Calendar</Button>
      </div>
      <div className="mb-4 flex gap-1.5">
        <button type="button" className={chip(!search.mine)} onClick={() => navigate({ search: ({ mine: _m, ...p }) => p })}>Everyone</button>
        <button type="button" className={chip(!!search.mine)} onClick={() => navigate({ search: (p) => ({ ...p, mine: true }) })}>Mine</button>
      </div>

      {loading && rows.length === 0 ? (
        <Empty>Loading games…</Empty>
      ) : view === "calendar" ? (
        <MonthCalendar
          games={shown}
          onPick={(_day, gs) => { const g = gs[0]; if (g) setOpen({ groupId: g.groupId, gameId: g.id }); }}
          renderDay={(day, gs) => (
            <div className="flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-md bg-secondary p-1 text-xs font-bold">
              <span>{day}{gs.length > 1 && <span className="ml-1 text-[9px]">· {gs.length} games</span>}</span>
              {gs.slice(0, 2).map((g) => (
                <div key={g.key} className="hidden min-w-0 leading-tight md:block">
                  <p className="font-mono text-[10px] opacity-90">{gameTime(g.starts_at)}</p>
                  <p className="truncate text-[11px]">{g.team.split(" ").slice(-1)[0]} vs {g.opponent_name.split(" ").slice(-1)[0]}</p>
                  <p className="truncate text-[10px] font-semibold opacity-80">{g.holders.map((h) => h.name).join(", ") || "Unassigned"}</p>
                </div>
              ))}
            </div>
          )}
        />
      ) : upcoming.length === 0 ? (
        <Empty>No upcoming games{search.mine ? " that you hold" : ""}.</Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {upcoming.map((g) => (
            <Card key={g.key} className={`p-3 ${g.holders.some((h) => h.me) ? "border-primary/60" : ""}`}>
              <button type="button" className="flex w-full cursor-pointer items-center gap-3 text-left" onClick={() => setOpen({ groupId: g.groupId, gameId: g.id })}>
                <DateStub iso={g.starts_at} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-semibold">
                    <TeamBadge leagueId={g.leagueId} colors={g.colors} size={18} className="shrink-0" />
                    <span className="truncate">{g.team} vs {g.opponent_name}</span>
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{gameTime(g.starts_at)} · {g.groupName}{g.status !== "scheduled" ? ` · ${g.status}` : ""}</p>
                </div>
                <div className="flex min-w-0 shrink-0 flex-col items-end gap-1">
                  {g.holders.length === 0 ? <span className="text-xs text-muted-foreground">Unassigned</span> : g.holders.map((h) => (
                    <span key={h.id} className={`max-w-32 truncate rounded-full px-2 py-0.5 text-xs font-bold text-chalk ${memberBg(h.color)}`}>{h.name}</span>
                  ))}
                </div>
              </button>
            </Card>
          ))}
        </div>
      )}
      {open && <GroupGameSheet groupId={open.groupId} gameId={open.gameId} onClose={() => setOpen(null)} />}
    </AppShell>
  );
}

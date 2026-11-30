import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { groupQuery } from "@/lib/queries";
import { filterDraftGames, monthKeyOf, shareTotal } from "@/lib/draft-view";
import { getDraft, pickGame, startDraft } from "@/lib/groups.functions";
import { errMsg, gameDate, gameTime, memberBg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/draft")({
  head: () => ({
    meta: [
      { title: "Live draft — Rowbird" },
      { name: "description", content: "Pick games together, taking turns." },
      { property: "og:title", content: "Live draft — Rowbird" },
      { property: "og:description", content: "Pick games together, taking turns." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupQuery(params.groupId)),
  component: DraftPage,
});

function DraftPage() {
  const { groupId } = Route.useParams();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const fetchDraft = useServerFn(getDraft);
  const begin = useServerFn(startDraft);
  const pick = useServerFn(pickGame);
  const [busy, setBusy] = useState(false);

  const draft = useQuery({
    queryKey: ["draft", groupId],
    queryFn: () => fetchDraft({ data: { groupId } }),
    refetchInterval: 3000,
  });

  const d = draft.data?.draft ?? null;
  const scheduled = draft.data?.scheduledAt ?? data.group.draftScheduledAt;
  const startError = draft.data?.startError ?? data.group.draftStartError;
  const memberById = new Map(data.members.map((m) => [m.userId, m]));
  const colorOf = (userId: string) => memberById.get(userId)?.color ?? 0;
  const nameOf = (userId: string) => memberById.get(userId)?.name || "Member";

  async function onStart() {
    if (!confirm("This clears the current split for your plan's games and starts the draft. Continue?")) return;
    setBusy(true);
    try {
      const r = await begin({ data: { groupId } });
      await qc.invalidateQueries({ queryKey: ["draft", groupId] });
      await qc.invalidateQueries({ queryKey: ["group", groupId] });
      toast.success(`Draft started · ${r.picks} picks`);
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  }

  async function onPick(gameId: string) {
    const answer = pickerPrefs[gameId];
    if (answer === "cant" && !confirm("You marked \"can't go\" for this game. Pick it anyway?")) return;
    setBusy(true);
    try {
      const r = await pick({ data: { groupId, gameId } });
      await qc.invalidateQueries({ queryKey: ["draft", groupId] });
      await qc.invalidateQueries({ queryKey: ["group", groupId] });
      if (r.done) toast.success("Draft complete");
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  }

  const pickerId = d?.currentUserId ?? null;
  const pickerPrefs = !pickerId ? {} : pickerId === data.me ? data.myPrefs : data.memberPrefs?.[pickerId] ?? {};

  if (draft.isLoading || !d) return (
    <AppShell title={data.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />

      {draft.isLoading || !d ? (
        draft.isLoading ? <p className="text-sm text-muted-foreground">Loading the draft…</p> : (
        <Card className="space-y-3 p-4">
          <div>
            <p className="font-semibold">{scheduled ? "Draft scheduled" : "No draft yet"}</p>
            {scheduled && <p className="mt-1 font-mono text-sm text-primary">{new Date(scheduled).toLocaleString()}</p>}
            {startError && <p className="mt-1 text-sm text-accent">{startError}</p>}
            <p className="text-sm text-muted-foreground">
              Everyone picks in one sitting, taking turns. Bigger shares pick more often, and the order flips each round.
            </p>
          </div>
          {data.isAdmin ? (
            <>
              {!data.group.assignStartedAt && (
                <p className="text-sm text-muted-foreground">
                  Answers are still open — starting the draft locks them.{" "}
                  <Link to="/g/$groupId/prefs" params={{ groupId }} className="font-semibold text-primary underline">
                    See who's done
                  </Link>
                  .
                </p>
              )}
              {!scheduled && <Button className="w-full" onClick={onStart} disabled={busy}>{busy ? "Starting…" : "Start live draft"}</Button>}
              <Button asChild variant="outline" className="w-full"><Link to="/g/$groupId/setup" params={{ groupId }}>Change draft time</Link></Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{scheduled ? "Waiting for the scheduled start and completed season setup." : "An admin needs to schedule or start it."}</p>
          )}
        </Card>
        )
      ) : null}
    </AppShell>
  );

  return (
    <DraftRoom
      groupId={groupId}
      groupName={data.group.name}
      d={d}
      me={data.me}
      prefs={pickerPrefs}
      busy={busy}
      colorOf={colorOf}
      nameOf={nameOf}
      onPick={onPick}
    />
  );
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

type Draft = NonNullable<Awaited<ReturnType<typeof getDraft>>["draft"]>;

function DraftRoom({
  groupId, groupName, d, me, prefs, busy, colorOf, nameOf, onPick,
}: {
  groupId: string; groupName: string; d: Draft; me: string; prefs: Record<string, string>; busy: boolean;
  colorOf: (id: string) => number; nameOf: (id: string) => string; onPick: (gameId: string) => void;
}) {
  const [day, setDay] = useState<number | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const months = useMemo(() => [...new Set(d.remaining.map((g) => monthKeyOf(g.startsAt)))], [d.remaining]);
  const mine = d.picks.filter((p) => p.userId === me && p.startsAt).sort((a, b) => a.startsAt!.localeCompare(b.startsAt!));
  const myByDay = WEEK_ORDER.map((w) => mine.filter((p) => new Date(p.startsAt!).getDay() === w).length);
  const leftByDay = WEEK_ORDER.map((w) => d.remaining.filter((g) => new Date(g.startsAt).getDay() === w).length);
  const myTotal = shareTotal(d.order, me);
  const games = filterDraftGames(d.remaining, { day, month, query, prefs });
  const canPick = d.status === "open" && (d.isMyTurn || d.isAdmin);
  const forSomeoneElse = d.currentUserId && d.currentUserId !== me;
  const chip = (on: boolean) => `rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-3">
        <Button asChild variant="outline" size="sm">
          <Link to="/g/$groupId" params={{ groupId }}><X /> Exit</Link>
        </Button>
        <div className="min-w-0 text-center">
          <p className="truncate font-display font-bold">{groupName} · Live draft</p>
          <p className="font-mono text-xs text-muted-foreground">
            {d.status === "open" ? `Pick ${d.currentIdx + 1} of ${d.order.length} · ${d.remaining.length} left` : `Complete · ${d.picks.length} games handed out`}
          </p>
        </div>
        {d.status === "open" ? (
          <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ${d.isMyTurn ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
            <span className={`size-2.5 rounded-full ${memberBg(colorOf(d.currentUserId ?? ""))}`} />
            <span className="max-w-32 truncate">{d.isMyTurn ? "Your turn" : `${nameOf(d.currentUserId ?? "")}'s turn`}</span>
          </div>
        ) : <span />}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[280px_minmax(0,1fr)_300px] lg:overflow-hidden">
        <aside className="order-3 border-t p-4 lg:order-1 lg:overflow-y-auto lg:border-r lg:border-t-0">
          <p className="mb-2 text-sm font-semibold">Pick feed</p>
          {d.picks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No picks yet.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {[...d.picks].map((p, i) => ({ p, i })).reverse().map(({ p, i }) => (
                <li key={`${p.gameId}-${i}`} className="rounded-lg bg-card p-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">#{i + 1}</span>
                    <span className={`size-2.5 shrink-0 rounded-full ${memberBg(colorOf(p.userId))}`} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.userId === me ? "You" : p.name || "Member"}</span>
                  </div>
                  <p className="mt-1 truncate text-muted-foreground">
                    vs {p.opponent || "game"}{p.startsAt ? ` · ${gameDate(p.startsAt)}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </aside>

        <main className="order-1 min-w-0 p-4 lg:order-2 lg:overflow-y-auto">
          {d.status === "open" ? (
            <>
              {forSomeoneElse && d.isAdmin && (
                <p className="mb-3 rounded-lg bg-secondary px-3 py-2 text-sm">You're picking for <b>{nameOf(d.currentUserId!)}</b> as admin.</p>
              )}
              <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by team name"
                  aria-label="Search games by team name"
                  className="pl-9 pr-9"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear team search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              {query.trim() && (
                <p className="mb-2 text-xs text-muted-foreground">
                  {`${games.length} of ${d.remaining.length} games left match "${query.trim()}"`}
                </p>
              )}
              <div className="mb-2 flex flex-wrap gap-1.5">
                <button className={chip(day === null)} onClick={() => setDay(null)}>All days</button>
                {WEEK_ORDER.map((w) => (
                  <button key={w} className={chip(day === w)} onClick={() => setDay(day === w ? null : w)}>{DAYS[w]}</button>
                ))}
              </div>
              <div className="mb-4 flex flex-wrap gap-1.5">
                <button className={chip(month === null)} onClick={() => setMonth(null)}>All months</button>
                {months.map((m) => (
                  <button key={m} className={chip(month === m)} onClick={() => setMonth(month === m ? null : m)}>{m}</button>
                ))}
              </div>
              {games.length === 0 ? (
                <Empty>{query.trim() ? `No games left match "${query.trim()}".` : "No games match these filters."}</Empty>
              ) : (
                <div className="flex flex-col gap-2">
                  {games.map((g) => {
                    const pref = prefs[g.id];
                    return (
                      <Card key={g.id} className={`flex items-center gap-3 p-2.5 ${pref === "want" ? "border-accent ring-1 ring-accent" : ""} ${pref === "cant" ? "opacity-60" : ""}`}>
                        <DateStub iso={g.startsAt} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">vs {g.opponent}</p>
                          <p className="text-xs text-muted-foreground">{gameTime(g.startsAt)}</p>
                          {pref === "want" && <p className="text-xs font-bold text-accent">★ {d.currentUserId === me ? "you really want this" : "they really want this"}</p>}
                          {pref === "cant" && <p className="text-xs font-bold text-destructive">{d.currentUserId === me ? "you said can't go" : "they said can't go"}</p>}
                        </div>
                        <Button size="sm" variant={canPick ? "default" : "outline"} disabled={!canPick || busy} onClick={() => onPick(g.id)}>
                          {canPick ? "Pick" : "—"}
                        </Button>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <Card className="p-4">
              <p className="font-semibold">Draft complete</p>
              <p className="text-sm text-muted-foreground">{d.picks.length} games handed out.</p>
              <Link to="/g/$groupId/assign" params={{ groupId }} className="mt-2 inline-block text-sm font-semibold text-primary underline">Split seats by hand</Link>
            </Card>
          )}
        </main>

        <aside className="order-2 border-t p-4 lg:order-3 lg:overflow-y-auto lg:border-l lg:border-t-0">
          <p className="mb-2 text-sm font-semibold">By weekday</p>
          <div className="mb-5 overflow-hidden rounded-lg bg-card text-sm">
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 border-b px-3 py-1.5 font-mono text-[11px] uppercase text-muted-foreground">
              <span>Day</span><span>Mine</span><span>Left</span>
            </div>
            {WEEK_ORDER.map((w, i) => (
              <div key={w} className="grid grid-cols-[1fr_auto_auto] gap-x-4 px-3 py-1.5">
                <span>{DAYS[w]}</span>
                <span className="w-8 text-right font-mono font-bold text-primary">{myByDay[i]}</span>
                <span className="w-8 text-right font-mono text-muted-foreground">{leftByDay[i]}</span>
              </div>
            ))}
          </div>
          <p className="mb-2 text-sm font-semibold">My picks · {mine.length} of {myTotal}</p>
          {mine.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {myTotal ? `You'll end up with ${myTotal} game${myTotal === 1 ? "" : "s"}.` : "You haven't picked yet."}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {mine.map((p) => (
                <div key={p.gameId} className="flex items-center gap-2 rounded-lg bg-card p-2">
                  <DateStub iso={p.startsAt!} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">vs {p.opponent}</p>
                    <p className="text-xs text-muted-foreground">{gameTime(p.startsAt!)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { groupQuery } from "@/lib/queries";
import { applySplit, assignSeats } from "@/lib/groups.functions";
import { errMsg, gameTime, memberBg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/assign")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Assign games — Rowbird" },
      { name: "description", content: "Hand out games and seats to members." },
      { property: "og:title", content: "Assign games — Rowbird" },
      { property: "og:description", content: "Hand out games and seats to members." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupQuery(params.groupId)),
  component: AssignPage,
});

function AssignPage() {
  const { groupId } = Route.useParams();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const assign = useServerFn(assignSeats);
  const split = useServerFn(applySplit);
  const [splitting, setSplitting] = useState(false);
  const members = data.members.filter((m) => m.roles.some((r) => r !== "friend"));
  const [holder, setHolder] = useState<string | null>(members[0]?.userId ?? null);
  const [clearMode, setClearMode] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const memberById = useMemo(() => new Map(data.members.map((m) => [m.userId, m])), [data.members]);

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    const seen = new Set<string>();
    for (const h of data.holdings) {
      if (!h.holder_id) continue;
      const k = `${h.team_game_id}:${h.holder_id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      c.set(h.holder_id, (c.get(h.holder_id) ?? 0) + 1);
    }
    return c;
  }, [data.holdings]);

  if (!data.isAdmin) return <AppShell title={data.group.name} back={<GroupBack />}><p>Only admins can assign games.</p></AppShell>;

  async function apply(gameId: string, seats: string[] | null) {
    if (pending) return;
    const selectedSeats = seats ?? data.pkg.seats;
    const targetId = clearMode ? null : holder;
    if (!clearMode && !targetId) return;
    const current = data.holdings.filter((h) => h.team_game_id === gameId && selectedSeats.includes(h.seat));
    const changed = current.filter((h) => h.holder_id !== targetId);
    const previousHolders = [...new Set(changed.map((h) => h.holder_id).filter((id): id is string => !!id))];
    if (previousHolders.length) {
      const from = previousHolders.map((id) => id === data.me ? "You" : memberById.get(id)?.name || "Member").join(", ");
      const to = targetId === data.me ? "You" : targetId ? memberById.get(targetId)?.name || "Member" : "Unassigned";
      const game = data.games.find((g) => g.id === gameId);
      if (!confirm(`${clearMode ? "Unassign" : "Reassign"} ${seats ? `seat${seats.length > 1 ? "s" : ""} ${seats.join(", ")}` : "all seats"} vs ${game?.opponent_name ?? "this opponent"}?\n${from} → ${to}\nOnly this game's selected seats will change.`)) return;
    }
    if (!clearMode && holder) {
      const answer = data.memberPrefs?.[holder]?.[gameId];
      const name = holder === data.me ? "You" : memberById.get(holder)?.name || "This member";
      if (answer === "cant" && !confirm(`${name} marked "can't go" for this game. Hand it to them anyway?`)) return;
    }
    setPending(gameId + (seats?.join() ?? ""));
    try {
      await assign({ data: { groupId, gameIds: [gameId], seats, holderId: clearMode ? null : holder } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["group", groupId] }), qc.invalidateQueries({ queryKey: ["home"] }), qc.invalidateQueries({ queryKey: ["trades", groupId] })]);
      toast.success(clearMode ? "Seats unassigned" : previousHolders.length ? "Game reassigned" : "Game assigned");
    } catch (e) {
      toast.error(errMsg(e));
    }
    setPending(null);
  }

  async function runSplit(method: "auto" | "random") {
    if (!confirm("This replaces the current split for every game. Continue?")) return;
    setSplitting(true);
    try {
      const r = await split({ data: { groupId, method } });
      await qc.invalidateQueries({ queryKey: ["group", groupId] });
      toast.success(`${r.games} games handed out`);
    } catch (e) {
      toast.error(errMsg(e));
    }
    setSplitting(false);
  }

  return (
    <AppShell title={data.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />
      {data.pkg.seats.length === 0 ? (
        <Empty>Add your seats first in <Link to="/g/$groupId/setup" params={{ groupId }} className="font-semibold text-primary underline">Setup</Link>.</Empty>
      ) : (
        <>
          {data.group.assignMethod !== "manual" && (
            <Card className="mb-3 flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {data.group.assignMethod === "auto" ? "Auto — fair split" : data.group.assignMethod === "random" ? "Random by share" : "Live draft"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {data.group.assignMethod === "draft"
                    ? "Everyone picks together, taking turns. Use the Draft tab."
                    : "Hands out whole games to everyone with a share."}
                </p>
              </div>
              {data.group.assignMethod !== "draft" && (
                <Button size="sm" onClick={() => runSplit(data.group.assignMethod === "auto" ? "auto" : "random")} disabled={splitting}>
                  {splitting ? "Splitting…" : data.group.assignMethod === "auto" ? "Split now" : "Deal now"}
                </Button>
              )}
            </Card>
          )}
          {!data.group.assignStartedAt && (
            <Card className="mb-3 p-3">
              <p className="font-semibold">Answers are still open</p>
              <p className="mt-1 text-sm text-muted-foreground">
                People are still saying which games they can make it to.{" "}
                <Link to="/g/$groupId/prefs" params={{ groupId }} className="font-semibold text-primary underline">
                  Lock answers and start
                </Link>{" "}
                before handing games out.
              </p>
            </Card>
          )}
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Season assignment</h2>
            <span className="font-mono text-xs text-muted-foreground">{data.games.length} games · {data.group.season}</span>
          </div>
          <div className="sticky top-[57px] z-10 -mx-4 mb-4 overflow-x-auto bg-background px-4 py-2">
            <div className="flex w-max gap-1.5">
              {members.map((m) => (
                <Button
                  key={m.userId}
                  type="button"
                  variant="outline"
                  aria-pressed={!clearMode && holder === m.userId}
                  onClick={() => { setHolder(m.userId); setClearMode(false); }}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${!clearMode && holder === m.userId ? "border-foreground bg-foreground text-background" : "bg-card"}`}
                >
                  <span className={`size-2.5 rounded-full ${memberBg(m.color)}`} />
                  {m.userId === data.me ? "Me" : m.name || "Member"}
                  <span className="font-mono text-xs opacity-70">{counts.get(m.userId) ?? 0}</span>
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                aria-pressed={clearMode}
                onClick={() => setClearMode(true)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${clearMode ? "border-destructive bg-destructive text-destructive-foreground" : "bg-card"}`}
              >
                Unassign
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            {data.games.map((g) => {
              const hs = data.holdings.filter((h) => h.team_game_id === g.id);
              const currentHolders = [...new Set(hs.map((h) => h.holder_id))];
              const assigned = currentHolders.some(Boolean);
              const selectedName = holder === data.me ? "You" : (holder && memberById.get(holder)?.name) || "Member";
              return (
                <Card key={g.id} className="p-3">
                  <div className="flex items-center gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <DateStub iso={g.starts_at} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">vs {g.opponent_name}</p>
                      <p className="text-xs text-muted-foreground">{gameTime(g.starts_at)}</p>
                      {!clearMode && holder && data.memberPrefs?.[holder]?.[g.id] === "cant" && (
                        <p className="text-xs font-bold text-destructive">said can't go</p>
                      )}
                      {!clearMode && holder && data.memberPrefs?.[holder]?.[g.id] === "want" && (
                        <p className="text-xs font-bold text-primary">really wants this one</p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">
                    {data.pkg.seats.map((seat) => {
                      const h = hs.find((x) => x.seat === seat);
                      const m = h?.holder_id ? memberById.get(h.holder_id) : undefined;
                      return (
                        <Button
                          key={seat}
                          type="button"
                          variant="ghost"
                          disabled={!!pending}
                          onClick={() => apply(g.id, [seat])}
                          title={m?.name ?? "Unassigned"}
                          aria-label={`Seat ${seat}: ${m?.name ?? "unassigned"}`}
                          className={`size-8 rounded-md p-0 font-mono text-xs font-bold ${h?.holder_id ? `${memberBg(m?.color)} text-chalk` : "border border-dashed bg-card text-muted-foreground"}`}
                        >
                          {seat}
                        </Button>
                      );
                    })}
                  </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Current holders">
                      {currentHolders.length ? currentHolders.map((id) => {
                        const member = id ? memberById.get(id) : undefined;
                        return <span key={id ?? "unassigned"} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${id ? `${memberBg(member?.color)} text-background` : "bg-secondary text-muted-foreground"}`}>{id === data.me ? "You" : member?.name || "Unassigned"}</span>;
                      }) : <span className="text-xs text-muted-foreground">Unassigned</span>}
                    </div>
                    <Button size="sm" variant="outline" disabled={!!pending || (!clearMode && !holder) || !data.group.assignStartedAt} onClick={() => apply(g.id, null)} aria-label={`${clearMode ? "Unassign" : assigned ? "Reassign" : "Assign"} all seats vs ${g.opponent_name} on ${new Date(g.starts_at).toDateString()}`}>
                      {pending === g.id ? "Saving…" : clearMode ? "Unassign game" : assigned ? `Reassign to ${selectedName}` : `Assign to ${selectedName}`}
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" aria-label="Member game preferences">
                    {members.map((m) => {
                      const answer = data.memberPrefs?.[m.userId]?.[g.id];
                      const label = answer === "cant" ? "Can't go" : answer === "want" ? "Really want" : "Neutral";
                      return (
                        <div key={m.userId} className={`flex min-w-0 items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${answer === "cant" ? "border-destructive/40 bg-destructive/10 text-destructive" : answer === "want" ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
                          <span className={`size-2 shrink-0 rounded-full ${memberBg(m.color)}`} />
                          <span className="break-words font-semibold">{m.userId === data.me ? "You" : m.name || "Member"}</span>
                          <span>· {label}{!m.submittedAt ? " · Not done" : ""}</span>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </AppShell>
  );
}

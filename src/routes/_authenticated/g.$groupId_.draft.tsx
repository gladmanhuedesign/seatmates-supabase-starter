import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { Button } from "@/components/ui/button";
import { groupQuery } from "@/lib/queries";
import { getDraft, pickGame, startDraft } from "@/lib/groups.functions";
import { errMsg, gameTime, memberBg } from "@/lib/format";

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

  return (
    <AppShell title={data.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />

      {draft.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading the draft…</p>
      ) : !d ? (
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
      ) : (
        <div className="space-y-4">
          {d.status === "open" ? (
            <Card className="p-4">
              {d.isMyTurn ? (
                <>
                  <p className="font-mono text-xs uppercase text-primary">Your turn</p>
                  <p className="text-2xl font-bold">Pick a game</p>
                  <p className="text-sm text-muted-foreground">{d.remaining.length} left · pick {d.currentIdx + 1} of {d.order.length}</p>
                </>
              ) : (
                <>
                  <p className="font-mono text-xs uppercase text-muted-foreground">Waiting</p>
                  <p className="flex items-center gap-2 text-2xl font-bold">
                    <span className={`size-3 rounded-full ${memberBg(colorOf(d.currentUserId ?? ""))}`} />
                    {d.currentUserId ? nameOf(d.currentUserId) : "Nobody"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    pick {d.currentIdx + 1} of {d.order.length} · {d.remaining.length} games left
                  </p>
                </>
              )}
            </Card>
          ) : (
            <Card className="p-4">
              <p className="font-semibold">Draft complete</p>
              <p className="text-sm text-muted-foreground">{d.picks.length} games handed out.</p>
            </Card>
          )}

          {d.status === "open" && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Games left</p>
              {d.remaining.length === 0 ? (
                <Empty>Nothing left to pick.</Empty>
              ) : (
                d.remaining.map((g) => {
                  const canPick = d.isMyTurn || d.isAdmin;
                  return (
                    <Card key={g.id} className="flex items-center gap-3 p-2.5">
                      <DateStub iso={g.startsAt} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">vs {g.opponent}</p>
                        <p className="text-xs text-muted-foreground">{gameTime(g.startsAt)}</p>
                        {pickerPrefs[g.id] === "cant" && (
                          <p className="text-xs font-bold text-destructive">
                            {d.currentUserId === data.me ? "you said can't go" : "this person said can't go"}
                          </p>
                        )}
                      </div>
                      <Button size="sm" variant={canPick ? "default" : "outline"} disabled={!canPick || busy} onClick={() => onPick(g.id)}>
                        {canPick ? "Pick" : "—"}
                      </Button>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {d.picks.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Picks so far</p>
              <Card className="divide-y p-1">
                {d.picks.map((p, i) => (
                  <div key={`${p.gameId}-${i}`} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                    <span className={`size-2.5 rounded-full ${memberBg(colorOf(p.userId))}`} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.name || "Member"}</span>
                    <span className="font-mono text-xs text-muted-foreground">{new Date(p.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
                  </div>
                ))}
              </Card>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Whole games only — every seat goes together. <Link to="/g/$groupId/assign" params={{ groupId }} className="font-semibold text-primary underline">Split seats by hand</Link> afterwards.
          </p>
        </div>
      )}
    </AppShell>
  );
}

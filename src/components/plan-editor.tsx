import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card, Empty } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { listTeamGames, savePlan } from "@/lib/groups.functions";
import { errMsg, gameTime } from "@/lib/format";
import { isWeekendGame } from "@/lib/rules";

type PlanType = "full" | "subset";
type Method = "manual" | "auto" | "draft" | "random";
type Filter = "all" | "weekend" | "weekday";

const METHODS: { id: Method; title: string; blurb: string }[] = [
  { id: "manual", title: "By hand", blurb: "You tap each game to whoever wants it." },
  { id: "auto", title: "Auto — fair split", blurb: "Split by share, balanced across weekends, big opponents and months." },
  { id: "draft", title: "Live draft", blurb: "Everyone picks together in one sitting, taking turns." },
  { id: "random", title: "Random", blurb: "Dealt at random, but in proportion to each member's share." },
];

/** Lets an admin change which games the plan covers and how they get handed out. */
export function PlanEditor({
  groupId,
  teamId,
  planType,
  assignMethod,
  selectedGameIds,
  onSaved,
}: {
  groupId: string;
  teamId: string | null;
  planType: PlanType;
  assignMethod: Method;
  selectedGameIds: string[];
  onSaved: () => void;
}) {
  const fetchGames = useServerFn(listTeamGames);
  const save = useServerFn(savePlan);
  const [type, setType] = useState<PlanType>(planType);
  const [method, setMethod] = useState<Method>(assignMethod);
  const [picked, setPicked] = useState<Set<string>>(new Set(selectedGameIds));
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState(false);

  const games = useQuery({
    queryKey: ["team-games", teamId],
    queryFn: () => fetchGames({ data: { teamId: teamId as string } }),
    enabled: !!teamId && type === "subset",
  });

  const rows = useMemo(() => {
    const list = (games.data?.games ?? []).filter((g) => g.status !== "cancelled");
    if (filter === "weekend") return list.filter((g) => isWeekendGame(g.starts_at));
    if (filter === "weekday") return list.filter((g) => !isWeekendGame(g.starts_at));
    return list;
  }, [games.data, filter]);

  const dirty =
    type !== planType ||
    method !== assignMethod ||
    (type === "subset" && [...picked].sort().join() !== [...selectedGameIds].sort().join());

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function onSave() {
    setBusy(true);
    try {
      const r = await save({
        data: { groupId, planType: type, assignMethod: method, selectedGameIds: type === "subset" ? [...picked] : [] },
      });
      await onSaved();
      toast.success(type === "subset" ? `Plan saved · ${r.count} games` : "Plan saved · full season");
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">Which games are in your plan?</p>
        <div className="grid grid-cols-2 gap-2">
          <Choice active={type === "full"} onClick={() => setType("full")} title="Full season" blurb="Every home game" />
          <Choice active={type === "subset"} onClick={() => setType("subset")} title="Just some" blurb="Tick the games you have" />
        </div>
      </div>

      {type === "subset" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "weekend", "weekday"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${filter === f ? "border-foreground bg-foreground text-background" : "bg-card"}`}
              >
                {f === "all" ? "All" : f === "weekend" ? "Weekends" : "Weekdays"}
              </button>
            ))}
            <span className="ml-auto font-mono text-xs text-muted-foreground">{picked.size} ticked</span>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setPicked((prev) => {
                  const next = new Set(prev);
                  rows.forEach((g) => next.add(g.id));
                  return next;
                })
              }
              disabled={!rows.length}
            >
              Select all
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())} disabled={!picked.size}>
              Clear
            </Button>
          </div>
          {games.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading the home schedule…</p>
          ) : rows.length === 0 ? (
            <Empty>No home games loaded for this team yet.</Empty>
          ) : (
            <div className="max-h-80 overflow-y-auto rounded-lg border p-1">
              {rows.map((g) => (
                <label key={g.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted">
                  <Checkbox checked={picked.has(g.id)} onCheckedChange={() => toggle(g.id)} aria-label={`Game vs ${g.opponent_name}`} />
                  <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">
                    {new Date(g.starts_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">vs {g.opponent_name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{gameTime(g.starts_at)}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <p className="text-sm font-semibold">How should games get handed out?</p>
        <div className="space-y-2">
          {METHODS.map((m) => (
            <Choice key={m.id} active={method === m.id} onClick={() => setMethod(m.id)} title={m.title} blurb={m.blurb} />
          ))}
        </div>
      </div>

      <Button className="w-full" onClick={onSave} disabled={!dirty || busy || (type === "subset" && picked.size === 0)}>
        {busy ? "Saving…" : "Save plan"}
      </Button>
    </Card>
  );
}

function Choice({ active, onClick, title, blurb }: { active: boolean; onClick: () => void; title: string; blurb: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg border p-3 text-left transition ${active ? "border-primary bg-primary/10" : "bg-card hover:bg-muted"}`}
    >
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{blurb}</p>
    </button>
  );
}

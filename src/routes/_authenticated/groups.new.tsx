import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { createGroup, listTeams, listTeamGames } from "@/lib/groups.functions";
import { errMsg, gameTime } from "@/lib/format";
import { isWeekendGame } from "@/lib/rules";

export const Route = createFileRoute("/_authenticated/groups/new")({
  head: () => ({
    meta: [
      { title: "New group — Rowbird" },
      { name: "description", content: "Set up your shared season-ticket group." },
      { property: "og:title", content: "New group — Rowbird" },
      { property: "og:description", content: "Set up your shared season-ticket group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewGroup,
});

type PlanType = "full" | "subset";
type Method = "manual" | "auto" | "draft" | "random";
type Filter = "all" | "weekend" | "weekday";

const METHODS: { id: Method; title: string; blurb: string }[] = [
  { id: "manual", title: "By hand", blurb: "You tap each game to whoever wants it." },
  { id: "auto", title: "Auto — fair split", blurb: "Split by share, balanced across weekends, big opponents and months." },
  { id: "draft", title: "Live draft", blurb: "Everyone picks together in one sitting, taking turns." },
  { id: "random", title: "Random", blurb: "Dealt at random, but in proportion to each member's share." },
];

export function NewGroup() {
  const navigate = useNavigate();
  const fetchTeams = useServerFn(listTeams);
  const fetchGames = useServerFn(listTeamGames);
  const create = useServerFn(createGroup);

  const [step, setStep] = useState(1);
  const [sport, setSport] = useState<"mlb" | "nba" | "nhl">("mlb");
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [planType, setPlanType] = useState<PlanType>("full");
  const [gameFilter, setGameFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [method, setMethod] = useState<Method>("auto");
  const [busy, setBusy] = useState(false);

  const teams = useQuery({ queryKey: ["teams", sport], queryFn: () => fetchTeams({ data: { sport } }) });
  const season = teams.data?.season;
  const games = useQuery({
    queryKey: ["team-games", teamId],
    queryFn: () => fetchGames({ data: { teamId: teamId as string } }),
    enabled: !!teamId && step >= 2,
  });

  const rows = useMemo(() => {
    const list = (games.data?.games ?? []).filter((g) => g.status !== "cancelled");
    if (gameFilter === "weekend") return list.filter((g) => isWeekendGame(g.starts_at));
    if (gameFilter === "weekday") return list.filter((g) => !isWeekendGame(g.starts_at));
    return list;
  }, [games.data, gameFilter]);

  const teamName = (teams.data?.teams ?? []).find((t) => t.id === teamId)?.name ?? "";
  const teamLogo = (teams.data?.teams ?? []).find((t) => t.id === teamId)?.logo ?? null;

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function onCreate() {
    if (!name.trim() || !teamId) {
      toast.error("Add a name and pick a team");
      return;
    }
    if (planType === "subset" && picked.size === 0) {
      toast.error("Tick at least one game for your plan");
      return;
    }
    setBusy(true);
    try {
      const r = await create({
        data: { name: name.trim(), teamId, planType, assignMethod: method, selectedGameIds: [...picked] },
      });
      if (r.scheduleWarning) toast.warning(`Group created. ${r.scheduleWarning}`);
      navigate({ to: "/g/$groupId/setup", params: { groupId: r.id } });
    } catch (e) {
      toast.error(errMsg(e));
      setBusy(false);
    }
  }

  const list = (teams.data?.teams ?? []).filter((t) => t.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <AppShell
      title="New group"
      back={
        step === 1 ? (
          <Link to="/home" aria-label="Back" className="-ml-1 p-1">
            <ArrowLeft className="size-5" />
          </Link>
        ) : (
          <button type="button" aria-label="Back" onClick={() => setStep(step - 1)} className="-ml-1 p-1">
            <ArrowLeft className="size-5" />
          </button>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-2" aria-label={`Step ${step} of 3`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-primary" : "bg-border"}`} />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="gname">Group name</Label>
              <Input id="gname" value={name} onChange={(e) => setName(e.target.value)} placeholder="The Section 112 crew" maxLength={60} />
            </div>
            <div className="space-y-1.5">
              <Label>League</Label>
              <div className="grid grid-cols-3 rounded-lg border p-1 text-sm" role="tablist">
                {(["mlb", "nba", "nhl"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={sport === s}
                    onClick={() => {
                      setSport(s);
                      setTeamId(null);
                    }}
                    className={`rounded-md py-2 font-medium ${sport === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                  >
                    {s.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="teamfilter">Team{season ? ` · ${season} season` : ""}</Label>
              <Input id="teamfilter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search teams" />
              {teams.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading teams…</p>
              ) : teams.data?.error ? (
                <Empty>{teams.data.error}</Empty>
              ) : list.length === 0 ? (
                <Empty>No teams found for this season yet.</Empty>
              ) : (
                <Card className="max-h-80 overflow-y-auto p-1">
                  {list.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTeamId(t.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${teamId === t.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                    >
                      {t.logo ? <img src={t.logo} alt="" className="size-7 object-contain" loading="lazy" /> : <span className="size-7" />}
                      <span className="font-semibold">{t.name}</span>
                    </button>
                  ))}
                </Card>
              )}
            </div>
            <Button className="h-11 w-full" disabled={!name.trim() || !teamId} onClick={() => setStep(2)}>
              Continue <ArrowRight className="size-4" />
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {teamLogo ? <img src={teamLogo} alt="" className="size-8 object-contain" /> : null}
              <div className="min-w-0">
                <p className="truncate font-semibold">{teamName}</p>
                <p className="text-xs text-muted-foreground">Season {season}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Which games are in your plan?</Label>
              <div className="grid grid-cols-2 gap-2">
                <MethodCard active={planType === "full"} onClick={() => setPlanType("full")} title="Full season" blurb="Every home game" />
                <MethodCard active={planType === "subset"} onClick={() => setPlanType("subset")} title="Just some" blurb="Tick the games you have" />
              </div>
            </div>

            {planType === "subset" && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["all", "weekend", "weekday"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={gameFilter === f}
                      onClick={() => setGameFilter(f)}
                      className={`rounded-full border px-3 py-1 text-sm font-medium ${gameFilter === f ? "border-foreground bg-foreground text-background" : "bg-card"}`}
                    >
                      {f === "all" ? "All" : f === "weekend" ? "Weekends" : "Weekdays"}
                    </button>
                  ))}
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{picked.size} ticked</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPicked(new Set(rows.map((g) => g.id)))} disabled={!rows.length}>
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
                  <Card className="max-h-96 overflow-y-auto p-1">
                    {rows.map((g) => (
                      <label
                        key={g.id}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted"
                      >
                        <Checkbox checked={picked.has(g.id)} onCheckedChange={() => toggle(g.id)} aria-label={`Game vs ${g.opponent_name}`} />
                        <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">
                          {new Date(g.starts_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">vs {g.opponent_name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{gameTime(g.starts_at)}</span>
                      </label>
                    ))}
                  </Card>
                )}
              </div>
            )}

            <Button className="h-11 w-full" onClick={() => setStep(3)} disabled={planType === "subset" && picked.size === 0}>
              Continue <ArrowRight className="size-4" />
            </Button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>How should games get handed out?</Label>
              <div className="space-y-2">
                {METHODS.map((m) => (
                  <MethodCard key={m.id} active={method === m.id} onClick={() => setMethod(m.id)} title={m.title} blurb={m.blurb} />
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Every method hands out whole games — all your seats together. You can still split seats by hand afterwards.
            </p>
            <Button className="h-11 w-full" onClick={onCreate} disabled={busy}>
              {busy ? "Creating…" : "Create group"}
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function MethodCard({ active, onClick, title, blurb }: { active: boolean; onClick: () => void; title: string; blurb: string }) {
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

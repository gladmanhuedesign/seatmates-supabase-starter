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
import { groupPeopleSchema, isWeekendGame } from "@/lib/rules";

export const Route = createFileRoute("/_authenticated/groups_/new")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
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
  const [peopleCount, setPeopleCount] = useState(4);
  const [invitees, setInvitees] = useState(Array.from({ length: 11 }, () => ({ name: "", email: "" })));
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
    const people = groupPeopleSchema.safeParse({ peopleCount, invitees: invitees.slice(0, peopleCount - 1).filter((i) => i.email.trim() || i.name.trim()) });
    if (!people.success) {
      toast.error(people.error.issues[0]?.message ?? "Check the people's email addresses");
      setStep(3);
      return;
    }
    setBusy(true);
    try {
      const r = await create({
        data: { name: name.trim(), teamId, planType, assignMethod: method, selectedGameIds: [...picked], people: people.data },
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
          <Button variant="ghost" size="icon" type="button" aria-label="Back" onClick={() => setStep(step - 1)}>
            <ArrowLeft className="size-5" />
          </Button>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-2" aria-label={`Step ${step} of 4`}>
          {[1, 2, 3, 4].map((n) => (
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
          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="people-count">How many people are splitting the plan?</Label>
              <Input id="people-count" type="number" min={1} max={12} value={peopleCount} onChange={(e) => setPeopleCount(Number(e.target.value))} />
              <p className="text-sm text-muted-foreground">Including you · equal shares to start</p>
            </div>
            <div className="border-b py-3"><p className="font-semibold">You</p><p className="text-sm text-muted-foreground">Group owner · 1 share</p></div>
            {invitees.slice(0, Math.max(0, peopleCount - 1)).map((invitee, index) => (
              <div key={index} className="space-y-2 border-b pb-4">
                <p className="font-semibold">Person {index + 2} <span className="text-sm font-normal text-muted-foreground">· 1 share</span></p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor={`invite-name-${index}`}>Name</Label><Input id={`invite-name-${index}`} maxLength={100} value={invitee.name} onChange={(e) => setInvitees((prev) => prev.map((i, n) => n === index ? { ...i, name: e.target.value } : i))} /></div>
                  <div className="space-y-1.5"><Label htmlFor={`invite-email-${index}`}>Email</Label><Input id={`invite-email-${index}`} type="email" maxLength={254} value={invitee.email} onChange={(e) => setInvitees((prev) => prev.map((i, n) => n === index ? { ...i, email: e.target.value } : i))} /></div>
                </div>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">Leave a person blank to invite by link later. Invitations are ready to share after creating the group.</p>
            <Button className="h-11 w-full" disabled={!Number.isInteger(peopleCount) || peopleCount < 1 || peopleCount > 12} onClick={() => {
              const result = groupPeopleSchema.safeParse({ peopleCount, invitees: invitees.slice(0, peopleCount - 1).filter((i) => i.email.trim() || i.name.trim()) });
              if (!result.success) { toast.error(result.error.issues[0]?.message ?? "Check the email addresses"); return; }
              setStep(4);
            }}>Continue <ArrowRight className="size-4" /></Button>
          </div>
        )}

        {step === 4 && (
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

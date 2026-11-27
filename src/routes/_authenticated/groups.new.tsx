import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createGroup, listTeams } from "@/lib/groups.functions";
import { errMsg } from "@/lib/format";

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

function NewGroup() {
  const navigate = useNavigate();
  const fetchTeams = useServerFn(listTeams);
  const create = useServerFn(createGroup);
  const [sport, setSport] = useState<"mlb" | "nba" | "nhl">("mlb");
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const teams = useQuery({ queryKey: ["teams", sport], queryFn: () => fetchTeams({ data: { sport } }) });
  const season = teams.data?.season;

  async function onCreate() {
    if (!name.trim() || !teamId) { toast.error("Add a name and pick a team"); return; }
    setBusy(true);
    try {
      const r = await create({ data: { name: name.trim(), teamId } });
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
      back={<Link to="/home" aria-label="Back" className="-ml-1 p-1"><ArrowLeft className="size-5" /></Link>}
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="gname">Group name</Label>
          <Input id="gname" value={name} onChange={(e) => setName(e.target.value)} placeholder="The Section 112 crew" maxLength={60} />
        </div>
        <div className="space-y-1.5">
          <Label>League</Label>
          <div className="grid grid-cols-3 rounded-lg border p-1 text-sm" role="tablist">
            {(["mlb", "nba", "nhl"] as const).map((s) => (
              <button key={s} type="button" role="tab" aria-selected={sport === s} onClick={() => { setSport(s); setTeamId(null); }} className={`rounded-md py-2 font-medium ${sport === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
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
        <Button className="h-11 w-full" onClick={onCreate} disabled={busy}>{busy ? "Creating…" : "Create group"}</Button>
      </div>
    </AppShell>
  );
}

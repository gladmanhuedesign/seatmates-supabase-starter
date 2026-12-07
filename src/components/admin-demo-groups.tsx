import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listDemoGroups } from "@/lib/demo.functions";
const demoQuery = queryOptions({ queryKey: ["admin-demo-groups"], queryFn: () => listDemoGroups() });
export function AdminDemoGroups() {
  const query = useQuery(demoQuery);
  if (query.isPending) return <p role="status" className="py-8 text-muted-foreground">Loading demo groups…</p>;
  if (query.isError) return <div className="py-8"><p>Couldn't load demo groups.</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button></div>;
  return <section className="pt-6">
    <h2 className="font-display text-2xl font-bold">Demo groups</h2>
    <ul className="mt-5 space-y-3">{query.data.map((group) => <li key={group.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-5">
      <div><div className="flex items-center gap-3"><h3 className="font-semibold">{group.name}</h3><span className="rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 font-mono text-xs text-accent">Demo</span></div>
        <p className="mt-2 text-sm text-muted-foreground">{group.team} · {group.season} · {group.memberCount} members · ${(group.costCents / 100).toLocaleString("en-US")}</p>
        <p className="mt-1 text-xs text-muted-foreground">Private · Notifications, texts and emails disabled</p>
      </div><Button asChild variant="outline"><Link to="/g/$groupId" params={{ groupId: group.id }}>Open group <ArrowRight /></Link></Button>
    </li>)}</ul>
    {!query.data.length && <p className="mt-5 text-sm text-muted-foreground">No demo groups.</p>}
  </section>;
}

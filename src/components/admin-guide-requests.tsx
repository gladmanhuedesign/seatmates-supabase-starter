import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listGuideTemplateRequests } from "@/lib/guides.functions";
import { downloadGuideRequestsCsv } from "@/lib/guide-requests";

export function AdminGuideRequests() {
  const query = useQuery({ queryKey: ["guide-template-requests"], queryFn: () => listGuideTemplateRequests() });
  const rows = query.data ?? [];
  if (query.isPending) return <p role="status" className="py-8 text-muted-foreground">Loading template requests…</p>;
  if (query.isError) return <div className="py-8"><p className="text-muted-foreground">Couldn’t load template requests.</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button></div>;

  return (
    <section className="pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Template requests</h2>
          <p className="mt-1 text-sm text-muted-foreground">{rows.length} {rows.length === 1 ? "request" : "requests"}, newest first</p>
        </div>
        <Button variant="outline" size="sm" disabled={rows.length === 0} onClick={() => downloadGuideRequestsCsv(rows)}><Download /> Export CSV</Button>
      </div>
      <ul className="mt-5 flex flex-col gap-2.5">
        {rows.length === 0 && <li className="rounded-lg border bg-card p-5 text-sm text-muted-foreground">No template requests yet.</li>}
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="break-all font-semibold">{row.email}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.wantsUpdates ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground"}`}>
                {row.wantsUpdates ? "Updates requested" : "Template only"}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{row.team || "No team selected"} · {new Date(row.createdAt).toLocaleString()}</p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{row.source}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

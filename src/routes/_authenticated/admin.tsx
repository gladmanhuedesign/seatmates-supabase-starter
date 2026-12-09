import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { amSiteAdmin, listWaitlist, setWaitlistStatus } from "@/lib/waitlist.functions";
import { AdminTeams } from "@/components/admin-teams";
import { adminTeamColorsQuery } from "@/lib/team-color-admin-query";
import { EmulationPicker } from "@/components/emulation-controls";
import { AdminDemoGroups } from "@/components/admin-demo-groups";
import { AdminBusinessLeads } from "@/components/admin-business-leads";
import { AdminGuideRequests } from "@/components/admin-guide-requests";

const adminQuery = queryOptions({ queryKey: ["site-admin"], queryFn: () => amSiteAdmin() });
const waitlistQuery = queryOptions({ queryKey: ["waitlist"], queryFn: () => listWaitlist() });

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Admin — Rowbird" },
    { name: "description", content: "Manage Rowbird waitlist approvals, guide template requests, team colors and stadium photos." },
    { property: "og:title", content: "Admin — Rowbird" },
    { property: "og:description", content: "Manage Rowbird waitlist approvals, guide template requests, team colors and stadium photos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  loader: async ({ context }) => {
    const { admin } = await context.queryClient.ensureQueryData(adminQuery);
    if (admin) await Promise.all([
      context.queryClient.prefetchQuery(waitlistQuery),
      context.queryClient.prefetchQuery(adminTeamColorsQuery),
    ]);
  },
  component: AdminPage,
  errorComponent: () => <AppShell title="Admin"><p className="text-muted-foreground">Couldn't load Admin. Refresh to try again.</p></AppShell>,
});

function AdminPage() {
  const { data: me } = useSuspenseQuery(adminQuery);
  const [section, setSection] = useState<"waitlist" | "teams" | "requests" | "business" | "emulation" | "demos">("waitlist");
  if (!me.admin) {
    return <AppShell title="Admin"><p className="text-muted-foreground">This area is only for Rowbird admins. <Link to="/home" className="text-primary underline">Go home</Link></p></AppShell>;
  }
  return <AppShell title="Admin">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-3xl font-extrabold">Admin</h1>
      <Button asChild variant="outline" size="sm"><Link to="/admin/emails">Email previews</Link></Button>
    </div>
    <div role="tablist" aria-label="Admin sections" className="mt-5 flex flex-wrap gap-2 border-b pb-3">
      <Button role="tab" aria-selected={section === "waitlist"} variant={section === "waitlist" ? "default" : "ghost"} onClick={() => setSection("waitlist")}>Waitlist</Button>
      <Button role="tab" aria-selected={section === "teams"} variant={section === "teams" ? "default" : "ghost"} onClick={() => setSection("teams")}>Teams</Button>
      <Button role="tab" aria-selected={section === "requests"} variant={section === "requests" ? "default" : "ghost"} onClick={() => setSection("requests")}>Template requests</Button>
      <Button role="tab" aria-selected={section === "business"} variant={section === "business" ? "default" : "ghost"} onClick={() => setSection("business")}>Business leads</Button>
      <Button role="tab" aria-selected={section === "demos"} variant={section === "demos" ? "default" : "ghost"} onClick={() => setSection("demos")}>Demo groups</Button>
      <Button role="tab" aria-selected={section === "emulation"} variant={section === "emulation" ? "default" : "ghost"} onClick={() => setSection("emulation")}>Emulate user</Button>
    </div>
    <div role="tabpanel">{section === "waitlist" ? <Waitlist /> : section === "teams" ? <AdminTeams /> : section === "requests" ? <AdminGuideRequests /> : section === "business" ? <AdminBusinessLeads /> : section === "demos" ? <AdminDemoGroups /> : <EmulationPicker />}</div>
  </AppShell>;
}

function Waitlist() {
  const query = useQuery(waitlistQuery);
  const rows = query.data ?? [];
  const qc = useQueryClient();
  const setStatus = useServerFn(setWaitlistStatus);
  const [tab, setTab] = useState<"waiting" | "approved">("waiting");
  const mut = useMutation({
    mutationFn: (d: { id: string; approve: boolean }) => setStatus({ data: d }),
    onSuccess: (r, v) => {
      qc.invalidateQueries({ queryKey: ["waitlist"] });
      toast.success(v.approve ? (r.emailed ? "Approved and emailed" : "Approved — copy their sign-up link to send it") : "Moved back to waiting");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong"),
  });
  const waiting = rows.filter((r) => r.status === "waiting");
  const shown = rows.filter((r) => r.status === tab);
  if (query.isPending) return <p role="status" className="py-8 text-muted-foreground">Loading waitlist…</p>;
  if (query.isError) return <div className="py-8"><p className="text-muted-foreground">Couldn't load the waitlist.</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button></div>;

  return (
    <section className="pt-6">
      <h2 className="font-display text-2xl font-bold">Waitlist</h2>
      <p className="mt-1 text-sm text-muted-foreground">{waiting.length} waiting · {rows.length - waiting.length} approved</p>
      <div className="mt-5 inline-grid grid-cols-2 rounded-lg border p-1 text-sm" role="tablist">
        {(["waiting", "approved"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-md px-4 py-1.5 font-medium capitalize ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{t}</button>
        ))}
      </div>
      <ul className="mt-5 flex flex-col gap-2.5">
        {shown.length === 0 && <li className="rounded-lg border bg-card p-5 text-sm text-muted-foreground">Nobody here yet.</li>}
        {shown.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.name}</p>
              <p className="truncate text-sm text-muted-foreground">{r.email}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {r.team} · {r.groupSize} {r.groupSize === 1 ? "person" : "people"} · joined {new Date(r.createdAt).toLocaleDateString()}
                {r.source && ` · ${r.source}`}
                {r.approvedAt && ` · approved ${new Date(r.approvedAt).toLocaleDateString()}`}
              </p>
            </div>
            {r.status === "waiting" ? (
              <Button size="sm" disabled={mut.isPending} onClick={() => mut.mutate({ id: r.id, approve: true })}>Approve</Button>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/auth?approved=${r.id}`).then(() => toast.success("Sign-up link copied"))}>Copy sign-up link</Button>
                <Button size="sm" variant="outline" disabled={mut.isPending} onClick={() => mut.mutate({ id: r.id, approve: false })}>Undo</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

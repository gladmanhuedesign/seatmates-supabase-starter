import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { amSiteAdmin } from "@/lib/waitlist.functions";
import { listEmailPreviews, sendTestEmail } from "@/lib/email-preview.functions";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

const adminQuery = queryOptions({ queryKey: ["site-admin"], queryFn: () => amSiteAdmin() });

export const Route = createFileRoute("/_authenticated/admin_/emails")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Email previews — Rowbird" }, { name: "robots", content: "noindex" }] }),
  component: EmailsPage,
  errorComponent: () => <AppShell title="Email previews"><p className="text-muted-foreground">Couldn't load email previews. Refresh to try again.</p></AppShell>,
});

function EmailsPage() {
  const me = useQuery(adminQuery);
  const previews = useQuery({ queryKey: ["email-previews"], queryFn: () => listEmailPreviews(), enabled: !!me.data?.admin });
  const [id, setId] = useState<string | null>(null);
  const [view, setView] = useState<"html" | "text">("html");
  const sendTest = useServerFn(sendTestEmail);
  const test = useMutation({
    mutationFn: (templateId: string) => sendTest({ data: { id: templateId } }),
    onSuccess: (r) => (r.sent ? toast.success(`Test sent to ${r.to}`) : toast.error("Couldn't send the test. Sending may not be available here.")),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't send the test"),
  });
  if (me.isPending) return <AppShell title="Email previews"><p role="status" className="text-muted-foreground">Loading…</p></AppShell>;
  if (!me.data?.admin) return <AppShell title="Email previews"><p className="text-muted-foreground">This area is only for Rowbird admins. <Link to="/home" className="text-primary underline">Go home</Link></p></AppShell>;
  const list = previews.data ?? [];
  const current = list.find((p) => p.id === id) ?? list[0];
  const groups = [...new Set(list.map((p) => p.group))];
  return (
    <AppShell title="Email previews">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin" className="text-sm text-muted-foreground hover:text-foreground">← Admin</Link>
          <h1 className="font-display text-3xl font-extrabold">Email previews</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sample data only. "Send me a test" emails the selected template to you.</p>
        </div>
        <div className="inline-grid grid-cols-2 rounded-lg border p-1 text-sm">
          {(["html", "text"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-md px-4 py-1.5 font-medium ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{v === "html" ? "Designed" : "Plain text"}</button>
          ))}
        </div>
      </div>
      {previews.isPending ? <p role="status" className="py-8 text-muted-foreground">Rendering emails…</p> : previews.isError ? <p className="py-8 text-muted-foreground">Couldn't render the emails.</p> : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Templates" className="flex flex-col gap-4">
            {groups.map((g) => (
              <div key={g}>
                <p className="mb-1 font-mono text-xs font-bold uppercase tracking-widest text-primary">{g}</p>
                {list.filter((p) => p.group === g).map((p) => (
                  <Button key={p.id} variant={current?.id === p.id ? "secondary" : "ghost"} size="sm" className="w-full justify-start" onClick={() => setId(p.id)}>{p.name}</Button>
                ))}
              </div>
            ))}
          </nav>
          {current && (
            <div className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">Subject</p>
                  <p className="font-semibold">{current.subject}</p>
                </div>
                <Button size="sm" variant="outline" disabled={test.isPending} onClick={() => test.mutate(current.id)}>{test.isPending ? "Sending…" : "Send me a test"}</Button>
              </div>
              {view === "text" ? (
                <pre className="mt-4 whitespace-pre-wrap rounded-xl border bg-card p-4 font-mono text-sm">{current.text}</pre>
              ) : (
                <div className="mt-4 flex flex-wrap items-start gap-6">
                  <figure className="min-w-0 flex-1">
                    <figcaption className="mb-2 text-xs text-muted-foreground">Desktop (640px)</figcaption>
                    <iframe title={`${current.name} on desktop`} srcDoc={current.html} sandbox="" className="h-[760px] w-full max-w-[640px] rounded-xl border bg-white" />
                  </figure>
                  <figure>
                    <figcaption className="mb-2 text-xs text-muted-foreground">Phone (375px)</figcaption>
                    <iframe title={`${current.name} on phone`} srcDoc={current.html} sandbox="" className="h-[760px] w-[375px] rounded-xl border bg-white" />
                  </figure>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

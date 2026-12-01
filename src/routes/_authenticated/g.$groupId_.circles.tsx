import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { circlesQuery, groupQuery } from "@/lib/queries";
import { addCircleContact, removeCircleContact, updateCircleContact } from "@/lib/groups.functions";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/circles")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Circles — Rowbird" },
      { name: "description", content: "Who hears about your games, and in what order." },
      { property: "og:title", content: "Circles — Rowbird" },
      { property: "og:description", content: "Who hears about your games, and in what order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) =>
    Promise.all([context.queryClient.ensureQueryData(groupQuery(params.groupId)), context.queryClient.ensureQueryData(circlesQuery(params.groupId))]),
  component: CirclesPage,
});

type Contact = { id: string; ownerId: string; ownerName: string; firstName: string; lastName: string; email: string | null; phone: string | null };
const EMPTY = { firstName: "", lastName: "", email: "", phone: "" };

function CirclesPage() {
  const { groupId } = Route.useParams();
  const qc = useQueryClient();
  const { data: g } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(circlesQuery(groupId));
  const add = useServerFn(addCircleContact);
  const update = useServerFn(updateCircleContact);
  const remove = useServerFn(removeCircleContact);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!form.firstName.trim() || !form.lastName.trim()) { toast.error("Add a first and last name"); return; }
    if (!form.email.trim() && !form.phone.trim()) { toast.error("Add an email or phone number"); return; }
    setBusy(true);
    try {
      if (editingId) await update({ data: { contactId: editingId, contact: form } });
      else await add({ data: { groupId, contact: form } });
      setForm(EMPTY);
      setEditingId(null);
      await qc.invalidateQueries({ queryKey: ["circles", groupId] });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function drop(c: Contact) {
    if (!confirm(`Remove ${c.firstName} ${c.lastName} from your inner circle?`)) return;
    try {
      await remove({ data: { contactId: c.id } });
      await qc.invalidateQueries({ queryKey: ["circles", groupId] });
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const byOwner = new Map<string, Contact[]>();
  for (const c of data.groupWide) byOwner.set(c.ownerId, [...(byOwner.get(c.ownerId) ?? []), c]);

  return (
    <AppShell title={g.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={g.isMember} isAdmin={g.isAdmin} />
      <p className="mb-5 text-sm text-muted-foreground">
        When you can't go, you choose who hears about it: people in your inner circle, group members, or the group-wide circle (everyone's inner circles together). Anyone you add here joins the group-wide circle automatically.
      </p>

      {data.isMember && (
        <Section title="My inner circle">
          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="c-first">First name</Label>
                <Input id="c-first" className="mt-1.5" maxLength={40} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="c-last">Last name</Label>
                <Input id="c-last" className="mt-1.5" maxLength={40} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="c-email">Email</Label>
                <Input id="c-email" type="email" className="mt-1.5" maxLength={255} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="c-phone">Phone</Label>
                <Input id="c-phone" type="tel" className="mt-1.5" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <p className="min-w-0 text-xs text-muted-foreground">Add an email, a phone number, or both, so we can reach them.</p>
              <div className="flex shrink-0 gap-2">
                {editingId && <Button variant="ghost" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Cancel</Button>}
                <Button disabled={busy} onClick={save}>{editingId ? "Save" : <><Plus /> Add</>}</Button>
              </div>
            </div>
          </Card>
          <div className="mt-3 flex flex-col gap-2">
            {data.mine.length === 0 ? (
              <Empty>Nobody yet. Add the friends and family you'd hand a game to first.</Empty>
            ) : (
              data.mine.map((c) => (
                <Card key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{c.firstName} {c.lastName}</p>
                    <p className="truncate text-xs text-muted-foreground">{[c.email, c.phone].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" className="size-8" aria-label={`Edit ${c.firstName} ${c.lastName}`} onClick={() => { setEditingId(c.id); setForm({ firstName: c.firstName, lastName: c.lastName, email: c.email ?? "", phone: c.phone ?? "" }); }}><Pencil /></Button>
                    <Button size="icon" variant="ghost" className="size-8" aria-label={`Remove ${c.firstName} ${c.lastName}`} onClick={() => drop(c)}><Trash2 /></Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        </Section>
      )}

      <Section title="Group-wide circle">
        {data.groupWide.length === 0 ? (
          <Empty>Nobody yet. Everyone's inner circle shows up here.</Empty>
        ) : (
          <div className="flex flex-col gap-2">
            {[...byOwner.entries()].map(([ownerId, list]) => (
              <Card key={ownerId} className="p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {ownerId === data.me ? "Your inner circle" : `${list[0]?.ownerName || "Member"}'s inner circle`}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((c) => (
                    <span key={c.id} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold" title={[c.email, c.phone].filter(Boolean).join(" · ") || undefined}>
                      {c.firstName} {c.lastName}
                    </span>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </Section>
    </AppShell>
  );
}

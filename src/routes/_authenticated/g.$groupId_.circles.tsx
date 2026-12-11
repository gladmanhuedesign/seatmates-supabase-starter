import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { GroupTabs } from "@/components/group-nav";
import { GroupHero } from "@/components/group-hero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { circlesQuery, groupQuery } from "@/lib/queries";
import { addCircleContact, removeCircleContact, updateCircleContact } from "@/lib/groups.functions";
import { errMsg } from "@/lib/format";
import { formatPhone } from "@/lib/phone-format";
import { groupWideByOwner, type CircleContact } from "@/lib/circle-view";
import { useCollapse } from "@/hooks/use-collapse";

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

type Contact = CircleContact;
type Form = { firstName: string; lastName: string; email: string; phone: string };
const EMPTY: Form = { firstName: "", lastName: "", email: "", phone: "" };

function validate(f: Form) {
  if (!f.firstName.trim() || !f.lastName.trim()) { toast.error("Add a first and last name"); return false; }
  if (!f.email.trim() && !f.phone.trim()) { toast.error("Add an email or phone number"); return false; }
  return true;
}

function ContactFields({ form, setForm, idPrefix, children }: { form: Form; setForm: (f: Form) => void; idPrefix: string; children: React.ReactNode }) {
  return (
    <div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_auto]">
      <div>
        <Label htmlFor={`${idPrefix}-first`} className="text-xs">First name</Label>
        <Input id={`${idPrefix}-first`} className="mt-1" maxLength={40} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-last`} className="text-xs">Last name</Label>
        <Input id={`${idPrefix}-last`} className="mt-1" maxLength={40} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-email`} className="text-xs">Email</Label>
        <Input id={`${idPrefix}-email`} type="email" className="mt-1" maxLength={255} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-phone`} className="text-xs">Phone</Label>
        <Input id={`${idPrefix}-phone`} type="tel" inputMode="tel" placeholder="(555) 555-5555" className="mt-1" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })} />
      </div>
      <div className="flex gap-2 sm:col-span-2 sm:justify-end lg:col-span-1">{children}</div>
    </div>
  );
}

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
  const [editForm, setEditForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const groupWideOpen = useCollapse(`rowbird:circles-groupwide:${groupId}`);

  async function save() {
    if (!validate(form)) return;
    setBusy(true);
    try {
      await add({ data: { groupId, contact: form } });
      setForm(EMPTY);
      await qc.invalidateQueries({ queryKey: ["circles", groupId] });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!editingId || !validate(editForm)) return;
    setBusy(true);
    try {
      await update({ data: { contactId: editingId, contact: editForm } });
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

  const groupWide = groupWideByOwner(data.groupWide, data.me);
  const listedCount = groupWide.reduce((n, g) => n + g.contacts.length, 0);

  return (
    <AppShell heroSize="short" hero={<GroupHero group={g.group} isAdmin={g.isAdmin} compact />}>
      <GroupTabs groupId={groupId} isMember={g.isMember} isAdmin={g.isAdmin} title="Circles" />
      <p className="mb-5 text-sm text-muted-foreground">
        When you can't go, you choose who hears about it: people in your inner circle, group members, or the group-wide circle (everyone's inner circles together). Anyone you add here joins the group-wide circle automatically.
      </p>

      {data.isMember && (
        <Section title="My inner circle">
          <Card className="p-4">
            <ContactFields form={form} setForm={setForm} idPrefix="c">
              <Button disabled={busy} onClick={save}><Plus /> Add</Button>
            </ContactFields>
            <p className="mt-2 text-xs text-muted-foreground">Add an email, a phone number, or both, so we can reach them.</p>
          </Card>
          <div className="mt-3 flex flex-col gap-2">
            {data.mine.length === 0 ? (
              <Empty>Nobody yet. Add the friends and family you'd hand a game to first.</Empty>
            ) : (
              data.mine.map((c) =>
                editingId === c.id ? (
                  <Card key={c.id} className="p-3">
                    <ContactFields form={editForm} setForm={setEditForm} idPrefix={`e-${c.id}`}>
                      <Button variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                      <Button disabled={busy} onClick={saveEdit}>Save</Button>
                    </ContactFields>
                  </Card>
                ) : (
                  <Card key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                    <div className="min-w-0">
                      <p className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold">{c.firstName} {c.lastName}</span>{c.hasRowbird && <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-primary">Has Rowbird</span>}</p>
                      <p className="truncate text-xs text-muted-foreground">{[c.email, c.phone ? formatPhone(c.phone) : null].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="icon" variant="ghost" className="size-8" aria-label={`Edit ${c.firstName} ${c.lastName}`} onClick={() => { setEditingId(c.id); setEditForm({ firstName: c.firstName, lastName: c.lastName, email: c.email ?? "", phone: c.phone ? formatPhone(c.phone) : "" }); }}><Pencil /></Button>
                      <Button size="icon" variant="ghost" className="size-8" aria-label={`Remove ${c.firstName} ${c.lastName}`} onClick={() => drop(c)}><Trash2 /></Button>
                    </div>
                  </Card>
                ),
              )
            )}
          </div>
        </Section>
      )}

      <section className="mb-7">
        <h2 className="mb-2.5">
          <button
            type="button"
            aria-expanded={groupWideOpen.open}
            aria-controls="group-wide-circle"
            onClick={groupWideOpen.toggle}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span className="font-display text-lg font-bold">
              Group-wide circle
              <span className="ml-2 text-sm font-semibold text-muted-foreground">{listedCount} {listedCount === 1 ? "person" : "people"}</span>
            </span>
            <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${groupWideOpen.open ? "" : "-rotate-90"}`} />
          </button>
        </h2>
        {groupWideOpen.open && (
          <div id="group-wide-circle">
            {groupWide.length === 0 ? (
              <Empty>Nobody else has added anyone yet. You're in the group-wide circle automatically.</Empty>
            ) : (
              <div className="flex flex-col gap-2">
                {groupWide.map((group) => (
                  <Card key={group.ownerId} className="p-3">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      {group.ownerName}'s inner circle
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.contacts.map((c) => (
                        <span key={c.id} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold" title={[c.email, c.phone].filter(Boolean).join(" · ") || undefined}>
                          {c.firstName} {c.lastName}
                        </span>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Everyone in the group is part of this circle automatically, so your own inner circle isn't listed here.
            </p>
          </div>
        )}
      </section>
    </AppShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Copy, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Section } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { groupQuery } from "@/lib/queries";
import { PlanEditor } from "@/components/plan-editor";
import { applyDuesSplit, changeGroupSize, scheduleDraft, removeMember, resyncSchedule, saveSetup, updateMember } from "@/lib/groups.functions";
import { errMsg, formatMoneySafe, memberBg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/setup")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Season setup — Rowbird" },
      { name: "description", content: "Package, members, shares and dues." },
      { property: "og:title", content: "Season setup — Rowbird" },
      { property: "og:description", content: "Package, members, shares and dues." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupQuery(params.groupId)),
  component: SetupPage,
});

const ROLES = ["owner", "admin", "member", "friend"] as const;

function SetupPage() {
  const { groupId } = Route.useParams();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const save = useServerFn(saveSetup);
  const resync = useServerFn(resyncSchedule);
  const split = useServerFn(applyDuesSplit);
  const resize = useServerFn(changeGroupSize);
  const schedule = useServerFn(scheduleDraft);
  const [peopleCount, setPeopleCount] = useState(String(data.group.peopleCount));
  const [rebalance, setRebalance] = useState(false);
  const [draftTime, setDraftTime] = useState(() => {
    if (!data.group.draftScheduledAt) return "";
    const date = new Date(data.group.draftScheduledAt);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [f, setF] = useState({
    name: data.group.name,
    section: data.pkg.section,
    row: data.pkg.row,
    seats: data.pkg.seats.join(", "),
    extras: data.pkg.extras,
    cost: data.group.costCents ? String(data.group.costCents / 100) : "",
    tierHours: String(data.group.tierHours),
    paymentHours: String(data.group.paymentHours),
    transfersBy: data.group.transfersBy as "owner" | "holder",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["home"] });
    return qc.invalidateQueries({ queryKey: ["group", groupId] });
  };

  if (!data.isAdmin) return <AppShell title={data.group.name} back={<GroupBack />}><p>Only admins can change setup.</p></AppShell>;

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    try {
      await save({
        data: {
          groupId,
          name: f.name,
          section: f.section,
          row: f.row,
          seats: f.seats.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean),
          extras: f.extras,
          costCents: Math.round((Number(f.cost) || 0) * 100),
          tierHours: Math.max(1, Number(f.tierHours) || 24),
          paymentHours: Math.max(1, Number(f.paymentHours) || 4),
          transfersBy: f.transfersBy,
        },
      });
      await refresh();
      toast.success("Setup saved");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(null);
  }

  async function onResync() {
    setBusy("sync");
    const r = await resync({ data: { groupId } });
    setBusy(null);
    if (r.error) { toast.error(r.error); return; }
    await refresh();
    toast.success(`${r.total} home games loaded${r.moved ? `, ${r.moved} moved` : ""}`);
  }

  async function onSplit() {
    setBusy("split");
    try {
      await split({ data: { groupId } });
      await refresh();
      toast.success("Dues split by share");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(null);
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("Link copied"));

  return (
    <AppShell title={data.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />

      <Section title="Invite people">
        <p className="mb-3 text-sm text-muted-foreground">{data.members.filter((m) => m.roles.some((r) => r !== "friend")).length} of {data.group.peopleCount} people joined to split the plan</p>
        <Card className="space-y-3 p-4">
          {data.group.memberCode && (
            <InviteRow label="Members (share the seats)" url={`${origin}/join/${data.group.memberCode}`} onCopy={copy} />
          )}
          {data.group.friendCode && (
            <InviteRow label="Friends (get offers)" url={`${origin}/join/${data.group.friendCode}`} onCopy={copy} />
          )}
        </Card>
        <div className="mt-3 divide-y">
          {data.invitations.map((invitation) => {
            const url = `${origin}/auth?invite=${invitation.id}&redirect=${encodeURIComponent(`/join/${data.group.memberCode}`)}`;
            const subject = `Join ${data.group.name} on Rowbird`;
            const body = `Hi${invitation.name ? ` ${invitation.name}` : ""},\n\nJoin our season-ticket group ${data.group.name} on Rowbird:\n${url}\n\nThis link is just for you: create your account (or sign in), then join the group.`;
            return <div key={invitation.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="break-words font-semibold">{invitation.name || invitation.email}</p><p className="break-all text-sm text-muted-foreground">{invitation.name ? `${invitation.email} · ` : ""}{invitation.accepted_at ? "Joined" : "Ready to invite"}</p></div>
              {!invitation.accepted_at && <Button variant="outline" size="sm" asChild><a href={`mailto:${encodeURIComponent(invitation.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Mail className="size-4" /> Email draft</a></Button>}
              {!invitation.accepted_at && <Button variant="outline" size="sm" onClick={() => copy(url)}>Copy invite link</Button>}
            </div>;
          })}
        </div>
      </Section>

      <Section title="Plan & handout">
        <PlanEditor
          groupId={groupId}
          teamId={data.group.team?.id ?? null}
          planType={data.group.planType}
          assignMethod={data.group.assignMethod}
          selectedGameIds={data.selectedGameIds}
          onSaved={refresh}
        />
      </Section>

      <Section title="Group size">
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          if (rebalance && !confirm("Give members equal shares and split season dues evenly across the planned group size? Recorded payments and assigned games stay unchanged.")) return;
          setBusy("resize");
          try { await resize({ data: { groupId, peopleCount: Number(peopleCount), rebalance } }); await refresh(); setRebalance(false); toast.success("Group size saved"); }
          catch (error) { toast.error(errMsg(error)); } finally { setBusy(null); }
        }}>
          <Label htmlFor="planned-people">People splitting the season</Label>
          <Input id="planned-people" type="number" min={Math.max(1, data.members.filter((m) => m.roles.some((r) => r !== "friend")).length)} max={12} required value={peopleCount} onChange={(event) => setPeopleCount(event.target.value)} className="max-w-40" />
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={rebalance} onCheckedChange={(value) => setRebalance(value === true)} /> Rebalance shares and season dues equally</label>
          <Button type="submit" disabled={busy === "resize"}>{busy === "resize" ? "Saving…" : "Save group size"}</Button>
        </form>
      </Section>

      {data.group.assignMethod === "draft" && (
        <Section title="Draft time">
          <p className="mb-3 text-sm text-muted-foreground">Members get an alert when you set or change the time. It appears on their Home page six hours before the draft.</p>
          <form className="space-y-3" onSubmit={async (event) => {
            event.preventDefault(); setBusy("schedule");
            try { await schedule({ data: { groupId, scheduledAt: draftTime ? new Date(draftTime).toISOString() : null } }); await refresh(); toast.success(draftTime ? "Draft scheduled" : "Draft schedule cleared"); }
            catch (error) { toast.error(errMsg(error)); } finally { setBusy(null); }
          }}>
            <Label htmlFor="draft-time">Scheduled start ({Intl.DateTimeFormat().resolvedOptions().timeZone})</Label>
            <Input id="draft-time" type="datetime-local" value={draftTime} onChange={(event) => setDraftTime(event.target.value)} className="max-w-sm" />
            {data.group.draftStartError && <p className="text-sm text-accent">{data.group.draftStartError}</p>}
            <div className="flex gap-2"><Button type="submit" disabled={busy === "schedule"}>{busy === "schedule" ? "Saving…" : "Save draft time"}</Button><Button type="button" variant="ghost" onClick={() => setDraftTime("")}>Clear time</Button></div>
          </form>
        </Section>
      )}

      <form onSubmit={onSave}>
        <Section title="Package">
          <Card className="space-y-4 p-4">
            <div className="space-y-1.5"><Label htmlFor="name">Group name</Label><Input id="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="section">Section</Label><Input id="section" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="row">Row</Label><Input id="row" value={f.row} onChange={(e) => setF({ ...f, row: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="seats">Seats</Label><Input id="seats" placeholder="5, 6, 7, 8" value={f.seats} onChange={(e) => setF({ ...f, seats: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="extras">Extras</Label><Input id="extras" placeholder="Parking pass, lot C" value={f.extras} onChange={(e) => setF({ ...f, extras: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="cost">Season cost ($)</Label><Input id="cost" inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></div>
          </Card>
        </Section>
        <Section title="Rules">
          <Card className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="tier">Hours per offer round</Label><Input id="tier" inputMode="numeric" value={f.tierHours} onChange={(e) => setF({ ...f, tierHours: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="pay">Hours to pay</Label><Input id="pay" inputMode="numeric" value={f.paymentHours} onChange={(e) => setF({ ...f, paymentHours: e.target.value })} /></div>
            </div>
            <p className="text-xs text-muted-foreground">Both get shorter automatically close to game day (1 hour to pay within a day of the game).</p>
            <div className="space-y-1.5">
              <Label>Who sends tickets in Ticketmaster</Label>
              <Select value={f.transfersBy} onValueChange={(v) => setF({ ...f, transfersBy: v as "owner" | "holder" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">The owner (one account)</SelectItem>
                  <SelectItem value="holder">Whoever holds the game</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Card>
        </Section>
        <Button type="submit" className="mb-7 h-11 w-full" disabled={busy === "save"}>{busy === "save" ? "Saving…" : "Save setup"}</Button>
      </form>

      <Section title="Schedule">
        <Card className="flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{data.group.team?.name ?? "No team"} · {data.games.length} home games</p>
            <p className="text-sm text-muted-foreground">
              {data.group.team?.games_synced_at ? `Last checked ${new Date(data.group.team.games_synced_at).toLocaleString()}` : "Not loaded yet"} · rechecked daily
            </p>
          </div>
          <Button variant="outline" onClick={onResync} disabled={busy === "sync"}><RefreshCw className={busy === "sync" ? "animate-spin" : ""} /> Resync</Button>
        </Card>
      </Section>

      <Section
        title="Members"
        action={<Button size="sm" variant="outline" onClick={onSplit} disabled={busy === "split"}>Split cost by share</Button>}
      >
        <div className="space-y-2">
          {data.members.map((m) => (
            <MemberRow key={m.userId} groupId={groupId} member={m} isMe={m.userId === data.me} onSaved={refresh} />
          ))}
        </div>
      </Section>
    </AppShell>
  );
}

function InviteRow({ label, url, onCopy }: { label: string; url: string; onCopy: (u: string) => void }) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{label}</p>
      <div className="flex gap-2">
        <Input readOnly value={url} className="font-mono text-xs" aria-label={label} />
        <Button type="button" variant="outline" size="icon" onClick={() => onCopy(url)} aria-label={`Copy ${label} link`}><Copy /></Button>
      </div>
    </div>
  );
}

function MemberRow({
  groupId, member, isMe, onSaved,
}: {
  groupId: string;
  member: { userId: string; name: string; shareWeight: number; duesCents: number; color: number; roles: string[] };
  isMe: boolean;
  onSaved: () => void;
}) {
  const update = useServerFn(updateMember);
  const remove = useServerFn(removeMember);
  const [roles, setRoles] = useState<string[]>(member.roles);
  const [share, setShare] = useState(String(member.shareWeight));
  const [dues, setDues] = useState(member.duesCents ? String(member.duesCents / 100) : "");
  const [busy, setBusy] = useState(false);
  const dirty = roles.join() !== member.roles.join() || share !== String(member.shareWeight) || dues !== (member.duesCents ? String(member.duesCents / 100) : "");

  async function onSave() {
    setBusy(true);
    try {
      await update({
        data: { groupId, userId: member.userId, shareWeight: Number(share) || 0, duesCents: Math.round((Number(dues) || 0) * 100), roles: roles as ("owner" | "admin" | "member" | "friend")[] },
      });
      onSaved();
      toast.success("Saved");
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  }

  return (
    <Card className="space-y-3 p-3">
      <div className="flex items-center gap-2">
        <span className={`size-3 rounded-full ${memberBg(member.color)}`} />
        <p className="font-semibold">{member.name || "New member"}{isMe ? " (you)" : ""}</p>
        <span className="ml-auto font-mono text-xs text-muted-foreground">dues {formatMoneySafe(member.duesCents)}</span>
      </div>
      <div className="flex flex-wrap gap-3">
        {ROLES.map((r) => (
          <label key={r} className="flex items-center gap-1.5 text-sm capitalize">
            <Checkbox checked={roles.includes(r)} onCheckedChange={(c) => setRoles(c ? [...roles, r] : roles.filter((x) => x !== r))} aria-label={`${member.name} ${r}`} />
            {r}
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1"><Label className="text-xs" htmlFor={`share-${member.userId}`}>Share (weight)</Label><Input id={`share-${member.userId}`} inputMode="decimal" value={share} onChange={(e) => setShare(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs" htmlFor={`dues-${member.userId}`}>Dues ($)</Label><Input id={`dues-${member.userId}`} inputMode="decimal" value={dues} onChange={(e) => setDues(e.target.value)} /></div>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={onSave} disabled={!dirty || busy || roles.length === 0}>Save</Button>
        {!member.roles.includes("owner") && (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => {
            if (!confirm(`Remove ${member.name || "this person"} from the group?`)) return;
            try { await remove({ data: { groupId, userId: member.userId } }); onSaved(); } catch (e) { toast.error(errMsg(e)); }
          }}>Remove</Button>
        )}
      </div>
    </Card>
  );
}

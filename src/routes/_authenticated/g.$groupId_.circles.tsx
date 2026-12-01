import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { circlesQuery, groupQuery } from "@/lib/queries";
import { createCircle, deleteCircle, leaveCircles, setCircleMember } from "@/lib/groups.functions";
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

function CirclesPage() {
  const { groupId } = Route.useParams();
  const qc = useQueryClient();
  const { data: g } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(circlesQuery(groupId));
  const create = useServerFn(createCircle);
  const del = useServerFn(deleteCircle);
  const setMember = useServerFn(setCircleMember);
  const leave = useServerFn(leaveCircles);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"inner" | "outer" | "group">("inner");
  const refresh = () => qc.invalidateQueries({ queryKey: ["circles", groupId] });
  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); await refresh(); } catch (e) { toast.error(errMsg(e)); }
  };

  const mine = data.circles.filter((c) => c.scope === "mine");
  const shared = data.circles.filter((c) => c.scope === "group");

  return (
    <AppShell title={g.group.name} back={<GroupBack />}>
      <GroupTabs groupId={groupId} isMember={g.isMember} isAdmin={g.isAdmin} />
      <p className="mb-5 text-sm text-muted-foreground">
        When you can't go, offers go to your inner circle first, then group members, then group members' inner circles. To add someone who isn't in the group, send them the friend invite link from Setup.
      </p>

      {data.isMember && (
        <Section title="Add a circle">
          <Card className="flex flex-wrap gap-2 p-3">
            <Input aria-label="Circle name" placeholder="Family" value={name} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1" />
            <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
              <SelectTrigger className="w-40" aria-label="Circle type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="inner">My inner circle</SelectItem>
                <SelectItem value="outer">My outer circle</SelectItem>
                {data.isAdmin && <SelectItem value="group">Group outer circle</SelectItem>}
              </SelectContent>
            </Select>
            <Button
              onClick={() => name.trim() && run(async () => {
                await create({ data: { groupId, name: name.trim(), kind: kind === "group" ? "outer" : kind, scope: kind === "group" ? "group" : "mine" } });
                setName("");
              })}
            >
              Add
            </Button>
          </Card>
        </Section>
      )}

      <CircleList title="My circles" circles={mine} people={data.people} editable onToggle={(cid, uid, add) => run(() => setMember({ data: { circleId: cid, userId: uid, add } }))} onDelete={(cid) => run(() => del({ data: { circleId: cid } }))} />
      <CircleList title="Group circles" circles={shared} people={data.people} editable={data.isAdmin} onToggle={(cid, uid, add) => run(() => setMember({ data: { circleId: cid, userId: uid, add } }))} onDelete={(cid) => run(() => del({ data: { circleId: cid } }))} />

      {data.inCircles > 0 && (
        <Section title="Your place in circles">
          <Card className="flex items-center gap-3 p-3">
            <p className="flex-1 text-sm">You're in {data.inCircles} circle{data.inCircles > 1 ? "s" : ""} here.</p>
            <Button variant="outline" size="sm" onClick={() => confirm("Leave every circle in this group? You'll stop getting offers from them.") && run(() => leave({ data: { groupId } }))}>Leave circles</Button>
          </Card>
        </Section>
      )}
    </AppShell>
  );
}

function CircleList({
  title, circles, people, editable, onToggle, onDelete,
}: {
  title: string;
  circles: { id: string; name: string; kind: string; members: { userId: string; name: string }[] }[];
  people: { userId: string; name: string }[];
  editable: boolean;
  onToggle: (circleId: string, userId: string, add: boolean) => void;
  onDelete: (circleId: string) => void;
}) {
  return (
    <Section title={title}>
      {circles.length === 0 ? (
        <Empty>No circles yet.</Empty>
      ) : (
        <div className="space-y-2">
          {circles.map((c) => {
            const others = people.filter((p) => !c.members.some((m) => m.userId === p.userId));
            return (
              <Card key={c.id} className="p-3">
                <div className="mb-2 flex items-center gap-2">
                  <p className="font-semibold">{c.name}</p>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase">{c.kind}</span>
                  {editable && <Button size="icon" variant="ghost" className="ml-auto size-7" aria-label={`Delete ${c.name}`} onClick={() => confirm(`Delete ${c.name}?`) && onDelete(c.id)}><Trash2 /></Button>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.members.map((m) => (
                    <span key={m.userId} className="flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                      {m.name || "Member"}
                      {editable && <button type="button" aria-label={`Remove ${m.name} from ${c.name}`} onClick={() => onToggle(c.id, m.userId, false)}><X className="size-3" /></button>}
                    </span>
                  ))}
                  {c.members.length === 0 && <span className="text-xs text-muted-foreground">Nobody yet</span>}
                </div>
                {editable && others.length > 0 && (
                  <Select value="" onValueChange={(v) => onToggle(c.id, v, true)}>
                    <SelectTrigger className="mt-2 h-8 w-48 text-xs" aria-label={`Add someone to ${c.name}`}><SelectValue placeholder="Add someone…" /></SelectTrigger>
                    <SelectContent>
                      {others.map((p) => <SelectItem key={p.userId} value={p.userId}>{p.name || "New member"}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </Section>
  );
}

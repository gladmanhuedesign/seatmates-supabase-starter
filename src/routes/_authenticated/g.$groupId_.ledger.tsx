import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { GroupHero } from "@/components/group-hero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { groupQuery, ledgerQuery } from "@/lib/queries";
import { recordDues } from "@/lib/groups.functions";
import { errMsg, formatMoneySafe } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/ledger")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Ledger — Rowbird" },
      { name: "description", content: "Season dues and every game payment." },
      { property: "og:title", content: "Ledger — Rowbird" },
      { property: "og:description", content: "Season dues and every game payment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const g = await context.queryClient.ensureQueryData(groupQuery(params.groupId));
    if (!g.isAdmin) throw redirect({ to: "/g/$groupId", params: { groupId: params.groupId } });
    await context.queryClient.ensureQueryData(ledgerQuery(params.groupId));
  },
  component: LedgerPage,
});

const METHODS = ["Cash", "Venmo", "Cash App", "PayPal", "Zelle", "Check", "Other"];

const REASON: Record<string, string> = { dues: "Dues", game: "Game", sale: "Sale" };

function LedgerPage() {
  const { groupId } = Route.useParams();
  const { data: g } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(ledgerQuery(groupId));
  return (
    <AppShell back={<GroupBack />} heroSize="short" hero={<GroupHero group={g.group} isAdmin={g.isAdmin} compact />}>
      <GroupTabs groupId={groupId} isMember={g.isMember} isAdmin={g.isAdmin} />
      <Section title="Season dues">
        <div className="space-y-2">
          {data.dues.map((d) => (
            <DuesRow key={d.userId} groupId={groupId} row={d} canRecord={g.isAdmin} />
          ))}
        </div>
      </Section>
      <Section title="Payments">
        {data.entries.length === 0 ? (
          <Empty>No payments yet. Completed handoffs show up here automatically.</Empty>
        ) : (
          <Card className="divide-y">
            {data.entries.map((e) => (
              <div key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{e.from || "Someone"} → {e.to || "Owner"}</p>
                  <p className="text-xs text-muted-foreground">
                    {REASON[e.reason] ?? e.reason}{e.app ? ` · ${e.app}` : ""} · {new Date(e.createdAt).toLocaleDateString()}{e.note ? ` · ${e.note}` : ""}
                  </p>
                </div>
                <p className="font-mono text-sm font-semibold">{formatMoneySafe(e.amountCents)}</p>
              </div>
            ))}
          </Card>
        )}
      </Section>
    </AppShell>
  );
}

function DuesRow({ groupId, row, canRecord }: { groupId: string; row: { userId: string; name: string; duesCents: number; paidCents: number }; canRecord: boolean }) {
  const qc = useQueryClient();
  const record = useServerFn(recordDues);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const pct = row.duesCents ? Math.min(100, (row.paidCents / row.duesCents) * 100) : 0;
  async function onRecord() {
    const cents = Math.round(Number(amount) * 100);
    if (!cents || cents < 0) { toast.error("Enter an amount"); return; }
    if (!method) { toast.error("Choose how they paid"); return; }
    try {
      await record({ data: { groupId, userId: row.userId, amountCents: cents, app: method, ...(note.trim() ? { note: note.trim() } : {}) } });
      await qc.invalidateQueries({ queryKey: ["ledger", groupId] });
      setAmount("");
      setMethod("");
      setNote("");
      setOpen(false);
      toast.success("Payment recorded");
    } catch (e) {
      toast.error(errMsg(e));
    }
  }
  return (
    <Card className="p-3">
      <div className="flex items-baseline gap-2">
        <p className="font-semibold">{row.name || "Member"}</p>
        <p className="ml-auto font-mono text-sm">{formatMoneySafe(row.paidCents)} / {formatMoneySafe(row.duesCents)}</p>
      </div>
      <Progress value={pct} className="mt-2 h-2" aria-label={`${row.name} dues paid`} />
      {canRecord && (open ? (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input inputMode="decimal" placeholder="Amount ($)" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={`Amount paid by ${row.name}`} />
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger aria-label={`How ${row.name} paid`}><SelectValue placeholder="How they paid" /></SelectTrigger>
              <SelectContent>
                {METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Input placeholder="Note (optional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
          <div className="flex gap-2">
            <Button className="flex-1" onClick={onRecord}>Mark as paid</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="mt-1 px-0 text-primary" onClick={() => setOpen(true)}>Record a dues payment</Button>
      ))}
    </Card>
  );
}

import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell, Card, Empty, Section } from "@/components/app-shell";
import { GroupBack, GroupTabs } from "@/components/group-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { groupQuery, ledgerQuery } from "@/lib/queries";
import { recordDues } from "@/lib/groups.functions";
import { errMsg, formatMoneySafe } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/g/$groupId_/ledger")({
  head: () => ({
    meta: [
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

const REASON: Record<string, string> = { dues: "Dues", game: "Game", sale: "Sale" };

function LedgerPage() {
  const { groupId } = Route.useParams();
  const { data: g } = useSuspenseQuery(groupQuery(groupId));
  const { data } = useSuspenseQuery(ledgerQuery(groupId));
  return (
    <AppShell title={g.group.name} back={<GroupBack />}>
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
  const [open, setOpen] = useState(false);
  const pct = row.duesCents ? Math.min(100, (row.paidCents / row.duesCents) * 100) : 0;
  async function onRecord() {
    const cents = Math.round(Number(amount) * 100);
    if (!cents || cents < 0) { toast.error("Enter an amount"); return; }
    try {
      await record({ data: { groupId, userId: row.userId, amountCents: cents } });
      await qc.invalidateQueries({ queryKey: ["ledger", groupId] });
      setAmount("");
      setOpen(false);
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
        <div className="mt-2 flex gap-2">
          <Input inputMode="decimal" placeholder="Amount ($)" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={`Dues payment from ${row.name}`} />
          <Button onClick={onRecord}>Record</Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="mt-1 px-0 text-primary" onClick={() => setOpen(true)}>Record a dues payment</Button>
      ))}
    </Card>
  );
}

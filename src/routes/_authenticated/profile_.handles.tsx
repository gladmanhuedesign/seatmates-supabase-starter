import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell, Card, Section } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meQuery } from "@/lib/queries";
import { updateHandles } from "@/lib/account.functions";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/profile_/handles")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Payment handles — Rowbird" },
      { name: "description", content: "The Venmo, Cash App, PayPal and Zelle details a buyer sees during a handoff." },
      { property: "og:title", content: "Payment handles — Rowbird" },
      { property: "og:description", content: "The Venmo, Cash App, PayPal and Zelle details a buyer sees during a handoff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery()),
  component: HandlesPage,
});

function HandlesPage() {
  const { data: me } = useSuspenseQuery(meQuery());
  const qc = useQueryClient();
  const save = useServerFn(updateHandles);
  const [f, setF] = useState({
    venmo: me.venmo ?? "",
    cashapp: me.cashapp ?? "",
    paypal: me.paypal ?? "",
    zelle: me.zelle ?? "",
  });
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await save({ data: f });
      await qc.invalidateQueries();
      toast.success("Payment handles saved");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(false);
  }

  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={f[k]} onChange={set(k)} {...props} />
    </div>
  );

  return (
    <AppShell title="Payment handles" back>
      <form onSubmit={onSave}>
        <Card className="space-y-4 p-4">
          <p className="text-sm text-muted-foreground">
            Only shown to a buyer during an active handoff with you.
          </p>
          {field("venmo", "Venmo username", { placeholder: "@username" })}
          {field("cashapp", "Cash App $cashtag", { placeholder: "$cashtag" })}
          {field("paypal", "PayPal.me username", { placeholder: "username" })}
          {field("zelle", "Zelle email or phone", { placeholder: "you@example.com" })}
          <p className="text-xs text-muted-foreground">
            Personal Venmo accounts are meant for friends and family payments.
          </p>
        </Card>
        <Button type="submit" className="mt-4 h-11 w-full" disabled={busy}>
          {busy ? "Saving…" : "Save handles"}
        </Button>
      </form>
      <Section title="Money stays outside Rowbird">
        <p className="text-sm text-muted-foreground">
          Rowbird never moves money. These handles are just so the other person knows where to send it, and you both
          confirm it arrived before a trade or handoff completes.
        </p>
      </Section>
    </AppShell>
  );
}

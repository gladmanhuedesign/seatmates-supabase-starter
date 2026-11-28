import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Card, Section } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meQuery } from "@/lib/queries";
import { updateProfile } from "@/lib/profile.functions";
import { amSiteAdmin } from "@/lib/waitlist.functions";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Rowbird" },
      { name: "description", content: "Your name, ticket email and payment handles." },
      { property: "og:title", content: "Profile — Rowbird" },
      { property: "og:description", content: "Your name, ticket email and payment handles." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery()),
  component: ProfilePage,
});

function ProfilePage() {
  const { data: me } = useSuspenseQuery(meQuery());
  const qc = useQueryClient();
  const navigate = useNavigate();
  const save = useServerFn(updateProfile);
  const [f, setF] = useState({
    first_name: me.first_name ?? "",
    last_name: me.last_name ?? "",
    avatar_url: me.avatar_url ?? "",
    transfer_email: me.transfer_email ?? "",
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
      toast.success("Profile saved");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(false);
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={f[k]} onChange={set(k)} {...props} />
    </div>
  );

  return (
    <AppShell title="Profile">
      <form onSubmit={onSave}>
        <Section title="About you">
          <Card className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3">
              {field("first_name", "First name", { required: true, maxLength: 40, autoComplete: "given-name" })}
              {field("last_name", "Last name", { required: true, maxLength: 40, autoComplete: "family-name" })}
            </div>
            {field("avatar_url", "Photo link (optional)", { type: "url", placeholder: "https://…" })}
            {field("transfer_email", "Email for ticket transfers", { type: "email", placeholder: "the email on your Ticketmaster account" })}
          </Card>
        </Section>
        <Section title="Get paid">
          <Card className="space-y-4 p-4">
            <p className="text-sm text-muted-foreground">Only shown to a buyer during an active handoff with you.</p>
            {field("venmo", "Venmo username", { placeholder: "@username" })}
            {field("cashapp", "Cash App $cashtag", { placeholder: "$cashtag" })}
            {field("paypal", "PayPal.me username", { placeholder: "username" })}
            {field("zelle", "Zelle email or phone", { placeholder: "you@example.com" })}
            <p className="text-xs text-muted-foreground">Personal Venmo accounts are meant for friends and family payments.</p>
          </Card>
        </Section>
        <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button>
      </form>
      <AdminLink />
      <Button variant="ghost" className="mt-6 w-full text-destructive" onClick={signOut}>Sign out</Button>
    </AppShell>
  );
}

function AdminLink() {
  const check = useServerFn(amSiteAdmin);
  const { data } = useQuery({ queryKey: ["site-admin"], queryFn: () => check() });
  if (!data?.admin) return null;
  return (
    <Button asChild variant="outline" className="mt-6 w-full">
      <Link to="/admin">Admin · Waitlist</Link>
    </Button>
  );
}

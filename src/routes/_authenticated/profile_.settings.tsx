import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Card, Section } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { meQuery } from "@/lib/queries";
import { changePassword, deleteAccount, updateSettings } from "@/lib/account.functions";
import { errMsg } from "@/lib/format";

const emailQuery = {
  queryKey: ["auth-email"],
  queryFn: async () => (await supabase.auth.getUser()).data.user?.email ?? null,
};

export const Route = createFileRoute("/_authenticated/profile_/settings")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Settings — Rowbird" },
      { name: "description", content: "Password, ticket transfer email, the emails you get, and deleting your account." },
      { property: "og:title", content: "Settings — Rowbird" },
      { property: "og:description", content: "Password, ticket transfer email, the emails you get, and deleting your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery()),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: email } = useQuery(emailQuery);
  const qc = useQueryClient();
  const saveSettings = useServerFn(updateSettings);
  const [f, setF] = useState({
    transfer_email: me.transfer_email ?? "",
    notify_offers: me.notify_offers,
    notify_trades: me.notify_trades,
    notify_group: me.notify_group,
  });
  const [busy, setBusy] = useState(false);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSettings({ data: f });
      await qc.invalidateQueries();
      toast.success("Settings saved");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(false);
  }

  return (
    <AppShell title="Settings" back>
      <form onSubmit={onSave}>
        <Section title="Ticket transfers">
          <Card className="space-y-1.5 p-4">
            <Label htmlFor="transfer_email">Email used to send you tickets</Label>
            <Input
              id="transfer_email"
              type="email"
              value={f.transfer_email}
              onChange={(e) => setF({ ...f, transfer_email: e.target.value })}
              placeholder="the email on your Ticketmaster account"
            />
            <p className="text-xs text-muted-foreground">Shown to the person handing you a game.</p>
          </Card>
        </Section>

        <Section title="Emails you get">
          <Card className="divide-y p-0">
            <PrefRow
              label="Game offers and handoffs"
              hint="Someone offers you a game, claims one, or sends you tickets."
              checked={f.notify_offers}
              onChange={(v) => setF({ ...f, notify_offers: v })}
            />
            <PrefRow
              label="Trades"
              hint="Trade proposals, counters and confirmations."
              checked={f.notify_trades}
              onChange={(v) => setF({ ...f, notify_trades: v })}
            />
            <PrefRow
              label="Group news"
              hint="New members, drafts, moved games and dues."
              checked={f.notify_group}
              onChange={(v) => setF({ ...f, notify_group: v })}
            />
          </Card>
          <p className="mt-2 text-xs text-muted-foreground">
            Alerts inside Rowbird always arrive — these only switch the emails off.
          </p>
        </Section>

        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </Button>
      </form>

      <Section title="Password">
        <PasswordCard />
      </Section>

      <Section title="Delete account">
        <DeleteCard email={email ?? undefined} />
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          See our <Link to="/privacy" hash="how-long-we-keep-information" className="text-primary underline underline-offset-2">Privacy Policy</Link> for what's deleted and what stays in your groups' history.
        </p>
      </Section>
    </AppShell>
  );
}

function PrefRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function PasswordCard() {
  const change = useServerFn(changePassword);
  const [f, setF] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await change({ data: f });
      setF({ currentPassword: "", newPassword: "" });
      toast.success("Password changed");
    } catch (err) {
      toast.error(errMsg(err));
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit}>
      <Card className="space-y-3 p-4">
        <div className="space-y-1.5">
          <Label htmlFor="currentPassword">Current password</Label>
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            value={f.currentPassword}
            onChange={(e) => setF({ ...f, currentPassword: e.target.value })}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={f.newPassword}
            onChange={(e) => setF({ ...f, newPassword: e.target.value })}
            required
          />
          <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        </div>
        <Button type="submit" variant="outline" disabled={busy}>
          {busy ? "Changing…" : "Change password"}
        </Button>
      </Card>
    </form>
  );
}

function DeleteCard({ email }: { email?: string | undefined }) {
  const del = useServerFn(deleteAccount);
  const qc = useQueryClient();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    setBusy(true);
    try {
      await del({ data: { confirmEmail: typed } });
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      window.location.assign("/auth");
    } catch (err) {
      toast.error(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Card className="border-destructive/40 p-4">
      <p className="text-sm font-semibold">Delete your account</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Your name, photo, preferences and messages are removed, and you give up any games you hold.
        If you're the only owner of a group, hand ownership over first.
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="mt-3 text-destructive">
            Delete account
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Type your email to confirm</AlertDialogTitle>
            <AlertDialogDescription>
              This can't be undone. Type {email ? <span className="font-mono">{email}</span> : "your email"} below,
              then delete.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            type="email"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={email ?? "you@example.com"}
            autoComplete="off"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my account</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy || !typed.trim()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void onDelete();
              }}
            >
              {busy ? "Deleting…" : "Delete my account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

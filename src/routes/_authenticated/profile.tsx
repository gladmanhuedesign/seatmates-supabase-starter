import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronRight,
  CreditCard,
  HelpCircle,
  LogOut,
  Settings,
  ShieldCheck,
  UserRound,
  FileText,
  Shield,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { MemberAvatar } from "@/components/member-avatar";
import { meQuery } from "@/lib/queries";
import { amSiteAdmin } from "@/lib/waitlist.functions";

export const Route = createFileRoute("/_authenticated/profile")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Profile — Rowbird" },
      { name: "description", content: "Your name, photo, settings, payment handles and help." },
      { property: "og:title", content: "Profile — Rowbird" },
      { property: "og:description", content: "Your name, photo, settings, payment handles and help." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery()),
  component: ProfileHub,
});

function ProfileHub() {
  const { data: me } = useSuspenseQuery(meQuery());
  const email = me.authEmail;
  const { data: admin } = useQuery({ queryKey: ["site-admin"], queryFn: () => check() });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const check = useServerFn(amSiteAdmin);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <AppShell title="Profile">
      <Card className="mb-5 flex items-center gap-4 p-4">
        <MemberAvatar name={me.display_name} avatar={me.avatar} size={64} />
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-extrabold">{me.display_name || "Add your name"}</p>
          <p className="truncate text-sm text-muted-foreground">{email ?? "Signed in"}</p>
        </div>
      </Card>

      <div className="flex flex-col gap-2.5">
        <Row to="/profile/edit" icon={UserRound} label="Profile" hint="Name and photo" />
        <Row to="/profile/settings" icon={Settings} label="Settings" hint="Password, ticket email, emails you get, delete account" />
        <Row to="/profile/friend-history" icon={CreditCard} label="Friend handoffs" hint="Your private games and payments with friends" />
        <Row to="/profile/handles" icon={CreditCard} label="Payment handles" hint="Venmo, Cash App, PayPal, Zelle" />
        <Row to="/profile/help" icon={HelpCircle} label="Help" hint="How Rowbird works and how to reach us" />
        <Row to="/terms" icon={FileText} label="Terms of Service" hint="Terms for using Rowbird" />
        <Row to="/privacy" icon={Shield} label="Privacy Policy" hint="Your information and privacy choices" />
        {admin?.admin && <Row to="/admin" icon={ShieldCheck} label="Admin · Waitlist" hint="Approve people waiting for access" />}
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3.5 text-left font-semibold text-destructive transition hover:bg-secondary"
        >
          <LogOut className="size-5 shrink-0" />
          <span className="min-w-0 flex-1">Sign out</span>
        </button>
      </div>
    </AppShell>
  );
}

function Row({
  to,
  icon: Icon,
  label,
  hint,
}: {
  to: "/profile/friend-history" | "/profile/edit" | "/profile/settings" | "/profile/handles" | "/profile/help" | "/admin" | "/terms" | "/privacy";
  icon: typeof UserRound;
  label: string;
  hint: string;
}) {
  return (
    <Link
      to={to}
      className="flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3.5 transition hover:bg-secondary"
    >
      <Icon className="size-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{hint}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

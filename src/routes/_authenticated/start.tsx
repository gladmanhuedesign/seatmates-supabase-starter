import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { KeyRound, Plus } from "lucide-react";
import { useState } from "react";
import { AppShell, Card } from "@/components/app-shell";
import { JoinCodeDialog } from "@/components/group-switcher";
import { groupsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/start")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Get started — Rowbird" },
      { name: "description", content: "Start a group for your season tickets, or join one with an invite." },
      { property: "og:title", content: "Get started — Rowbird" },
      { property: "og:description", content: "Start a group for your season tickets, or join one with an invite." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const groups = await context.queryClient.ensureQueryData(groupsQuery());
    const first = groups[0];
    if (first) throw redirect({ to: "/g/$groupId", params: { groupId: first.id } });
  },
  component: StartPage,
});

function StartPage() {
  const [joinOpen, setJoinOpen] = useState(false);
  return (
    <AppShell title="Welcome to Rowbird">
      <p className="mb-6 max-w-xl text-muted-foreground">Rowbird is built around your season-ticket group. Start one, or join the one you were invited to.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link to="/groups/new" className="group">
          <Card className="h-full p-6 transition group-hover:border-primary">
            <span className="mb-4 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="size-6" /></span>
            <p className="font-display text-2xl font-extrabold">Start a group</p>
            <p className="mt-1 text-sm text-muted-foreground">I'm the account holder and want to split my season tickets.</p>
          </Card>
        </Link>
        <button type="button" onClick={() => setJoinOpen(true)} className="group text-left">
          <Card className="h-full p-6 transition group-hover:border-primary">
            <span className="mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground"><KeyRound className="size-6" /></span>
            <p className="font-display text-2xl font-extrabold">Join a group</p>
            <p className="mt-1 text-sm text-muted-foreground">I have an invite link or code.</p>
          </Card>
        </button>
      </div>
      <JoinCodeDialog open={joinOpen} onOpenChange={setJoinOpen} />
    </AppShell>
  );
}

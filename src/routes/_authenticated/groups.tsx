import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, Plus, UsersRound } from "lucide-react";
import { AppShell, Card, Empty } from "@/components/app-shell";
import { TeamBadge } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { groupsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/groups")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Groups — Rowbird" },
      { name: "description", content: "Open your season-ticket groups or start a new one." },
      { property: "og:title", content: "Groups — Rowbird" },
      { property: "og:description", content: "Open your season-ticket groups or start a new one." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(groupsQuery()),
  component: GroupsPage,
});

function GroupsPage() {
  const { data: groups } = useSuspenseQuery(groupsQuery());

  return (
    <AppShell
      title="Groups"
      action={
        <Button asChild size="sm">
          <Link to="/groups/new"><Plus /> New group</Link>
        </Button>
      }
    >
      {groups.length === 0 ? (
        <Empty>Create a group for your season tickets, or open an invite link someone sent you.</Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {groups.map((group) => (
            <Link key={group.id} to="/g/$groupId" params={{ groupId: group.id }}>
              <Card className="flex items-center gap-3 p-3">
                <TeamBadge leagueId={group.leagueId} colors={group.colors} size={44} className="shrink-0" />
                {!group.colors && (group.logo ? (
                  <img src={group.logo} alt="" className="size-11 shrink-0 object-contain" />
                ) : (
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <UsersRound className="size-5" />
                  </div>
                ))}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{group.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {group.team ?? "No team"} · {group.season} · {group.roles.join(", ")}
                  </p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}

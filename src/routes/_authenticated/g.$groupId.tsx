import { Link } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { Card } from "@/components/app-shell";
import { GroupTabs } from "@/components/group-nav";
import { GroupOverview } from "@/components/group-overview";
import { GroupActivity, GroupOpenItems, SeasonScoreboard } from "@/components/group-season";
import { GroupHero } from "@/components/group-hero";
import { GroupGameSheet } from "@/components/group-game-sheet";
import { HomeFeed } from "@/components/home-feed";
import { NextSeasonCard } from "@/components/next-season-card";
import { groupQuery, homeQuery, meQuery } from "@/lib/queries";
import { formatMoneySafe } from "@/lib/format";
import { seasonEnding } from "@/lib/season-rollover";

type Search = { game?: string };

export const Route = createFileRoute("/_authenticated/g/$groupId")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search => (typeof s["game"] === "string" ? { game: s["game"] } : {}),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Group home — Rowbird" },
      { name: "description", content: "Your group's next games, open offers and pending trades." },
      { property: "og:title", content: "Group home — Rowbird" },
      { property: "og:description", content: "Your group's next games, open offers and pending trades." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(groupQuery(params.groupId)),
    context.queryClient.ensureQueryData(homeQuery()),
    context.queryClient.ensureQueryData(meQuery()),
  ]),
  component: GroupHomePage,
});

function GroupHomePage() {
  const { groupId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const hasAssignments = data.holdings.some((h) => h.holder_id);
  const lastGame = data.games.reduce<string | null>((max, g) => (!max || g.starts_at > max ? g.starts_at : max), null);
  const showNextSeason = data.isAdmin && seasonEnding(lastGame);
  const seasonOver = !!lastGame && new Date(lastGame).getTime() < Date.now() - 6 * 3600 * 1000;
  const prefsOpen = !hasAssignments && !data.group.assignStartedAt && (!data.group.prefDeadline || new Date(data.group.prefDeadline).getTime() > Date.now());
  const status = seasonOver ? "Season over" : data.draftOpen ? "Draft open" : data.draftComplete ? "Draft complete" : prefsOpen ? "Preferences open" : null;

  return (
    <HomeFeed
      groupId={groupId}
      hero={<GroupHero group={data.group} isAdmin={data.isAdmin} />}
      lead={<GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />}
      aside={
        <>
          {status && <p className="mb-3"><span className="inline-block rounded-full bg-secondary px-2.5 py-1 text-xs font-bold">{status}</span></p>}
          {showNextSeason && <NextSeasonCard groupId={groupId} groupName={data.group.name} season={data.group.season} leagueId={data.group.team?.league_id ?? null} />}
          {data.myDuesOwedCents > 0 && (
            <Card className="mb-3 flex items-center gap-3 border-l-4 border-l-accent p-4">
              <TriangleAlert className="size-5 shrink-0 text-accent" />
              <div className="min-w-0">
                <p className="font-semibold">You owe {formatMoneySafe(data.myDuesOwedCents)} in season dues</p>
                <p className="text-sm text-muted-foreground">Pay your group admin. They'll mark it received here.</p>
                <Link to="/g/$groupId/ledger" params={{ groupId }} className="mt-1 inline-block text-sm font-semibold text-primary">Open ledger</Link>
              </div>
            </Card>
          )}
          {data.isMember && hasAssignments && (
            <>
              <SeasonScoreboard me={data.me} members={data.members} games={data.games} holdings={data.holdings} />
              <GroupOpenItems groupId={groupId} games={data.games} holdings={data.holdings} offers={data.offers} />
              <GroupActivity groupId={groupId} />
            </>
          )}
          {data.isMember && !hasAssignments && (
            <GroupOverview
              groupId={groupId}
              isAdmin={data.isAdmin}
              me={data.me}
              team={data.group.team?.name ?? null}
              season={data.group.season}
              pkg={data.pkg}
              members={data.members}
              peopleCount={data.group.peopleCount}
              prefDeadline={data.group.prefDeadline}
              assignStartedAt={data.group.assignStartedAt}
              hasAssignments={hasAssignments}
              gameCount={data.games.length}
              assignMethod={data.group.assignMethod}
            />
          )}
          {search.game && <GroupGameSheet groupId={groupId} gameId={search.game} onClose={() => navigate({ search: {} })} />}
        </>
      }
    />
  );
}

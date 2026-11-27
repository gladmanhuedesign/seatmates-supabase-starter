import { TeamBadge } from "@/components/team-badge";
import type { TeamColors } from "@/lib/team-colors";

/**
 * Group page header text: the group's own name is the prominent top line, sitting
 * directly above the team name so both lines share one left edge. The team's
 * colors badge sits beside the pair rather than pushing the group name aside.
 */
export function GroupHeading({
  groupName,
  teamName,
  leagueId,
  colors,
  badgeSize = 44,
}: {
  groupName: string;
  teamName: string;
  leagueId: number | null | undefined;
  colors: TeamColors | null | undefined;
  badgeSize?: number;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <TeamBadge leagueId={leagueId} colors={colors} size={badgeSize} className="shrink-0 drop-shadow-md" />
      <div className="min-w-0">
        <p className="truncate font-display text-xl font-bold leading-tight tracking-tight text-chalk drop-shadow-md sm:text-2xl">{groupName}</p>
        <h1 className="min-w-0 truncate font-display text-3xl font-extrabold leading-tight text-chalk drop-shadow-md sm:text-4xl">{teamName}</h1>
      </div>
    </div>
  );
}

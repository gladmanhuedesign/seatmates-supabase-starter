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
  badgeSize,
  compact = false,
}: {
  groupName: string;
  teamName: string;
  leagueId: number | null | undefined;
  colors: TeamColors | null | undefined;
  badgeSize?: number;
  compact?: boolean;
}) {
  const badge = badgeSize ?? (compact ? 30 : 44);
  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <TeamBadge leagueId={leagueId} colors={colors} size={badge} className="shrink-0 drop-shadow-md" />
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold leading-tight tracking-tight text-chalk drop-shadow-md sm:text-xl">{groupName}</p>
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-chalk/75 drop-shadow sm:text-xs">{teamName}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-3">
      <TeamBadge leagueId={leagueId} colors={colors} size={badge} className="shrink-0 drop-shadow-md" />
      <div className="min-w-0">
        <p className="truncate font-display text-xl font-bold leading-tight tracking-tight text-chalk drop-shadow-md sm:text-2xl">{groupName}</p>
        <h1 className="min-w-0 truncate font-display text-3xl font-extrabold leading-tight text-chalk drop-shadow-md sm:text-4xl">{teamName}</h1>
      </div>
    </div>
  );
}

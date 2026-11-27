import { TeamBadge } from "@/components/team-badge";
import type { TeamColors } from "@/lib/team-colors";

/**
 * Group page header text: the group's own name sits above the team name, which is
 * the big line, with the team's colors badge beside it.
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
    <div className="min-w-0">
      <p className="truncate text-[13px] font-semibold uppercase tracking-[0.14em] text-chalk/80 drop-shadow">{groupName}</p>
      <div className="mt-1 flex min-w-0 items-center gap-2.5">
        <TeamBadge leagueId={leagueId} colors={colors} size={badgeSize} className="shrink-0 drop-shadow-md" />
        <h1 className="min-w-0 truncate font-display text-3xl font-extrabold leading-tight text-chalk drop-shadow-md sm:text-4xl">{teamName}</h1>
      </div>
    </div>
  );
}

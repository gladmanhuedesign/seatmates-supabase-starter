import { TeamBadge } from "@/components/team-badge";
import type { TeamColors } from "@/lib/team-colors";

/**
 * Group page header text: the team is the big line, with venue and the group's seats
 * underneath. The group's own name lives in the switcher chip, not here.
 */
export function GroupHeading({
  teamName,
  detail,
  leagueId,
  colors,
  compact = false,
}: {
  teamName: string;
  detail?: string | null;
  leagueId: number | null | undefined;
  colors: TeamColors | null | undefined;
  compact?: boolean;
}) {
  return (
    <div className={`flex min-w-0 items-center ${compact ? "gap-2.5" : "gap-3"}`}>
      <TeamBadge leagueId={leagueId} colors={colors} size={compact ? 36 : 44} className="shrink-0 drop-shadow-md" />
      <div className="min-w-0">
        <h1 className={`min-w-0 truncate font-display font-extrabold leading-tight text-chalk drop-shadow-md ${compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"}`}>{teamName}</h1>
        {detail && <p className="truncate text-xs font-semibold text-chalk/80 drop-shadow sm:text-sm">{detail}</p>}
      </div>
    </div>
  );
}

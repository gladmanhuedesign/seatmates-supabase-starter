import { useId } from "react";
import { badgeInk, sportForLeague, type Sport, type TeamColors } from "@/lib/team-colors";

function SportGlyph({ sport, ink }: { sport: Sport; ink: string }) {
  const common = { fill: "none", stroke: ink, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (sport === "hockey") {
    return (
      <g {...common}>
        <ellipse cx="24" cy="19.5" rx="11" ry="4.5" />
        <path d="M13 19.5v6c0 2.5 4.9 4.5 11 4.5s11-2 11-4.5v-6" />
      </g>
    );
  }
  if (sport === "basketball") {
    return (
      <g {...common}>
        <circle cx="24" cy="24" r="11" />
        <path d="M13 24h22M24 13v22" />
        <path d="M16.4 16.4c3.9 3.9 3.9 11.3 0 15.2M31.6 16.4c-3.9 3.9-3.9 11.3 0 15.2" />
      </g>
    );
  }
  return (
    <g {...common}>
      <circle cx="24" cy="24" r="11" />
      <path d="M17.6 15.6c2.6 3.2 2.6 13.6 0 16.8M30.4 15.6c-2.6 3.2-2.6 13.6 0 16.8" />
    </g>
  );
}

/**
 * A team's mark: a circle split down the middle into the club's two colors, with
 * the sport's icon (baseball, basketball or puck) drawn on top in readable ink.
 * Renders nothing when we have no colors or no known sport for the team.
 */
export function TeamBadge({
  leagueId,
  colors,
  size = 40,
  className = "",
}: {
  leagueId: number | null | undefined;
  colors: TeamColors | null | undefined;
  size?: number;
  className?: string;
}) {
  const raw = useId();
  const clip = `rb-badge-${raw.replace(/[^a-zA-Z0-9]/g, "")}`;
  const sport = sportForLeague(leagueId);
  if (!colors || !sport) return null;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clip}>
          <circle cx="24" cy="24" r="23" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="48" height="48" fill={colors.primary} />
        <rect x="24" y="0" width="24" height="48" fill={colors.secondary} />
      </g>
      <circle cx="24" cy="24" r="22.25" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
      <SportGlyph sport={sport} ink={badgeInk(colors)} />
    </svg>
  );
}

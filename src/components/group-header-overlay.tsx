import type { CSSProperties } from "react";
import type { TeamColors } from "@/lib/team-colors";

/** Shared full-height team tint and readability fade for every group banner. */
export function GroupHeaderOverlay({ colors }: { colors: TeamColors | null }) {
  const palette = colors ? {
    "--group-header-primary": colors.primary,
    "--group-header-secondary": colors.secondary,
  } as CSSProperties : undefined;

  return <div aria-hidden className="group-header-overlay pointer-events-none absolute inset-0" style={palette} />;
}
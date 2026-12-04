import type { CSSProperties } from "react";
import { teamPillColors, type TeamColors } from "@/lib/team-colors";

export function TeamNamePill({ name, colors }: { name: string; colors: TeamColors | null }) {
  const palette = colors ? teamPillColors(colors) : null;
  const vars = palette ? {
    "--team-pill-background": palette.background,
    "--team-pill-border": palette.border,
    "--team-pill-text": palette.text,
  } as CSSProperties : undefined;
  return <span className="team-name-pill inline-block max-w-full truncate rounded-full border px-2 py-0.5 text-xs font-bold" style={vars}>{name}</span>;
}
import type { TeamColors } from "./team-colors";

export const HOME_DRAFT_WINDOW_MS = 6 * 60 * 60 * 1000;
const STARTING_GRACE_MS = 5 * 60 * 1000;

export type HomeDraftSource = {
  groupId: string;
  groupName: string;
  teamName: string | null;
  leagueId: number | null;
  colors: TeamColors | null;
  assignMethod: string;
  scheduledAt: string | null;
  draftStatus: string | null;
};

export type HomeDraftCard = Omit<HomeDraftSource, "assignMethod" | "draftStatus"> & {
  state: "live" | "scheduled";
};

/** Live drafts always appear; scheduled drafts appear from six hours before start. */
export function homeDraftCards(rows: HomeDraftSource[], now: number): HomeDraftCard[] {
  return rows
    .flatMap((row): HomeDraftCard[] => {
      if (row.assignMethod !== "draft" || row.draftStatus === "complete") return [];
      if (row.draftStatus === "open") {
        const { assignMethod: _assignMethod, draftStatus: _draftStatus, ...card } = row;
        return [{ ...card, state: "live" }];
      }
      if (!row.scheduledAt) return [];
      const start = Date.parse(row.scheduledAt);
      if (!Number.isFinite(start)) return [];
      const until = start - now;
      if (until > HOME_DRAFT_WINDOW_MS || until < -STARTING_GRACE_MS) return [];
      const { assignMethod: _assignMethod, draftStatus: _draftStatus, ...card } = row;
      return [{ ...card, state: "scheduled" }];
    })
    .sort((a, b) => {
      if (a.state !== b.state) return a.state === "live" ? -1 : 1;
      const aStart = a.scheduledAt ? Date.parse(a.scheduledAt) : Number.MAX_SAFE_INTEGER;
      const bStart = b.scheduledAt ? Date.parse(b.scheduledAt) : Number.MAX_SAFE_INTEGER;
      return aStart - bStart || a.groupName.localeCompare(b.groupName);
    });
}

/** A readable ticking label: "5h 59m 08s", "4m 05s", or "9s". */
export function draftCountdownLabel(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours) return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  if (minutes) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

// Browser-safe helpers for the live draft room: game filtering and share totals.
// Keep this module free of server imports so the route and tests can both use it.

export type DraftGameRow = { id: string; startsAt: string; opponent: string };

export type DraftFilter = {
  /** Weekday index (0 = Sun) or null for all days. */
  day: number | null;
  /** Short month label ("Apr") or null for all months. */
  month: string | null;
  /** Free-text team name search. */
  query: string;
  /** Per-game preference answers for the current picker: "want" | "cant" | unset. */
  prefs?: Record<string, string>;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export const monthKeyOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short" });

/** True when the team name matches the search text ("red sox", "redsox", "BOSTON"). */
export function opponentMatches(opponent: string, query: string) {
  const q = norm(query);
  if (!q) return true;
  const name = norm(opponent);
  return name.includes(q) || norm(opponent.replace(/[^a-z0-9 ]/gi, "")).includes(q);
}

/** Games left, narrowed by weekday / month / team name, wanted games first. */
export function filterDraftGames<T extends DraftGameRow>(games: T[], f: DraftFilter): T[] {
  const rank = (g: T) => {
    const p = f.prefs?.[g.id];
    return p === "want" ? 0 : p === "cant" ? 2 : 1;
  };
  return games
    .filter(
      (g) =>
        (f.day === null || new Date(g.startsAt).getDay() === f.day) &&
        (f.month === null || monthKeyOf(g.startsAt) === f.month) &&
        opponentMatches(g.opponent, f.query),
    )
    .sort((a, b) => rank(a) - rank(b) || a.startsAt.localeCompare(b.startsAt));
}

/** How many games this member ends up with: their slots in the pick order. */
export function shareTotal(order: { userId: string }[], userId: string) {
  return order.filter((o) => o.userId === userId).length;
}

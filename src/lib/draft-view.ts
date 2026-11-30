// Browser-safe helpers for the live draft room: game filtering and share totals.
// Keep this module free of server imports so the route and tests can both use it.

export type DraftGameRow = { id: string; startsAt: string; opponent: string };

export type DraftFilter = {
  /** Weekday indexes (0 = Sun); empty = all days. */
  days: number[];
  /** Short month labels ("Apr"); empty = all months. */
  months: string[];
  /** When set, only these game ids (favorites-only toggle). */
  onlyIds?: Set<string> | null;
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
        (f.days.length === 0 || f.days.includes(new Date(g.startsAt).getDay())) &&
        (f.months.length === 0 || f.months.includes(monthKeyOf(g.startsAt))) &&
        (!f.onlyIds || f.onlyIds.has(g.id)) &&
        opponentMatches(g.opponent, f.query),
    )
    .sort((a, b) => rank(a) - rank(b) || a.startsAt.localeCompare(b.startsAt));
}

/** Add or remove a value from a multi-select list. */
export const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** How many games this member ends up with: their slots in the pick order. */
export function shareTotal(order: { userId: string }[], userId: string) {
  return order.filter((o) => o.userId === userId).length;
}

export type DraftOrderSlot = { userId: string; round: number; idx: number };

/**
 * Round number (1-based) for every slot in a snake pick order, so the room can
 * mark where each new round starts. A member with a bigger share picks in more
 * rounds. Falls back to one round when the order isn't a clean snake sequence.
 */
export function slotsOfOrder(order: { userId: string }[]): DraftOrderSlot[] {
  const ids = order.map((o) => o.userId);
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const byShare = [...new Set(ids)];
  const rounds = Math.max(0, ...[...counts.values()]);
  const built: DraftOrderSlot[] = [];
  for (let r = 0; r < rounds; r++) {
    const pass = byShare.filter((id) => (counts.get(id) ?? 0) > r);
    for (const id of r % 2 === 0 ? pass : [...pass].reverse()) built.push({ userId: id, round: r + 1, idx: built.length });
  }
  if (built.length !== ids.length || built.some((s, i) => s.userId !== ids[i])) {
    return ids.map((userId, idx) => ({ userId, round: 1, idx }));
  }
  return built;
}

/**
 * Picks until this member's next turn: 0 means they're on the clock now,
 * null means they have no pick left in this draft.
 */
export function picksUntilTurn(order: { userId: string }[], currentIdx: number, me: string): number | null {
  for (let i = Math.max(0, currentIdx); i < order.length; i++) if (order[i]?.userId === me) return i - currentIdx;
  return null;
}

/**
 * The game the clock picks for someone who didn't answer: a game they really
 * want, otherwise the soonest one they haven't said they can't go to.
 */
export function autoPickChoice<T extends { id: string; startsAt: string }>(remaining: T[], prefs: Record<string, string>): string | null {
  if (!remaining.length) return null;
  const canGo = remaining.filter((g) => prefs[g.id] !== "cant");
  const pool = (canGo.length ? canGo : remaining).slice().sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const wanted = pool.find((g) => prefs[g.id] === "want");
  return (wanted ?? pool[0])?.id ?? null;
}

/** "0:24" style countdown label for the pick clock. */
export function clockLabel(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

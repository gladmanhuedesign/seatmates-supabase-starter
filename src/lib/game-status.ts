import { z } from "zod";

/**
 * What a held game is doing right now, and the "one thing at a time" rule:
 * a game is up for grabs (open offer), open to trades (board post) or part of a
 * pending swap — never two of these at once. Pure so screens, server and tests agree.
 */
export type GameActionKind = "offer" | "post" | "swap";

export type LookingFor =
  | { kind: "any" }
  | { kind: "weekend" }
  | { kind: "opponent"; opponent: string }
  | { kind: "month"; month: string };

export const STATE_LABEL: Record<GameActionKind, string> = {
  offer: "Up for grabs",
  post: "Open to trades",
  swap: "Swap proposed",
};

const CHOICE_PHRASE: Record<GameActionKind, string> = {
  offer: "offer it up",
  post: "open it to trades",
  swap: "propose a swap",
};

const STATE_PHRASE: Record<GameActionKind, string> = {
  offer: "is up for grabs",
  post: "is open to trades",
  swap: "has a swap proposed",
};

type StateInput = {
  gameId: string;
  holderId: string;
  offers: { team_game_id: string; holder_id: string; status?: string }[];
  posts: { gameId: string; userId: string }[];
  swaps: { gameId: string; holderId: string }[];
};

/** Current state of one holder's game. An offer wins, then a board post, then a pending swap. */
export function gameActionState(input: StateInput): GameActionKind | null {
  const { gameId, holderId } = input;
  if (input.offers.some((o) => o.team_game_id === gameId && o.holder_id === holderId && (o.status ?? "open") === "open")) return "offer";
  if (input.posts.some((p) => p.gameId === gameId && p.userId === holderId)) return "post";
  if (input.swaps.some((s) => s.gameId === gameId && s.holderId === holderId)) return "swap";
  return null;
}

/** The state that blocks starting `wanted`, or null when it's free (or already that state). */
export function actionConflict(current: GameActionKind | null, wanted: GameActionKind): GameActionKind | null {
  return current && current !== wanted ? current : null;
}

/** "This game is open to trades. Close that and offer it up instead?" */
export function switchPrompt(current: GameActionKind, wanted: GameActionKind): string {
  return `This game ${STATE_PHRASE[current]}. Close that and ${CHOICE_PHRASE[wanted]} instead?`;
}

const ZONE = "America/New_York";

function zoned(iso: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "short", year: "numeric", month: "2-digit" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { weekday: get("weekday"), month: `${get("year")}-${get("month")}` };
}

/** Month key ("2027-01") for a game, in the schedule's time zone. */
export function gameMonth(iso: string) {
  return zoned(iso).month;
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1, 15)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
}

/** Whether a game fits what the poster is looking for. */
export function matchesLookingFor(game: { startsAt: string; opponent: string }, lf: LookingFor | null | undefined): boolean {
  if (!lf) return false;
  switch (lf.kind) {
    case "any":
      return true;
    case "weekend": {
      const d = zoned(game.startsAt).weekday;
      return d === "Sat" || d === "Sun";
    }
    case "opponent":
      return game.opponent === lf.opponent;
    case "month":
      return zoned(game.startsAt).month === lf.month;
  }
}

export function lookingForLabel(lf: LookingFor | null | undefined): string {
  if (!lf) return "";
  switch (lf.kind) {
    case "any":
      return "any game";
    case "weekend":
      return "any weekend game";
    case "opponent":
      return `the ${lf.opponent} game`;
    case "month":
      return `a game in ${monthLabel(lf.month)}`;
  }
}

export function parseLookingFor(value: unknown): LookingFor | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (v["kind"] === "any" || v["kind"] === "weekend") return { kind: v["kind"] };
  if (v["kind"] === "opponent" && typeof v["opponent"] === "string") return { kind: "opponent", opponent: v["opponent"] };
  if (v["kind"] === "month" && typeof v["month"] === "string" && /^\d{4}-\d{2}$/.test(v["month"])) return { kind: "month", month: v["month"] };
  return null;
}

/** Board posts are for group members only: friends (and circle contacts, who have no role) never see them. */
export function visibleBoardPosts<T>(roles: string[], posts: T[]): T[] {
  return roles.some((r) => r === "owner" || r === "admin" || r === "member") ? posts : [];
}

export const lookingForSchema = z.union([
  z.object({ kind: z.literal("any") }),
  z.object({ kind: z.literal("weekend") }),
  z.object({ kind: z.literal("opponent"), opponent: z.string().trim().min(1).max(80) }),
  z.object({ kind: z.literal("month"), month: z.string().regex(/^\d{4}-\d{2}$/) }),
]);

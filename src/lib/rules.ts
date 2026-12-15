// Pure business rules for Rowbird. Shared by server code and tests.
import { z } from "zod";

export const groupPeopleSchema = z.object({
  peopleCount: z.number().int().min(1).max(12),
  invitees: z.array(z.object({ name: z.string().trim().max(100), email: z.string().trim().email().max(254).transform((s) => s.toLowerCase()) })).max(11),
}).superRefine((value, ctx) => {
  if (value.invitees.length > value.peopleCount - 1) ctx.addIssue({ code: "custom", message: "The people count includes you", path: ["peopleCount"] });
  if (new Set(value.invitees.map((i) => i.email)).size !== value.invitees.length) ctx.addIssue({ code: "custom", message: "Use a different email for each person", path: ["invitees"] });
});

export const HOUR = 60 * 60 * 1000;

export function splitRosterReady(plannedPeople: number, joinedShareholders: number): boolean {
  return joinedShareholders >= plannedPeople;
}

export function validPlannedSize(peopleCount: number, joinedMembers: number): boolean {
  return Number.isInteger(peopleCount) && peopleCount >= Math.max(1, joinedMembers) && peopleCount <= 12;
}

export function tradeCompletionReady(proposerReceived: boolean, recipientReceived: boolean, cashCents: number, cashSent: boolean, cashReceived: boolean): boolean {
  return proposerReceived && recipientReceived && (cashCents === 0 || (cashSent && cashReceived));
}

export function scheduledDraftDue(scheduledAt: string | null, now = Date.now()): boolean {
  return scheduledAt !== null && Date.parse(scheduledAt) <= now;
}

/** Alert only for a real set/change; saving the same time or clearing it stays quiet. */
export function draftScheduleAlert(previous: string | null, next: string | null): "scheduled" | "rescheduled" | null {
  if (!next || previous === next) return null;
  return previous ? "rescheduled" : "scheduled";
}

export function calendarDayChoice<T extends { id: string }>(games: T[]): { direct: T | null; choices: T[] } {
  return games.length === 1 ? { direct: games[0] ?? null, choices: [] } : { direct: null, choices: games };
}

/** Response window for one offer tier: the group's base (default 24h), shorter near game day, never under 1h. */
export function tierWindowHours(hoursUntilGame: number, baseHours = 24): number {
  const scaled = Math.floor(hoursUntilGame / 4);
  return Math.max(1, Math.min(baseHours, scaled));
}

/** Payment window after an award: the group's base (default 4h), or 1h within a day of the game. */
export function paymentWindowHours(hoursUntilGame: number, baseHours = 4): number {
  return hoursUntilGame <= 24 ? Math.min(1, baseHours) : baseHours;
}

export type TierSource = "inner" | "group" | "outer";
export type OfferSelection = {
  innerUserIds: string[];
  groupUserIds: string[];
  includeOuter: boolean;
  /** Inner-circle contacts without accounts; they get a claim link instead of an in-app offer. */
  innerContactIds?: string[] | undefined;
};
export const DEFAULT_TIER_ORDER: TierSource[] = ["inner", "group", "outer"];
export const TIER_LABELS: Record<TierSource, string> = {
  inner: "Inner circle",
  group: "Group members",
  outer: "Group-wide circle",
};

/**
 * The holder picks any mix of groups; every picked one hears about the offer at once,
 * and the picked ones come first so they form a leading block of the tier list.
 */
export function offerOrderFor(selected: TierSource[]): TierSource[] {
  const picked = DEFAULT_TIER_ORDER.filter((t) => selected.includes(t));
  return [...picked, ...DEFAULT_TIER_ORDER.filter((t) => !selected.includes(t))];
}

/** How many built tiers open right away: the leading ones from the groups the holder picked. */
export function openedTierCount(tiers: { source: TierSource }[], selected: TierSource[]): number {
  let opened = 0;
  for (const t of tiers) {
    if (!selected.includes(t.source)) break;
    opened++;
  }
  return opened;
}

/**
 * Builds the ordered tiers an offer goes to. Each person appears once, in the earliest
 * tier that includes them; the holder is never included; empty tiers are dropped.
 */
export function buildTiers(
  order: TierSource[],
  sources: Record<TierSource, string[]>,
  holderId: string,
): { source: TierSource; label: string; userIds: string[] }[] {
  const seen = new Set<string>([holderId]);
  const tiers: { source: TierSource; label: string; userIds: string[] }[] = [];
  for (const source of order) {
    const ids: string[] = [];
    for (const id of sources[source]) {
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    if (ids.length > 0) tiers.push({ source, label: TIER_LABELS[source], userIds: ids });
  }
  return tiers;
}

/**
 * Builds only the audiences opened now. Inner-circle and group selections are
 * exact people; outer circles are always the whole eligible audience. People
 * already reached are excluded so an expansion never notifies them twice.
 */
export function buildSelectedTiers(
  selection: OfferSelection,
  sources: Record<TierSource, string[]>,
  holderId: string,
  excludeUserIds: Iterable<string> = [],
): { source: TierSource; label: string; userIds: string[] }[] {
  const seen = new Set<string>(excludeUserIds);
  seen.add(holderId);
  const tiers: { source: TierSource; label: string; userIds: string[] }[] = [];
  for (const source of DEFAULT_TIER_ORDER) {
    const eligible = new Set(sources[source]);
    const requested = source === "inner"
      ? selection.innerUserIds
      : source === "group"
        ? selection.groupUserIds
        : selection.includeOuter
          ? sources.outer
          : [];
    const userIds: string[] = [];
    for (const id of requested) {
      if (!eligible.has(id) || seen.has(id)) continue;
      seen.add(id);
      userIds.push(id);
    }
    if (userIds.length) tiers.push({ source, label: TIER_LABELS[source], userIds });
  }
  return tiers;
}

/** Splits the season cost into dues by share weight, in cents; rounding leftovers go to the first members. */
export function splitDues(costCents: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0 || weights.length === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (costCents * Math.max(0, w)) / total);
  const floored = raw.map((r) => Math.floor(r));
  let left = costCents - floored.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0 && i < floored.length; i++) {
    if ((weights[i] ?? 0) > 0) {
      floored[i] = (floored[i] ?? 0) + 1;
      left--;
    }
  }
  return floored;
}

export type HandoffStatus =
  | "awaiting_payment"
  | "payment_sent"
  | "awaiting_transfer"
  | "transferred"
  | "complete"
  | "lapsed";

export type HandoffAction =
  | "mark_sent"
  | "confirm_paid"
  | "deny_paid"
  | "mark_transferred"
  | "accept";

/** Status right after an award: free games skip payment. */
export function initialHandoffStatus(amountCents: number): HandoffStatus {
  return amountCents > 0 ? "awaiting_payment" : "awaiting_transfer";
}

/** Who must act at each step. */
export function actorFor(status: HandoffStatus): "buyer" | "seller" | "sender" | null {
  switch (status) {
    case "awaiting_payment":
      return "buyer";
    case "payment_sent":
      return "seller";
    case "awaiting_transfer":
      return "sender";
    case "transferred":
      return "buyer";
    default:
      return null;
  }
}

/** The handoff state machine: returns the next status, or null when the action isn't allowed now. */
export function nextHandoffStatus(status: HandoffStatus, action: HandoffAction): HandoffStatus | null {
  if (status === "awaiting_payment" && action === "mark_sent") return "payment_sent";
  if (status === "payment_sent" && action === "confirm_paid") return "awaiting_transfer";
  if (status === "payment_sent" && action === "deny_paid") return "awaiting_payment";
  if (status === "awaiting_transfer" && action === "mark_transferred") return "transferred";
  if (status === "transferred" && action === "accept") return "complete";
  return null;
}

/** The action that moves a status forward, used for the owner's override. */
export function forwardAction(status: HandoffStatus): HandoffAction | null {
  switch (status) {
    case "awaiting_payment":
      return "mark_sent";
    case "payment_sent":
      return "confirm_paid";
    case "awaiting_transfer":
      return "mark_transferred";
    case "transferred":
      return "accept";
    default:
      return null;
  }
}

/** Whether an awaiting-payment award has run out of time. */
export function isPaymentLapsed(status: HandoffStatus, payDeadline: string | null, now: number): boolean {
  return status === "awaiting_payment" && payDeadline !== null && new Date(payDeadline).getTime() <= now;
}

/** After a completed handoff, which seat holdings move to the buyer: only the offered seats the seller still holds. */
export function seatsToMove(offeredSeats: string[], heldBySeller: string[]): string[] {
  const held = new Set(heldBySeller);
  return offeredSeats.filter((s) => held.has(s));
}

/** Warn the holder when nothing is claimed and the game is within 48 hours. */
export function needsUnclaimedWarning(status: string, claimCount: number, hoursUntilGame: number): boolean {
  return status === "open" && claimCount === 0 && hoursUntilGame <= 48 && hoursUntilGame > 0;
}

// Payment links
export function venmoLinks(handle: string, amountCents: number, note: string) {
  const user = handle.replace(/^@/, "");
  const amount = (amountCents / 100).toFixed(2);
  return {
    app: `venmo://paycharge?txn=pay&recipients=${encodeURIComponent(user)}&amount=${amount}&note=${encodeURIComponent(note)}`,
    web: `https://venmo.com/u/${encodeURIComponent(user)}`,
  };
}
export function cashAppLink(handle: string, amountCents: number) {
  const tag = handle.replace(/^\$/, "");
  return `https://cash.app/$${encodeURIComponent(tag)}/${(amountCents / 100).toFixed(2)}`;
}
export function paypalLink(handle: string, amountCents: number) {
  const user = handle.replace(/^(https?:\/\/)?(www\.)?paypal\.me\//, "");
  return `https://paypal.me/${encodeURIComponent(user)}/${(amountCents / 100).toFixed(2)}`;
}

export function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export type Sport = "mlb" | "nba" | "nhl";
export const SPORTS: Record<Sport, { label: string; host: string; league: number }> = {
  mlb: { label: "MLB", host: "baseball", league: 1 },
  nba: { label: "NBA", host: "basketball", league: 12 },
  nhl: { label: "NHL", host: "hockey", league: 57 },
};
export function sportForLeague(league: number): Sport {
  return (Object.keys(SPORTS) as Sport[]).find((k) => SPORTS[k].league === league) ?? "mlb";
}
/** The current-or-upcoming season in API-Sports format. MLB rolls to next year from November;
 *  NBA ("2026-2027") and NHL ("2026") roll over in July, before the fall start. */
export function currentSeason(sport: Sport, now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  if (sport === "mlb") return String(m >= 11 ? y + 1 : y);
  const start = m >= 7 ? y : y - 1;
  return sport === "nba" ? `${start}-${start + 1}` : String(start);
}

// ---------------- Handing games out ----------------

export type AssignGame = { id: string; startsAt: string; opponentName: string };
/** A member's answer for one game. A game missing from the map means they left it neutral. */
export type Preference = "cant" | "want";
export type AssignMember = { id: string; shareWeight: number; prefs?: Record<string, Preference> };
/** Which member holds which game. Whole games: every seat in the package goes together. */
export type Assignment = Record<string, string>;

/** Friday, Saturday or Sunday. */
export function isWeekendGame(iso: string): boolean {
  const day = new Date(iso).getUTCDay();
  return day === 5 || day === 6 || day === 0;
}

const MARQUEE = [
  "yankees", "red sox", "dodgers", "cubs", "mets", "braves", "astros", "phillies",
  "lakers", "celtics", "warriors", "knicks", "bulls", "76ers", "nuggets", "bucks",
  "rangers", "bruins", "blackhawks", "maple leafs", "canadiens", "oilers", "panthers", "oilers",
];
/** Big-draw opponents. A starting list: balance treats these as the games everybody wants. */
export function isMarqueeOpponent(name: string): boolean {
  const n = name.toLowerCase();
  return MARQUEE.some((m) => n.includes(m));
}

function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

/** Members may keep changing their answers until an admin starts handing games out. */
export function prefsEditable(assignStartedAt: string | null): boolean {
  return assignStartedAt === null;
}

/** Once games are assigned, members can update answers inline without changing the allocation. */
export function canEditPreferences(assignStartedAt: string | null, hasAssignments: boolean): boolean {
  return prefsEditable(assignStartedAt) || hasAssignments;
}

/** Home prompts follow the member's saved completion, not the rest of the roster. */
export function preferenceHomeState(p: {
  isMember: boolean; isAdmin: boolean; submitted: boolean;
  assignStartedAt: string | null; hasAssignments: boolean; gameCount: number;
}) {
  return {
    showPrompt: p.isMember && !p.submitted && !p.hasAssignments && p.assignStartedAt === null && p.gameCount > 0,
    showProgress: p.isMember && !p.hasAssignments && (p.isAdmin || !p.submitted),
  };
}

/** Every member with a share has pressed done. */
export function allSubmitted(submitted: boolean[]): boolean {
  return submitted.length > 0 && submitted.every(Boolean);
}

/** An admin can start handing games out once everyone is done, or once the deadline has passed. */
export function assignmentReady(submitted: boolean[], deadline: string | null, now = Date.now()): boolean {
  if (allSubmitted(submitted)) return true;
  return deadline !== null && new Date(deadline).getTime() <= now;
}

/** Whether a member can attend: only an explicit "can't go" blocks them. */
export function canAttend(member: AssignMember, gameId: string): boolean {
  return member.prefs?.[gameId] !== "cant";
}

/** Whether a member marked the game as one they really want. */
export function wantsGame(member: AssignMember, gameId: string): boolean {
  return member.prefs?.[gameId] === "want";
}

/** Games where everybody said they can't go. These still get handed out. */
export function gamesNobodyCanGo(games: AssignGame[], members: AssignMember[]): string[] {
  if (!members.length) return [];
  return games.filter((g) => members.every((m) => !canAttend(m, g.id))).map((g) => g.id);
}

/** Whole game counts per member, proportional to share weight (largest remainder, so the totals add up). */
export function quotaCounts(members: AssignMember[], gameCount: number): number[] {
  const weights = members.map((m) => Math.max(0, m.shareWeight));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || gameCount <= 0) return members.map(() => 0);
  const raw = weights.map((w) => (gameCount * w) / total);
  const counts = raw.map((r) => Math.floor(r));
  let left = gameCount - counts.reduce((a, b) => a + b, 0);
  const byFrac = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const o of byFrac) {
    if (left <= 0) break;
    counts[o.i] = (counts[o.i] ?? 0) + 1;
    left--;
  }
  return counts;
}

function cmp(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Fair balanced split. The most wanted games go out first, and each one goes to the member
 * who still needs the most of that kind of game: first their proportional game count, then
 * weekend games, then big-opponent games, then an even spread across the months.
 * Deterministic: the same inputs always give the same split.
 */
export function balancedAssign(games: AssignGame[], members: AssignMember[]): Assignment {
  const result: Assignment = {};
  if (!games.length || !members.length) return result;

  const counts = quotaCounts(members, games.length);
  const weekendGames = games.filter((g) => isWeekendGame(g.startsAt));
  const marqueeGames = games.filter((g) => isMarqueeOpponent(g.opponentName));
  const weekendCounts = quotaCounts(members, weekendGames.length);
  const marqueeCounts = quotaCounts(members, marqueeGames.length);

  const months = [...new Set(games.map((g) => monthOf(g.startsAt)))].sort();
  const monthCounts = new Map<string, number[]>();
  for (const m of months) {
    monthCounts.set(m, quotaCounts(members, games.filter((g) => monthOf(g.startsAt) === m).length));
  }

  const assigned = members.map(() => 0);
  const weekendTaken = members.map(() => 0);
  const marqueeTaken = members.map(() => 0);
  const monthTaken = new Map<string, number[]>(months.map((m) => [m, members.map(() => 0)]));

  // Most wanted first: weekend, then big opponent, then earliest date.
  const order = [...games].sort((a, b) => {
    const w = Number(isWeekendGame(b.startsAt)) - Number(isWeekendGame(a.startsAt));
    if (w !== 0) return w;
    const q = Number(isMarqueeOpponent(b.opponentName)) - Number(isMarqueeOpponent(a.opponentName));
    if (q !== 0) return q;
    return a.startsAt.localeCompare(b.startsAt);
  });

  for (const g of order) {
    const month = monthOf(g.startsAt);
    const weekend = isWeekendGame(g.startsAt);
    const marquee = isMarqueeOpponent(g.opponentName);
    const mCounts = monthCounts.get(month) ?? members.map(() => 0);
    const mTaken = monthTaken.get(month) ?? members.map(() => 0);

    // Availability first: only people who didn't say "can't go" are considered. When nobody
    // can attend, the game still goes out — to whoever is furthest below their share.
    const pool: number[] = [];
    for (let i = 0; i < members.length; i++) if (canAttend(members[i] as AssignMember, g.id)) pool.push(i);
    if (!pool.length) for (let i = 0; i < members.length; i++) pool.push(i);

    let best = pool[0] ?? 0;
    let bestScore: number[] | null = null;
    for (const i of pool) {
      const score = [
        (counts[i] ?? 0) - (assigned[i] ?? 0),
        wantsGame(members[i] as AssignMember, g.id) ? 1 : 0,
        weekend ? (weekendCounts[i] ?? 0) - (weekendTaken[i] ?? 0) : 0,
        marquee ? (marqueeCounts[i] ?? 0) - (marqueeTaken[i] ?? 0) : 0,
        (mCounts[i] ?? 0) - (mTaken[i] ?? 0),
        -(assigned[i] ?? 0),
      ];
      if (bestScore === null || cmp(score, bestScore) > 0) {
        bestScore = score;
        best = i;
      }
    }
    const holder = members[best];
    if (!holder) continue;
    result[g.id] = holder.id;
    assigned[best] = (assigned[best] ?? 0) + 1;
    if (weekend) weekendTaken[best] = (weekendTaken[best] ?? 0) + 1;
    if (marquee) marqueeTaken[best] = (marqueeTaken[best] ?? 0) + 1;
    if (mTaken) mTaken[best] = (mTaken[best] ?? 0) + 1;
  }
  return result;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Random split that still honours shares: each member gets their proportional count of games
 * (largest remainder), and which games land with whom is shuffled. Same seed, same result.
 * Games a member said they can't go to are dealt around them when somebody else can take them.
 */
export function randomAssign(games: AssignGame[], members: AssignMember[], seed: number): Assignment {
  const result: Assignment = {};
  if (!games.length || !members.length) return result;
  const counts = quotaCounts(members, games.length);
  const bag: string[] = [];
  members.forEach((m, i) => {
    for (let k = 0; k < (counts[i] ?? 0); k++) bag.push(m.id);
  });
  const rand = mulberry32(seed);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = bag[i] as string;
    bag[i] = bag[j] as string;
    bag[j] = tmp;
  }
  const byId = new Map(members.map((m) => [m.id, m]));
  const inDateOrder = [...games].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  inDateOrder.forEach((g, i) => {
    // Pull an able-to-attend member forward when the draw landed on someone who can't go.
    let k = i;
    while (k < bag.length) {
      const m = byId.get(bag[k] as string);
      if (m && canAttend(m, g.id)) break;
      k++;
    }
    if (k < bag.length) {
      const tmp = bag[i] as string;
      bag[i] = bag[k] as string;
      bag[k] = tmp;
    }
    const id = bag[i];
    if (id) result[g.id] = id;
  });
  return result;
}

/**
 * Pick order for a live draft: a snake over the members, with bigger shares picking more often.
 * Round 1 goes one way, round 2 back the other, so the same person isn't first every time.
 */
export function directMessageBlocked(blockedByMe: boolean, blockedByThem: boolean): boolean {
  return blockedByMe || blockedByThem;
}

/** One recipient creates a private one-to-one chat; two or more create a custom group chat. */
export function conversationKindForRecipients(count: number): "direct" | "custom" {
  if (count < 1) throw new Error("Choose at least one person");
  return count === 1 ? "direct" : "custom";
}

/** A stable pair key prevents duplicate standalone direct chats within one group. */
export function directConversationKey(userA: string, userB: string): string {
  if (userA === userB) throw new Error("Choose someone else to chat with");
  return [userA, userB].sort().join(":");
}

/** An active offer locks only the overlapping seats held by that offer's holder. */
export function tradeSeatsLocked(heldSeats: string[], offeredSeats: string[]): boolean {
  return heldSeats.some((seat) => offeredSeats.includes(seat));
}

export type TradeTerms = {
  myGameIds: string[];
  theirGameIds: string[];
  cashCents: number;
  cashFrom: "proposer" | "recipient" | null;
};

/** A trade can exchange games, cash, or both, but cannot be completely empty. */
export function tradeTermsError(terms: TradeTerms): string | null {
  if (new Set(terms.myGameIds).size !== terms.myGameIds.length || new Set(terms.theirGameIds).size !== terms.theirGameIds.length) return "Choose each game only once";
  if (terms.myGameIds.some((id) => terms.theirGameIds.includes(id))) return "The same game can't be on both sides";
  if (terms.cashCents < 0 || !Number.isInteger(terms.cashCents)) return "Enter a whole number of cents";
  if (terms.cashCents > 0 && !terms.cashFrom) return "Choose who pays the cash";
  if (terms.cashCents === 0 && terms.cashFrom !== null) return "Cash needs an amount";
  if (terms.myGameIds.length + terms.theirGameIds.length === 0 && terms.cashCents === 0) return "Choose at least one game or add cash";
  return null;
}

/** Which emails a member still wants. In-app alerts always arrive. */
export type NotificationPrefs = { notify_offers: boolean; notify_trades: boolean; notify_group: boolean };

export function emailAllowedForKind(
  kind: "offer" | "handoff" | "trade" | "group",
  prefs: Partial<NotificationPrefs> | null | undefined,
): boolean {
  if (!prefs) return true;
  if (kind === "offer" || kind === "handoff") return prefs.notify_offers ?? true;
  if (kind === "trade") return prefs.notify_trades ?? true;
  return prefs.notify_group ?? true;
}

export function draftOrder(members: AssignMember[], gameCount: number): string[] {
  if (!members.length || gameCount <= 0) return [];
  const counts = quotaCounts(members, gameCount);
  const byShare = members
    .map((m, i) => ({ id: m.id, i, count: counts[i] ?? 0 }))
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count || a.i - b.i);
  const rounds = byShare.reduce((a, m) => Math.max(a, m.count), 0);
  const order: string[] = [];
  for (let r = 0; r < rounds && order.length < gameCount; r++) {
    const picks = byShare.filter((m) => m.count > r);
    const pass = r % 2 === 0 ? picks : [...picks].reverse();
    for (const p of pass) {
      if (order.length >= gameCount) break;
      order.push(p.id);
    }
  }
  return order;
}

/** Friend handoffs keep member ownership and all group ledger entries unchanged. */
export function handoffRecordEffects(givenToFriend: boolean) { return { moveSeats: !givenToFriend, writeLedger: !givenToFriend }; }

// Pure business rules for Rowbird. Shared by server code and tests.

export const HOUR = 60 * 60 * 1000;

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
export const DEFAULT_TIER_ORDER: TierSource[] = ["inner", "group", "outer"];
export const TIER_LABELS: Record<TierSource, string> = {
  inner: "Inner circle",
  group: "Group members",
  outer: "Outer circles",
};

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

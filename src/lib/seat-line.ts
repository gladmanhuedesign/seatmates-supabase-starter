/** The ticket package details shown next to an offer: section, row and extras such as parking. */
export type SeatPackage = { section?: string | null; row?: string | null; extras?: string | null };

function seatNumberRun(seats: string[], short: boolean): string {
  const nums = seats.map((s) => Number(s));
  const numeric = nums.every((n) => Number.isInteger(n));
  if (short && numeric && seats.length > 1) {
    const sorted = [...nums].sort((a, b) => a - b);
    const first = sorted[0] ?? 0;
    const last = sorted[sorted.length - 1] ?? 0;
    if (last - first === sorted.length - 1) return `${first}–${last}`;
  }
  const ordered = numeric ? [...seats].sort((a, b) => Number(a) - Number(b)) : seats;
  return ordered.join(", ");
}

/**
 * The exact seats an offer covers, e.g. "Sec 112 · Row 8 · Seats 3, 4 · Parking pass".
 * Short form for texts: "Sec 112, Row 8, Seats 3–4". Only the seats passed in are listed,
 * so a partial offer never mentions the holder's other seats.
 */
export function seatLine(pkg: SeatPackage | null | undefined, seats: string[], opts: { short?: boolean } = {}): string {
  const short = !!opts.short;
  const parts: string[] = [];
  if (pkg?.section) parts.push(`Sec ${pkg.section}`);
  if (pkg?.row) parts.push(`Row ${pkg.row}`);
  if (seats.length) parts.push(`${seats.length === 1 ? "Seat" : "Seats"} ${seatNumberRun(seats, short)}`);
  if (!short && pkg?.extras) parts.push(pkg.extras);
  return parts.join(short ? ", " : " · ");
}

/** "2 seats" — the count that goes with the seat line. */
export function seatCount(seats: string[]): string {
  return `${seats.length} seat${seats.length === 1 ? "" : "s"}`;
}

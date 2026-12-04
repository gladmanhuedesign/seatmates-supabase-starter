/** Season strings follow the feeds: MLB/NHL "2026", NBA "2026-2027". */
export function nextSeason(season: string): string {
  const m = /^(\d{4})-(\d{4})$/.exec(season);
  if (m) return `${Number(m[1]) + 1}-${Number(m[2]) + 1}`;
  return String(Number(season) + 1);
}

/** Label for names: NBA/NHL seasons span two years ("2027–28"); MLB is one year. */
export function seasonLabel(season: string, spansYears: boolean): string {
  const start = Number(season.slice(0, 4));
  return spansYears ? `${start}–${String(start + 1).slice(-2)}` : String(start);
}

/** Show "Set up next season" once the last home game is within three weeks, or the season is over. */
export function seasonEnding(lastGameIso: string | null, now = Date.now()): boolean {
  if (!lastGameIso) return false;
  return new Date(lastGameIso).getTime() - now <= 21 * 24 * 3600 * 1000;
}

/**
 * Two main colors for every team Rowbird knows about, keyed by `leagueId:code`.
 *
 * Codes come from the schedule feeds (MLB Stats API, NHL web API, ESPN) and are
 * stored on `teams.code`. Colors are the club's primary/secondary pair and are
 * mirrored into `teams.primary_color` / `teams.secondary_color` so the native app
 * and exports can read them straight from the database.
 */

export type Sport = "baseball" | "basketball" | "hockey";

export type PillOverrides = { border?: string | null; background?: string | null; text?: string | null };
export type TeamColors = { primary: string; secondary: string; pill?: PillOverrides };

/** League ids used across the app: MLB, NBA, NHL. */
export const LEAGUE_MLB = 1;
export const LEAGUE_NBA = 12;
export const LEAGUE_NHL = 57;

export function sportForLeague(leagueId: number | null | undefined): Sport | null {
  if (leagueId === LEAGUE_MLB) return "baseball";
  if (leagueId === LEAGUE_NBA) return "basketball";
  if (leagueId === LEAGUE_NHL) return "hockey";
  return null;
}

const RAW: Record<string, [string, string]> = {
  // ---- MLB (league 1) ----
  "1:AZ": ["#A71930", "#D9C690"],
  "1:ATH": ["#003831", "#EFEBCE"],
  "1:ATL": ["#CE1141", "#13274F"],
  "1:BAL": ["#DF4601", "#000000"],
  "1:BOS": ["#BD3039", "#0C2340"],
  "1:CHC": ["#0E3386", "#CC3433"],
  "1:CIN": ["#C6011F", "#000000"],
  "1:CLE": ["#00385D", "#D8881C"],
  "1:COL": ["#300050", "#C4CED4"],
  "1:CWS": ["#13274F", "#C6011F"],
  "1:DET": ["#0C2C55", "#FA4616"],
  "1:HOU": ["#002D5C", "#EB6E1F"],
  "1:KC": ["#004687", "#BD9B5C"],
  "1:LAA": ["#BA0021", "#003263"],
  "1:LAD": ["#005A9C", "#EF3E42"],
  "1:MIA": ["#00A398", "#EF3340"],
  "1:MIL": ["#12284C", "#FFC52F"],
  "1:MIN": ["#002B5C", "#D31145"],
  "1:NYM": ["#002D72", "#FF5F1F"],
  "1:NYY": ["#0C2340", "#A1A9AD"],
  "1:PHI": ["#E81828", "#002D72"],
  "1:PIT": ["#27251F", "#FDB827"],
  "1:SD": ["#36489A", "#FFC425"],
  "1:SEA": ["#0C2C56", "#005C5C"],
  "1:SF": ["#1C2841", "#E03A3E"],
  "1:STL": ["#C41E3A", "#000000"],
  "1:TB": ["#092C5C", "#8E9AA3"],
  "1:TEX": ["#003278", "#C6011F"],
  "1:TOR": ["#13274F", "#E41821"],
  "1:WSH": ["#142257", "#D40C1F"],

  // ---- NBA (league 12) ----
  "12:ATL": ["#E03A3E", "#C1D32F"],
  "12:BKN": ["#000000", "#A1A9AD"],
  "12:BOS": ["#007A33", "#BA9653"],
  "12:CHA": ["#00788C", "#1D1160"],
  "12:CHI": ["#CE1141", "#000000"],
  "12:CLE": ["#860038", "#D5A370"],
  "12:DAL": ["#00538C", "#B4C5CA"],
  "12:DEN": ["#0E2240", "#FEC524"],
  "12:DET": ["#C8102E", "#1D42BA"],
  "12:GS": ["#1D428A", "#FFC72C"],
  "12:HOU": ["#CE1141", "#C4CED4"],
  "12:IND": ["#002D62", "#FDBB30"],
  "12:LAC": ["#1D428A", "#C8102E"],
  "12:LAL": ["#552583", "#FDB927"],
  "12:MEM": ["#5D76A9", "#12173F"],
  "12:MIA": ["#98002E", "#F9A01B"],
  "12:MIL": ["#00471B", "#EEE1C6"],
  "12:MIN": ["#002B5C", "#236192"],
  "12:NO": ["#0C2340", "#C8102E"],
  "12:NY": ["#006BB6", "#F58426"],
  "12:OKC": ["#007AC1", "#EF3B24"],
  "12:ORL": ["#0077C0", "#C4CED4"],
  "12:PHI": ["#006BB6", "#ED174C"],
  "12:PHX": ["#1D1160", "#E56020"],
  "12:POR": ["#E03A3E", "#000000"],
  "12:SA": ["#000000", "#C4CED4"],
  "12:SAC": ["#5A2D81", "#63727A"],
  "12:TOR": ["#CE1141", "#000000"],
  "12:UTAH": ["#002B5C", "#F9A01B"],
  "12:WSH": ["#002B5C", "#E31837"],

  // ---- NHL (league 57) ----
  "57:ANA": ["#000000", "#F9822E"],
  "57:BOS": ["#000000", "#FFB81C"],
  "57:BUF": ["#003087", "#FCB514"],
  "57:CAR": ["#CC0000", "#105800"],
  "57:CBJ": ["#041E42", "#C6011F"],
  "57:CGY": ["#D2001C", "#F5A800"],
  "57:CHI": ["#000000", "#E32633"],
  "57:COL": ["#6F263D", "#236192"],
  "57:DAL": ["#006F58", "#D1A24E"],
  "57:DET": ["#CE2028", "#000000"],
  "57:EDM": ["#FF4C00", "#041E42"],
  "57:FLA": ["#000000", "#C8102E"],
  "57:LAK": ["#000000", "#A2AAAD"],
  "57:MIN": ["#004F30", "#AF1E2D"],
  "57:MTL": ["#AF1E2D", "#192C68"],
  "57:NJD": ["#CE1141", "#000000"],
  "57:NSH": ["#000000", "#FFB81C"],
  "57:NYI": ["#005298", "#F57D2A"],
  "57:NYR": ["#0038A8", "#E8114D"],
  "57:OTT": ["#C52233", "#000000"],
  "57:PHI": ["#F74902", "#000000"],
  "57:PIT": ["#000000", "#FCB514"],
  "57:SJS": ["#006D75", "#000000"],
  "57:SEA": ["#002050", "#006778"],
  "57:STL": ["#002F5F", "#FCB514"],
  "57:TBL": ["#00285C", "#0090CE"],
  "57:TOR": ["#00205B", "#00549C"],
  "57:UTA": ["#00471B", "#C69214"],
  "57:VAN": ["#00205B", "#00843D"],
  "57:VGK": ["#B4975A", "#333F48"],
  "57:WPG": ["#002E5D", "#0090CE"],
  "57:WSH": ["#041E42", "#C6011F"],
};

export const TEAM_COLORS: Record<string, TeamColors> = Object.fromEntries(
  Object.entries(RAW).map(([key, [primary, secondary]]) => [key, { primary, secondary }]),
);

/** Colors for a team, or null when we haven't recorded a pair for it. */
export function colorsFor(leagueId: number | null | undefined, code: string | null | undefined): TeamColors | null {
  if (leagueId == null || !code) return null;
  return TEAM_COLORS[`${leagueId}:${code}`] ?? null;
}

/** The parts of a saved `teams` row needed to work out its colors. */
export type TeamColorRow = {
  code: string | null;
  league_id: number | null;
  primary_color: string | null;
  secondary_color: string | null;
  pill_border_color?: string | null;
  pill_background_color?: string | null;
  pill_text_color?: string | null;
};

/** Colors for a saved team: the pair stored on the row, otherwise the catalog entry. */
export function colorsFromRow(row: TeamColorRow | null | undefined): TeamColors | null {
  if (!row) return null;
  const colors = row.primary_color && row.secondary_color
    ? { primary: row.primary_color, secondary: row.secondary_color }
    : colorsFor(row.league_id, row.code);
  if (!colors) return null;
  if (!row.pill_border_color && !row.pill_background_color && !row.pill_text_color) return colors;
  return { ...colors, pill: { border: row.pill_border_color ?? null, background: row.pill_background_color ?? null, text: row.pill_text_color ?? null } };
}

/** Perceived brightness of a hex color, 0 (black) to 1 (white). */
function luminance(hex: string): number {
  const digits = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!digits) return 0;
  const n = parseInt(digits, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** True when a color is dark enough that white ink should sit on top of it. */
export function isDark(hex: string): boolean {
  return luminance(hex) < 0.6;
}

/** Ink color that stays readable on a badge split between the two team colors. */
export function badgeInk(colors: TeamColors): string {
  return (luminance(colors.primary) + luminance(colors.secondary)) / 2 < 0.55 ? "#FFFFFF" : "#0B0B0B";
}

/** Pill overrides are independent; round badges continue to use the team palette. */
export function teamPillColors(colors: TeamColors) {
  const background = colors.pill?.background ?? colors.primary;
  return {
    background,
    border: colors.pill?.border ?? colors.secondary,
    text: colors.pill?.text ?? (isDark(background) ? "var(--chalk)" : "var(--tile-scrim)"),
  };
}

/** The brand white: the accent outside group pages and for teams with no usable color. */
export const ACCENT_WHITE = "#F4F4F1";
const CARD_COLOR = "#232323";
/** Hue of the amber attention color (`--accent`); team accents must not be mistaken for it. */
const AMBER_HUE = 38;

function rgbOf(hex: string): [number, number, number] | null {
  const digits = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!digits) return null;
  const n = parseInt(digits, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hslOf([r, g, b]: [number, number, number]) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === rn ? ((gn - bn) / d) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

function hexOfHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const part = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two hex colors (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [la, lb] = [relativeLuminance(rgbOf(a) ?? [0, 0, 0]), relativeLuminance(rgbOf(b) ?? [0, 0, 0])];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** A team color usable as an accent: not black or grey, and not close to the amber attention color. */
function accentCandidate(hex: string): { h: number; s: number; l: number } | null {
  const rgb = rgbOf(hex);
  if (!rgb) return null;
  const hsl = hslOf(rgb);
  if (hsl.s < 0.25 || hsl.l < 0.08) return null;
  const fromAmber = Math.abs(((hsl.h - AMBER_HUE + 540) % 360) - 180);
  return fromAmber < 28 ? null : hsl;
}

/**
 * Decorative accent for a group's pages: the team's primary color (else its secondary), lightened
 * with the hue kept until it reads at 4.5:1 on a card. White when neither color qualifies.
 * Used only for date tiles, the season bar, link underlines and small decoration; never for text,
 * attention (amber) or success (green).
 */
export function teamAccent(colors: TeamColors | null | undefined): string {
  if (!colors) return ACCENT_WHITE;
  const pick = accentCandidate(colors.primary) ?? accentCandidate(colors.secondary);
  if (!pick) return ACCENT_WHITE;
  let l = pick.l;
  let hex = hexOfHsl(pick.h, pick.s, l);
  while (contrastRatio(hex, CARD_COLOR) < 4.5 && l < 1) {
    l = Math.min(1, l + 0.01);
    hex = hexOfHsl(pick.h, pick.s, l);
  }
  return hex;
}

export const MEMBER_COLOR_CLASSES = [
  "bg-member-0", "bg-member-1", "bg-member-2", "bg-member-3",
  "bg-member-4", "bg-member-5", "bg-member-6", "bg-member-7",
] as const;
export const MEMBER_TEXT_CLASSES = [
  "text-member-0", "text-member-1", "text-member-2", "text-member-3",
  "text-member-4", "text-member-5", "text-member-6", "text-member-7",
] as const;

export function memberBg(color: number | undefined) {
  return MEMBER_COLOR_CLASSES[(color ?? 7) % 8] ?? "bg-member-7";
}

export function gameDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
export function gameTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
export function timeLeft(iso: string | null) {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "time's up";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}
export function errMsg(e: unknown) {
  return e instanceof Error ? e.message.replace(/^Error: /, "") : "Something went wrong";
}
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}
export function formatMoneySafe(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

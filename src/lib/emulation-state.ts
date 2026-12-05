export type EmulatedUser = { id: string; name: string; avatar: string | null };
const KEY = "rowbird:emulated-user";
export const EMULATION_HEADER = "x-rowbird-emulate-user";
export function getEmulatedUser(): EmulatedUser | null {
  if (typeof window === "undefined") return null;
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (!value || typeof value !== "object" || !("id" in value) || !("name" in value)) return null;
    if (typeof value.id !== "string" || typeof value.name !== "string") return null;
    return { id: value.id, name: value.name, avatar: "avatar" in value && typeof value.avatar === "string" ? value.avatar : null };
  } catch { return null; }
}
export function setEmulatedUser(user: EmulatedUser | null) {
  if (user) sessionStorage.setItem(KEY, JSON.stringify(user));
  else sessionStorage.removeItem(KEY);
}
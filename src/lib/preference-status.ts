import type { Preference } from "@/lib/rules";

/** The member's own answer, as shown on a game card. A neutral answer shows nothing. */
export function preferenceStatusText(preference: Preference | undefined | null): string | null {
  if (preference === "cant") return "Can't go";
  if (preference === "want") return "Really want";
  return null;
}

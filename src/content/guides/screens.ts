import preferences from "@/assets/screens/mobile-preferences.webp.asset.json";
import desktopDraft from "@/assets/screens/desktop-live-draft.webp.asset.json";
import mobileDraft from "@/assets/screens/mobile-live-draft.webp.asset.json";
import calendar from "@/assets/screens/mobile-games-calendar.webp.asset.json";
import groupHome from "@/assets/screens/mobile-group-home-v2.jpg.asset.json";
import gameSheet from "@/assets/screens/mobile-game-sheet.jpg.asset.json";
export type GuideScreen = { image: string | null; width: number; height: number };
/** Set each requested image path when it arrives; null renders nothing. */
export const GUIDE_SCREENS: Record<string, GuideScreen> = {
  "mobile-preferences": { image: preferences.url, width: 402, height: 874 },
  "desktop-live-draft": { image: desktopDraft.url, width: 1367, height: 834 },
  "mobile-live-draft": { image: mobileDraft.url, width: 402, height: 874 },
  "mobile-games-calendar": { image: calendar.url, width: 402, height: 874 },
  "mobile-group-home-v2": { image: groupHome.url, width: 402, height: 874 },
  "game-sheet": { image: gameSheet.url, width: 402, height: 874 },
  "NEW:draft-setup": { image: null, width: 402, height: 874 },
  "NEW:season-costs": { image: null, width: 1440, height: 900 },
  "NEW:ledger": { image: null, width: 402, height: 874 },
  "NEW:pay-handoff": { image: null, width: 402, height: 874 },
  "NEW:template-sheet": { image: null, width: 1440, height: 900 },
  "NEW:tigers-calendar": { image: null, width: 402, height: 874 },
  "NEW:tigers-draft": { image: null, width: 1440, height: 900 },
  "NEW:tigers-group-home": { image: null, width: 402, height: 874 },
  "NEW:offer-or-trade": { image: null, width: 402, height: 874 },
  "NEW:trade-proposal": { image: null, width: 402, height: 874 },
  "NEW:claim-page": { image: null, width: 402, height: 874 },
};
export function firstGuideScreenshot(body: string): string | undefined {
  for (const match of body.matchAll(/\[screen:([^|]+)\|(?:mobile|desktop)\|[^\]]+\]/g)) {
    const name = match[1];
    const image = name ? GUIDE_SCREENS[name]?.image : null;
    if (image) return image.startsWith("https://") ? image : `https://rowbird.app${image}`;
  }
  return undefined;
}

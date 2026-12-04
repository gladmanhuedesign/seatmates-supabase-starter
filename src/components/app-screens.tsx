import groupHome from "@/assets/screens/mobile-group-home-v2.jpg.asset.json";
import gameSheet from "@/assets/screens/mobile-game-sheet.jpg.asset.json";
import calendar from "@/assets/screens/mobile-games-calendar.jpg.asset.json";
import liveDraft from "@/assets/screens/mobile-live-draft.jpg.asset.json";
import dGroupHome from "@/assets/screens/desktop-group-home.png.asset.json";
import dGameSheet from "@/assets/screens/desktop-game-sheet.png.asset.json";
import dGames from "@/assets/screens/desktop-games-list.png.asset.json";
import dDraft from "@/assets/screens/desktop-live-draft.png.asset.json";
import prefs from "@/assets/screens/mobile-preferences.jpg.asset.json";
import cantGo from "@/assets/screens/mobile-cant-go.jpg.asset.json";
import circles from "@/assets/screens/mobile-circles.jpg.asset.json";
import dPrefs from "@/assets/screens/desktop-preferences.png.asset.json";
import dCantGo from "@/assets/screens/desktop-cant-go.png.asset.json";
import dCircles from "@/assets/screens/desktop-circles.png.asset.json";
import { cn } from "@/lib/utils";

/** Real app screenshots (phone + desktop) used on marketing pages. */
export const SCREENS = {
  groupHome: { desktop: dGroupHome.url, mobile: groupHome.url, alt: "Rowbird group home showing the stadium, dues reminder and your next games" },
  gameSheet: { desktop: dGameSheet.url, mobile: gameSheet.url, alt: "A game panel with seats, your answer and what everyone in the group said" },
  calendar: { desktop: dGames.url, mobile: calendar.url, alt: "Games calendar filtered to your own home games" },
  liveDraft: { desktop: dDraft.url, mobile: liveDraft.url, alt: "Live draft with the pick clock running and games to choose from" },
  preferences: { desktop: dPrefs.url, mobile: prefs.url, alt: "Marking each game can't go, neutral or really want" },
  circles: { desktop: dCircles.url, mobile: circles.url, alt: "Your inner circle of friends and family who can take your seats" },
  cantGo: { desktop: dCantGo.url, mobile: cantGo.url, alt: "Can't go: choosing seats and exactly who hears about the offer" },
} as const;

export type ScreenKey = keyof typeof SCREENS;

export function PhoneFrame({ screen, className, eager }: { screen: ScreenKey; className?: string; eager?: boolean }) {
  const s = SCREENS[screen];
  return (
    <div className={cn("relative w-[240px] shrink-0 rounded-[2.4rem] border border-white/10 bg-black p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8),0_0_60px_-30px_var(--primary)]", className)}>
      <img
        src={s.mobile}
        alt={s.alt}
        width={402}
        height={874}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block aspect-[402/874] w-full rounded-[1.9rem] object-cover"
      />
    </div>
  );
}

/** Fanned trio of phones for heroes and feature bands. */
export function PhoneTrio({ screens, className }: { screens: [ScreenKey, ScreenKey, ScreenKey]; className?: string }) {
  return (
    <div className={cn("relative mx-auto flex h-[440px] w-full max-w-[560px] items-center justify-center md:h-[540px]", className)}>
      <PhoneFrame screen={screens[0]} className="absolute left-1/2 hidden w-[200px] -translate-x-[115%] -rotate-6 opacity-80 sm:block md:w-[220px]" />
      <PhoneFrame screen={screens[2]} className="absolute left-1/2 hidden w-[200px] translate-x-[15%] rotate-6 opacity-80 sm:block md:w-[220px]" />
      <PhoneFrame screen={screens[1]} eager className="relative z-10 w-[210px] md:w-[250px]" />
    </div>
  );
}

export function BrowserFrame({ screen, className, eager }: { screen: ScreenKey; className?: string; eager?: boolean }) {
  const s = SCREENS[screen];
  return (
    <div className={cn("overflow-hidden rounded-xl border border-white/10 bg-[#0b0d12] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8),0_0_60px_-30px_var(--primary)]", className)}>
      <div className="flex items-center gap-1.5 border-b border-white/5 px-3 py-2">
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="ml-3 truncate rounded-md bg-white/5 px-3 py-0.5 font-mono text-[10px] text-muted-foreground">rowbird.app</span>
      </div>
      <img
        src={s.desktop}
        alt={s.alt}
        width={1340}
        height={838}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block aspect-[16/10] w-full object-cover object-top"
      />
    </div>
  );
}

/** Desktop window with the matching phone screen overlapping its corner. */
export function DeviceDuo({ screen, className, eager, flip }: { screen: ScreenKey; className?: string; eager?: boolean; flip?: boolean }) {
  return (
    <div className={cn("relative pb-10 pt-10", flip ? "pl-10 sm:pl-16" : "pr-10 sm:pr-16", className)}>
      <BrowserFrame screen={screen} eager={!!eager} />
      <PhoneFrame
        screen={screen}
        eager={!!eager}
        className={cn("absolute bottom-0 w-[110px] rounded-[1.6rem] p-1.5 sm:w-[130px] md:w-[140px] [&>img]:rounded-[1.25rem]", flip ? "left-0" : "right-0")}
      />
    </div>
  );
}

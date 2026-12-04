import groupHome from "@/assets/screens/mobile-group-home.jpg.asset.json";
import gameSheet from "@/assets/screens/mobile-game-sheet.jpg.asset.json";
import calendar from "@/assets/screens/mobile-games-calendar.jpg.asset.json";
import liveDraft from "@/assets/screens/mobile-live-draft.jpg.asset.json";
import { cn } from "@/lib/utils";

/** Real app screenshots used on marketing pages. Add `desktop` URLs when desktop captures exist. */
export const SCREENS = {
  groupHome: { mobile: groupHome.url, alt: "Rowbird group home showing the stadium, dues reminder and your next games" },
  gameSheet: { mobile: gameSheet.url, alt: "A game panel with seats, your answer and what everyone in the group said" },
  calendar: { mobile: calendar.url, alt: "Games calendar filtered to your own home games" },
  liveDraft: { mobile: liveDraft.url, alt: "Live draft with the pick clock running and games to choose from" },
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

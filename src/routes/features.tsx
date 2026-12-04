import { createFileRoute } from "@tanstack/react-router";
import { DeviceDuo, type ScreenKey } from "@/components/app-screens";
import { CtaBand, MarketingShell, marketingHead } from "@/components/marketing-shell";

export const Route = createFileRoute("/features")({
  staticData: { sitemap: true },
  head: () =>
    marketingHead(
      "/features",
      "Features: split season tickets with friends · Rowbird",
      "One home for your group, game preferences, live drafts, circles, trades between members and offers to your circle.",
      [
        {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Rowbird features",
          itemListElement: STEPS.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.t, description: s.d })),
        },
      ],
    ),
  component: Features,
});

const STEPS: { t: string; d: string; screen?: ScreenKey }[] = [
  { t: "One home for your group", d: "Your group's home shows your next games, what you owe, how the season is going and what's happening — with Offer it up and Trade it one tap away on every game.", screen: "groupHome" },
  { t: "Set your preferences", d: "Mark each game \"can't go\", \"really want\" or leave it neutral. Everyone in the group can see the answers, so the split, trades and offers go to the right people.", screen: "preferences" },
  { t: "Draft or hand out the season", d: "Run a live draft together with a pick clock, or let the organizer hand-pick, split fairly or deal at random. Can't-go games are respected first.", screen: "liveDraft" },
  { t: "Build your circle", d: "Add the friends and family who'd happily take a game off your hands — a name plus an email or phone. Everyone in the group sees their names; only you see how to reach them.", screen: "circles" },
  { t: "Trade games between members", d: "Swap any games for any games, with or without cash. See who can't go or really wants each night, and seats only change hands once both sides confirm.", screen: "gameSheet" },
  { t: "Offer games to your circle", d: "Can't go? Pick your seats, then choose exactly who hears about it: your whole inner circle, a few of them, group members, or everyone's circles. Nobody else is notified until you add them.", screen: "cantGo" },
];

function Features() {
  return (
    <MarketingShell>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_70%)]" />
        <div className="mx-auto max-w-6xl px-5 pb-6 pt-14 md:pt-20">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">Everything your group needs</p>
          <h1 className="mt-3 font-display text-5xl font-extrabold leading-none md:text-7xl">Features</h1>
          <div className="stitch mt-6 max-w-xs" />
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">Everything you need to split season tickets with friends, from the first pick to the last ticket handed off.</p>
        </div>
        <ol className="mx-auto max-w-6xl px-5 pb-16">
          {STEPS.map((s, i) =>
            s.screen ? (
              <li key={s.t} className="grid items-center gap-8 border-t py-12 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-14">
                <div className={i % 2 ? "min-w-0 md:order-2" : "min-w-0"}>
                  <span className="font-mono text-6xl font-extrabold text-primary/80 md:text-7xl">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="mt-2 font-display text-3xl font-extrabold md:text-4xl">{s.t}</h2>
                  <p className="mt-3 max-w-md text-lg text-muted-foreground">{s.d}</p>
                </div>
                <div className="min-w-0">
                  <DeviceDuo screen={s.screen} eager={i === 0} flip={i % 2 === 1} />
                </div>
              </li>
            ) : (
              <li key={s.t} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-5 border-t py-10">
                <span className="font-mono text-4xl font-extrabold text-primary/80">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <h2 className="font-display text-2xl font-extrabold">{s.t}</h2>
                  <p className="mt-2 max-w-2xl text-muted-foreground">{s.d}</p>
                </div>
              </li>
            ),
          )}
        </ol>
      </section>
      <CtaBand />
    </MarketingShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { Bell, CalendarDays, CalendarSync, Camera, HandCoins, Heart, Home, Layers, MessagesSquare, Repeat2, Send, Smartphone, Trophy, Users, type LucideIcon } from "lucide-react";
import { DeviceDuo, type ScreenKey } from "@/components/app-screens";
import { CtaBand, MarketingShell, marketingHead, PopLabel } from "@/components/marketing-shell";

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

const STEPS: { t: string; d: string; screen: ScreenKey; tag: string; icon: LucideIcon }[] = [
  { t: "One home for your group", d: "Your group's home shows your next games, what you owe, how the season is going and what's happening — with one Manage link on every game you hold: let someone have it, open it to trades, or swap it for a specific game.", screen: "groupHome", tag: "Home", icon: Home },
  { t: "Set your preferences", d: "Mark each game \"can't go\", \"really want\" or leave it neutral. Everyone in the group can see the answers, so the split, trades and offers go to the right people.", screen: "preferences", tag: "Preferences", icon: Heart },
  { t: "Draft or hand out the season", d: "Run a live draft together with a pick clock, or let the organizer hand-pick, split fairly or deal at random. Can't-go games are respected first.", screen: "liveDraft", tag: "Draft", icon: Trophy },
  { t: "Build your circle", d: "Add the friends and family who'd happily take a game off your hands — a name plus an email or phone. Everyone in the group sees their names; only you see how to reach them.", screen: "circles", tag: "Circles", icon: Users },
  { t: "Trade games between members", d: "Swap any games for any games, with or without cash. See who can't go or really wants each night, and seats only change hands once both sides confirm.", screen: "gameSheet", tag: "Trades", icon: Repeat2 },
  { t: "Offer games to your circle", d: "Can't go? Pick your seats, then choose exactly who hears about it: your whole inner circle, a few of them, group members, or everyone's circles. Nobody else is notified until you add them.", screen: "cantGo", tag: "Offers", icon: Send },
];

const MORE: { t: string; d: string; icon: LucideIcon }[] = [
  { icon: MessagesSquare, t: "Chat built in", d: "A group chat, a thread on every offer and private messages between buyer and seller — with live updates as each step happens." },
  { icon: HandCoins, t: "Dues and payments", d: "Season dues split by share, pre-filled Venmo, Cash App, PayPal or Zelle links, and a ledger that keeps everyone square." },
  { icon: Send, t: "Ticket handoffs", d: "The buyer's transfer email, a copy button and Open Ticketmaster. Both sides confirm, then the seats move." },
  { icon: CalendarSync, t: "Schedules that stay current", d: "Every MLB, NBA and NHL home schedule pulled in and kept in sync. Moved games keep their holders." },
  { icon: CalendarDays, t: "List or calendar", d: "See the season your way, filter to your own games or a member's, with away games greyed in for context." },
  { icon: Bell, t: "Notifications", d: "Know when you're offered a game, a trade comes in, a draft is scheduled or it's your pick." },
  { icon: Layers, t: "Every group, one place", d: "Share seats with more than one group? Switch between them, or see all your games and trades together." },
  { icon: Camera, t: "Stadium views", d: "Every group page and game wears its stadium photo and team colors." },
  { icon: Smartphone, t: "Install it on your phone", d: "Add Rowbird to your home screen and it opens like an app." },
];

function Features() {
  return (
    <MarketingShell>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_70%)]" />
        <div className="mx-auto max-w-6xl px-5 pb-6 pt-14 md:pt-20">
          <PopLabel dot>Everything your group needs</PopLabel>
          <h1 className="mt-3 font-display text-5xl font-extrabold leading-none md:text-7xl">Features</h1>
          <div className="stitch mt-6 max-w-xs" />
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">Everything you need to split season tickets with friends, from the first pick to the last ticket handed off.</p>
          <nav aria-label="Features" className="mt-8 flex flex-wrap gap-2">
            {STEPS.map((f) => (
              <a key={f.tag} href={`#${f.tag.toLowerCase()}`} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground">
                <f.icon className="size-4 text-primary" />
                {f.tag}
              </a>
            ))}
          </nav>
        </div>
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10">
          {STEPS.map((f, i) => (
            <article
              key={f.t}
              id={f.tag.toLowerCase()}
              className="grid scroll-mt-24 items-center gap-8 overflow-hidden rounded-3xl border bg-card/50 p-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-12 md:p-10"
            >
              <div className={i % 2 ? "min-w-0 md:order-2" : "min-w-0"}>
                <p className="inline-flex items-center gap-2 rounded-full bg-brand-pop-tint px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-brand-pop">
                  <f.icon className="size-3.5" />
                  {f.tag}
                </p>
                <h2 className="mt-4 font-display text-3xl font-extrabold md:text-4xl">{f.t}</h2>
                <p className="mt-3 max-w-md text-lg text-muted-foreground">{f.d}</p>
              </div>
              <div className="min-w-0">
                <DeviceDuo screen={f.screen} eager={i === 0} flip={i % 2 === 1} />
              </div>
            </article>
          ))}
        </div>
        <div className="mx-auto max-w-6xl px-5 pb-20 pt-6">
          <h2 className="font-display text-3xl font-extrabold md:text-4xl">And a lot more</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MORE.map((m) => (
              <div key={m.t} className="rounded-2xl border bg-card p-5">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-pop-tint"><m.icon className="size-6 text-brand-pop" aria-hidden /></span>
                <h3 className="mt-3 font-display text-lg font-bold">{m.t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{m.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CtaBand />
    </MarketingShell>
  );
}

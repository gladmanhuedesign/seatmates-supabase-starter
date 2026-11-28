import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, HandCoins, MessagesSquare, Repeat2, Send, Users } from "lucide-react";
import { CtaBand, MarketingShell, marketingHead } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { StadiumHeroBg } from "@/components/stadium-hero-bg";

export const Route = createFileRoute("/")({
  head: () => marketingHead(
    "Rowbird — run your shared season tickets",
    "For friends and family who share a season-ticket package: split the games fairly, pass on the ones you can't use, and keep everyone square.",
  ),
  component: Landing,
});

const FEATURES = [
  { icon: CalendarDays, t: "Split the season fairly", d: "Everyone marks the games they can't make or really want. Rowbird deals them out by share — automatically, at random, by hand or in a live draft." },
  { icon: Users, t: "Offer in order", d: "Can't go? Your inner circle hears first, then the group, then friends further out — each with a timer so nothing stalls." },
  { icon: Repeat2, t: "Trade games", d: "Swap any games for any games, with or without cash. Seats only change hands once both sides confirm." },
  { icon: HandCoins, t: "Get paid, one tap", d: "Venmo, Cash App, PayPal or Zelle with the amount filled in. The ledger keeps dues and payments straight." },
  { icon: MessagesSquare, t: "Chat that stays on topic", d: "A chat for the group, a thread for every offer, and private messages between buyer and seller." },
  { icon: Send, t: "Send and done", d: "The buyer's transfer email, a copy button and Open Ticketmaster. Done in seconds." },
];

const LEAGUES = ["MLB", "NBA", "NHL"];

function Landing() {
  return (
    <MarketingShell>
      <section className="relative isolate">
        <StadiumHeroBg />
        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-12 md:pt-20">
        <p className="mb-5 inline-block rounded-full bg-secondary px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-secondary-foreground">
          81 home games. One group text too many.
        </p>
        <h1 className="max-w-4xl font-display text-5xl font-extrabold leading-[0.95] md:text-7xl">
          The season, run by the people who share the seats.
        </h1>
        <div className="stitch mt-6 max-w-xs" />
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Rowbird keeps track of who has every game, deals out the season fairly, passes on the nights you can't make it,
          and walks every handoff from "I want it" to tickets in hand.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 px-6 text-base">
            <Link to="/waitlist">Join the waitlist <ArrowRight /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
            <Link to="/how-it-works">See how it works</Link>
          </Button>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Every home game, pulled in for you:</span>
          {LEAGUES.map((l) => (
            <span key={l} className="rounded-md border px-2 py-0.5 font-mono text-xs font-bold text-foreground">{l}</span>
          ))}
        </div>
        </div>
      </section>

      <section className="border-y border-border/60 bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, t, d }) => (
            <div key={t}>
              <Icon className="mb-3 size-7 text-accent" />
              <h3 className="font-display text-xl font-bold">{t}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center">
        <div>
          <h2 className="font-display text-3xl font-extrabold md:text-4xl">Built for the friend who's been running the spreadsheet.</h2>
          <p className="mt-4 text-muted-foreground">
            You know the drill: a shared sheet, a dozen texts per game, and someone who still owes for April. Rowbird gives the organizer
            one place to set the plan and gives everyone else one tap to say yes.
          </p>
        </div>
        <ul className="grid gap-3">
          {["Set up your plan in minutes — full season or just the games you bought", "Invite your group by email", "Everyone sees their games on a calendar", "Nobody gets handed a game they can't go to"].map((x) => (
            <li key={x} className="rounded-lg border bg-card px-4 py-3 text-sm">{x}</li>
          ))}
        </ul>
      </section>

      <CtaBand />
    </MarketingShell>
  );
}

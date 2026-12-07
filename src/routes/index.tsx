import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, HandCoins, MessagesSquare, Repeat2, Send, Users } from "lucide-react";
import { CtaBand, IosComingSoon, MarketingShell, SITE_URL, marketingHead } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { StadiumHeroBg } from "@/components/stadium-hero-bg";
import { DeviceDuo } from "@/components/app-screens";
import ogPreview from "@/assets/og-preview.mp4.asset.json";
import { guides } from "@/content/guides";

const ogVideoUrl = `https://rowbird.app${ogPreview.url}`;

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => {
    const head = marketingHead(
      "/",
      "Rowbird: split season tickets with friends (MLB, NBA, NHL)",
      "Share a season-ticket package with friends or family? Rowbird splits the games fairly, runs a season ticket draft, handles trades and keeps everyone paid.",
      [
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Rowbird",
          url: SITE_URL,
          logo: `${SITE_URL}/icons/rowbird-512.png`,
          email: "privacy@rowbird.app",
        },
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Rowbird",
          url: SITE_URL,
        },
        {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "Rowbird",
          url: SITE_URL,
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Web",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
      ],
    );
    head.meta.push(
      { property: "og:video", content: ogVideoUrl },
      { property: "og:video:secure_url", content: ogVideoUrl },
      { property: "og:video:type", content: "video/mp4" },
      { property: "og:video:width", content: "1200" },
      { property: "og:video:height", content: "630" },
    );
    return head;
  },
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

function Landing() {
  return (
    <MarketingShell>
      <section className="relative isolate">
        <StadiumHeroBg />
        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-12 md:pt-20">
        <p className="mb-5 inline-flex items-center rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-primary">
          Season ticket sharing for MLB, NBA &amp; NHL and more to come...
        </p>
        <h1 className="max-w-4xl font-display text-5xl font-extrabold leading-[0.95] md:text-7xl">
          The season, run by the people who share the seats.
        </h1>
        <div className="stitch mt-6 max-w-xs" />
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          The easy way to split season tickets. Rowbird keeps track of who has every game, deals out the season fairly,
          passes on the nights you can't make it, and walks every handoff from "I want it" to tickets in hand.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 px-6 text-base">
            <Link to="/waitlist">Join the waitlist <ArrowRight /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
            <Link to="/features">See all features</Link>
          </Button>
        </div>
        <IosComingSoon className="mt-6" />
        </div>
      </section>

      <section className="border-y border-border/60 bg-card">
        <h2 className="sr-only">Everything your season-ticket group needs</h2>
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, t, d }) => (
            <div key={t}>
              <Icon className="mb-3 size-7 text-primary" />
              <h3 className="font-display text-xl font-bold">{t}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden border-y bg-card/40">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">See it in action</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold md:text-4xl">Your whole season, on any screen.</h2>
            <p className="mt-4 text-muted-foreground">Your next games, what everyone can make, and a live draft that keeps the clock honest — on your laptop or your phone.</p>
            <Link to="/features" className="mt-6 inline-flex items-center gap-2 font-semibold text-primary hover:underline">See all features <ArrowRight className="size-4" /></Link>
          </div>
          <DeviceDuo screen="groupHome" />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center">
        <div>
          <h2 className="font-display text-3xl font-extrabold md:text-4xl">Built for the friend who's been running the spreadsheet.</h2>
          <p className="mt-4 text-muted-foreground">
            You know the drill when you share season tickets with friends: a shared sheet, a dozen texts per game, and someone who
            still owes for April. Rowbird gives the organizer one place to set the plan, or run a season ticket draft, and gives
            everyone else one tap to say yes.
          </p>
        </div>
        <ul className="grid gap-3">
          {["Set up your plan in minutes — full season or just the games you bought", "Invite your group by email", "Everyone sees their games on a calendar", "Nobody gets handed a game they can't go to"].map((x) => (
            <li key={x} className="rounded-lg border bg-card px-4 py-3 text-sm">{x}</li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="border-t pt-10">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">From the Rowbird guidebook</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-3xl font-extrabold">Guides for organizers</h2>
            <Link to="/guides" className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">View all guides <ArrowRight className="size-4" /></Link>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {guides.map((guide) => (
              <Link key={guide.slug} to="/guides/$slug" params={{ slug: guide.slug }} className="rounded-xl border bg-card p-4 text-sm font-semibold leading-6 transition-colors hover:border-primary/50">
                {guide.h1}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <CtaBand />
    </MarketingShell>
  );
}

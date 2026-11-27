import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, HandCoins, Send, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Seatmates — run your shared season tickets" },
      { name: "description", content: "For friends and family who share a season-ticket package: split games, offer the ones you can't use, get paid and send tickets." },
      { property: "og:title", content: "Seatmates — run your shared season tickets" },
      { property: "og:description", content: "Split games, offer the ones you can't use, get paid and send tickets — one tap at a time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <Button asChild variant="outline" size="sm">
          <Link to={signedIn ? "/home" : "/auth"}>{signedIn ? "Open app" : "Sign in"}</Link>
        </Button>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-16 pt-8 md:pt-16">
        <p className="mb-4 inline-block rounded-full bg-secondary px-3 py-1 text-xs font-bold uppercase tracking-widest text-secondary-foreground">
          81 home games. One group text too many.
        </p>
        <h1 className="max-w-3xl font-display text-5xl font-extrabold leading-[0.95] md:text-7xl">
          The season, run by the people who share the seats.
        </h1>
        <div className="stitch mt-6 max-w-xs" />
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Seatmates keeps track of who has every game, sends the ones you can't use to the right friends in order,
          and walks each handoff from "I want it" to tickets in hand.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 px-6 text-base">
            <Link to={signedIn ? "/home" : "/auth"}>
              {signedIn ? "Go to my season" : "Start with your phone"} <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <section className="bg-field text-field-foreground">
        <div className="mx-auto grid max-w-5xl gap-px px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: CalendarDays, t: "Split the season", d: "Load your team's home schedule and hand out games — or single seats — on a calendar." },
            { icon: Users, t: "Offer in order", d: "Can't go? Your inner circle hears first, then the group, then friends further out." },
            { icon: HandCoins, t: "Get paid, one tap", d: "Venmo, Cash App, PayPal or Zelle with the amount filled in, and a timer so nothing stalls." },
            { icon: Send, t: "Send and done", d: "The buyer's email, a copy button and Open Ticketmaster. The ledger updates itself." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="p-4">
              <Icon className="mb-3 size-7 text-accent" />
              <h3 className="font-display text-xl font-bold">{t}</h3>
              <p className="mt-1 text-sm opacity-80">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-5xl px-5 py-8 text-sm text-muted-foreground">
        Seatmates never asks for your Ticketmaster login and never moves money.
      </footer>
    </div>
  );
}

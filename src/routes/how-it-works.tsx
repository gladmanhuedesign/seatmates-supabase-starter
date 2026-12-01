import { createFileRoute } from "@tanstack/react-router";
import { CtaBand, MarketingShell, marketingHead } from "@/components/marketing-shell";

export const Route = createFileRoute("/how-it-works")({
  staticData: { sitemap: true },
  head: () =>
    marketingHead(
      "/how-it-works",
      "How to split season tickets with friends · Rowbird",
      "Set up your plan, split the games fairly, pass on the nights you can't make, and keep everyone square.",
      [
        {
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: "How to split season tickets with friends using Rowbird",
          step: STEPS.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.t, text: s.d })),
        },
      ],
    ),
  component: HowItWorks,
});

const STEPS = [
  { t: "Set up your plan", d: "Pick your team and we pull in the home schedule. Choose the full season or tick the games you bought, set the cost, and say how many people you're splitting with." },
  { t: "Invite your group", d: "Add everyone by email. Each person gets a share, and dues are split to match." },
  { t: "Everyone marks their games", d: "Members mark each game \"can't go\", \"really want\" or leave it open. Only they and the organizer see the answers." },
  { t: "Hand out the season", d: "The organizer picks how: a fair automatic split, a random deal by share, a live draft together, or by hand. Can't-go games are respected first." },
  { t: "Pass on what you can't use", d: "Offer a game and it goes out in order — your inner circle, then the group, then friends further out — each with its own window." },
  { t: "Get paid and send tickets", d: "Payment links come pre-filled, the buyer's transfer email is one tap away, and the ledger updates itself." },
];

function HowItWorks() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-4xl px-5 py-14 md:py-20">
        <h1 className="font-display text-5xl font-extrabold leading-none md:text-6xl">How it works</h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">How to split your season tickets with friends, from the first game on the schedule to the last ticket sent.</p>
        <ol className="mt-12 grid gap-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="grid grid-cols-[auto_minmax(0,1fr)] gap-5 rounded-xl border bg-card p-5">
              <span className="grid size-10 place-items-center rounded-full bg-primary font-mono text-lg font-bold text-primary-foreground">{i + 1}</span>
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold">{s.t}</h2>
                <p className="mt-1 text-muted-foreground">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <CtaBand />
    </MarketingShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { CtaBand, MarketingShell, marketingHead } from "@/components/marketing-shell";
import { PhoneTrio } from "@/components/app-screens";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/faq")({
  staticData: { sitemap: true },
  head: () =>
    marketingHead(
      "/faq",
      "Season ticket sharing FAQ · Rowbird",
      "Answers about leagues, payments, privacy and getting off the Rowbird waitlist.",
      [
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: QA.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
        },
      ],
    ),
  component: Faq,
});

const QA = [
  { q: "Which teams are supported?", a: "Every MLB, NBA and NHL team for the current or upcoming season. We pull in the home schedule and keep it updated if games move." },
  { q: "Does Rowbird handle money?", a: "No. Rowbird pre-fills Venmo, Cash App, PayPal or Zelle with the right amount and keeps the ledger, but payments happen in those apps." },
  { q: "Do you need my Ticketmaster login?", a: "Never. When you hand off a game, Rowbird shows the buyer's transfer email and a shortcut to open Ticketmaster — you send the tickets yourself." },
  { q: "Who can see my availability?", a: "Everyone in your group can see which games you can't make or really want, so trades and offers go to the right people. People outside your group never see it." },
  { q: "Can we split seats, not just games?", a: "Yes. Games are handed out whole, and seats can be split up afterwards or offered one at a time." },
  { q: "How does the waitlist work?", a: "Tell us your team and how many people share your tickets. We let groups in a few at a time, and you'll hear from us when you're approved. If a friend invited you to their group, use the personal link they sent and you can sign up right away." },
];

function Faq() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-5 py-14 md:py-20">
        <h1 className="font-display text-5xl font-extrabold leading-none md:text-6xl">Rowbird FAQ: sharing season tickets</h1>
        <Accordion type="single" collapsible className="mt-10">
          {QA.map((x) => (
            <AccordionItem key={x.q} value={x.q}>
              <AccordionTrigger className="text-left font-display text-lg">{x.q}</AccordionTrigger>
              {/* Always rendered so answers are in the server HTML; closed answers collapse to zero height and become invisible once the close animation ends. */}
              <AccordionContent
                forceMount
                outerClassName="data-[state=closed]:h-0 data-[state=closed]:invisible transition-[visibility] duration-200"
                className="text-base text-muted-foreground"
              >{x.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
      <section className="border-t bg-card/40">
        <div className="mx-auto grid max-w-5xl items-center gap-8 px-5 py-14 md:grid-cols-2">
          <div className="min-w-0">
            <h2 className="font-display text-3xl font-extrabold">Still curious? Have a look.</h2>
            <p className="mt-3 text-muted-foreground">This is what your group sees: every game on a calendar, a panel for each night, and who's got it.</p>
          </div>
          <PhoneTrio screens={["calendar", "gameSheet", "groupHome"]} className="h-[420px] md:h-[480px]" />
        </div>
      </section>
      <CtaBand />
    </MarketingShell>
  );
}

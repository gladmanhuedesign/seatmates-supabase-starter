import { createFileRoute } from "@tanstack/react-router";
import { CtaBand, MarketingShell, marketingHead } from "@/components/marketing-shell";
import { DeviceDuo, type ScreenKey } from "@/components/app-screens";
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

type Section = { id: string; title: string; blurb: string; screen?: ScreenKey; items: { q: string; a: string }[] };

const SECTIONS: Section[] = [
  {
    id: "getting-started",
    title: "Getting started",
    blurb: "What Rowbird is for and how to get your group in.",
    screen: "groupHome",
    items: [
      { q: "What is Rowbird?", a: "Rowbird is a home base for a group that shares season tickets. It pulls in your team's home schedule, splits the games fairly, and keeps offers, trades, chat and dues in one place instead of a long group text." },
      { q: "Which teams are supported?", a: "Every MLB, NBA and NHL team for the current or upcoming season. We pull in the home schedule and keep it updated if games move." },
      { q: "How does the waitlist work?", a: "Tell us your team and how many people share your tickets. We let groups in a few at a time, and you'll hear from us when you're approved. If a friend invited you to their group, use the personal link they sent and you can sign up right away." },
      { q: "My team isn't listed. Can I still join?", a: "Yes. Pick \"Other\" on the waitlist form and type in your team and league. It helps us decide which leagues to add next." },
      { q: "How do I sign in?", a: "With your email or phone number. We send you a one-time code, so there's no password to remember." },
      { q: "Can I be in more than one group?", a: "Yes. Use the group switcher at the top to jump between groups, or pick All groups to see games, trades and offers from every group together." },
      { q: "Is there an app?", a: "Rowbird works in any phone or computer browser, and you can add it to your home screen so it opens like an app. A native iOS app is coming soon." },
    ],
  },
  {
    id: "splitting",
    title: "Splitting the season",
    blurb: "How games get handed out so nobody gets stuck with nights they can't make.",
    screen: "preferences",
    items: [
      { q: "How are games divided up?", a: "Your group's admin picks one of four ways: a fair automatic split, a random split, handing games out by hand, or a live draft where everyone takes turns picking." },
      { q: "Can I say which games I can't make?", a: "Yes. Before anything is handed out, mark each game \"can't go\" or \"really want\", or leave it neutral. Automatic and random splits never give you a game you said you can't go to, then balance shares, then try to give you the games you really want." },
      { q: "Who can see my availability?", a: "Everyone in your group can see which games you can't make or really want, so trades and offers go to the right people. People outside your group never see it." },
      { q: "When does the split happen?", a: "Your admin starts it once everyone with a share has answered, or once the answer deadline passes. Answers are locked when the split starts." },
      { q: "What if people own different shares?", a: "Each member can hold a different share of the season, and the split respects that. If the group changes size, the admin can rebalance remaining games without touching recorded payments." },
      { q: "Can we split seats, not just games?", a: "Yes. Games are handed out whole, and seats can be split up afterwards or offered one at a time." },
      { q: "Can I change my preferences after the split?", a: "Yes. Update them from any game's menu. It won't reshuffle anything, but it helps when people are putting together trades." },
    ],
  },
  {
    id: "draft",
    title: "Live drafts",
    blurb: "Pick your games in turns, like a fantasy draft.",
    screen: "liveDraft",
    items: [
      { q: "How does a live draft work?", a: "Members take turns picking games in a snake order. Each pick has a clock, and you can see every pick made so far, your own picks, and how many Monday, Tuesday or weekend games you have." },
      { q: "Can the draft be scheduled?", a: "Yes. The admin sets a date and time, everyone is notified, and a countdown appears on Home six hours before. The draft starts automatically once everyone is ready." },
      { q: "What if I miss my pick or close the window?", a: "The draft keeps running on our side. If your clock runs out, Rowbird picks for you, starting with games you starred or marked really want." },
    ],
  },
  {
    id: "offers",
    title: "Can't go? Offers & circles",
    blurb: "Get your seats to people you trust, in the order you choose.",
    screen: "cantGo",
    items: [
      { q: "What happens when I can't make a game?", a: "Tap \"Can't go\" on the game, pick the seats and price, and choose exactly who hears about it. Nobody else is notified until you decide to widen it." },
      { q: "What is my inner circle?", a: "Friends and family you'd give your seats to. Add them with a name and an email or phone number. Everyone's inner circles together make up the group-wide circle." },
      { q: "Who can see my circle contacts?", a: "Your group sees their names. Their email and phone number are only visible to you." },
      { q: "Who can I offer a game to?", a: "Any mix of your inner circle (all or just some people), group members (all or some), and group members' inner circles, which is all-or-nothing. You can open it to more people later without re-notifying anyone." },
      { q: "Do friends outside the group need an account?", a: "They get a personal link to claim or pass on the offer." },
    ],
  },
  {
    id: "trades",
    title: "Trades",
    blurb: "Swap games with other members, with or without cash.",
    screen: "gameSheet",
    items: [
      { q: "What can I trade?", a: "Any of your games for any of theirs, with cash or with nothing extra. Trades can be accepted, declined or countered." },
      { q: "What does Offer or trade do?", a: "Every game you hold has one Offer or trade button with three choices. Someone can have it: give it away or sell it to your group or circle. Open to trades: let your group know you'd swap it, with what you're looking for, and they send you offers. Swap for a specific game: pick a game another member holds and propose a swap. A game does one of these at a time, and the game shows which: Up for grabs, Open to trades or Swap proposed." },
      { q: "Who sees that I'm open to trades?", a: "Only members of your group. Friends and circle contacts never see it. If nothing's been accepted four days before the game, Rowbird reminds you once in case you'd rather offer it up." },
      { q: "When do the tickets officially change hands?", a: "Only after both sides confirm the tickets, and any agreed cash, were actually exchanged. Until then the seats are reserved so nobody else can claim them." },
      { q: "Can I see what someone else wants before I propose a trade?", a: "Yes. The trade screen shows which games each person marked can't go or really want." },
    ],
  },
  {
    id: "money",
    title: "Money, tickets & privacy",
    blurb: "Rowbird keeps track. It never holds your money or your logins.",
    screen: "circles",
    items: [
      { q: "Does Rowbird handle money?", a: "No. Rowbird pre-fills Venmo, Cash App, PayPal or Zelle with the right amount and keeps the ledger, but payments happen in those apps." },
      { q: "How do season dues work?", a: "Admins set the season cost and each member's dues. The ledger shows what's been paid, and you'll see a reminder on Home only when you owe something." },
      { q: "Do you need my Ticketmaster login?", a: "Never. When you hand off a game, Rowbird shows the buyer's transfer email and a shortcut to open Ticketmaster — you send the tickets yourself." },
      { q: "Is there chat?", a: "Yes. Each group has a chat, every offer has its own thread, and buyers and sellers can message one-on-one. You can mute, block or report anyone." },
      { q: "What happens next season?", a: "An admin can set up next season by copying the members, roles, shares, circles and costs. Assignments, trades and the ledger start fresh." },
      { q: "Can I delete my account?", a: "Yes, from Settings in your profile. See our Privacy Policy for what we keep and why." },
    ],
  },
];

const QA = SECTIONS.flatMap((s) => s.items);

function Faq() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-6xl px-5 pt-14 md:pt-20">
        <h1 className="max-w-3xl font-display text-5xl font-extrabold leading-none md:text-6xl">Rowbird FAQ: sharing season tickets</h1>
        <nav aria-label="FAQ topics" className="mt-8 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/20">{s.title}</a>
          ))}
        </nav>
      </section>
      {SECTIONS.map((sec, i) => (
        <section key={sec.id} id={sec.id} className="scroll-mt-24 border-b border-border/60 last:border-b-0">
          <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className={`min-w-0 ${i % 2 ? "lg:order-2" : ""}`}>
              <h2 className="font-display text-3xl font-extrabold">{sec.title}</h2>
              <p className="mt-2 text-muted-foreground">{sec.blurb}</p>
              <Accordion type="single" collapsible className="mt-6">
                {sec.items.map((x) => (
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
            </div>
            {sec.screen && <DeviceDuo screen={sec.screen} className="lg:sticky lg:top-24" flip={i % 2 === 1} />}
          </div>
        </section>
      ))}
      <CtaBand />
    </MarketingShell>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { AppShell, Card, Section } from "@/components/app-shell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const CONTACT_EMAIL = "dan@gladmanhue.com";

const FAQ = [
  {
    q: "What is Rowbird?",
    a: "Rowbird splits a season ticket plan among a group of friends. Everyone sees the same schedule, says which games they can make, and the games get handed out fairly instead of by whoever texts first.",
  },
  {
    q: "Who can join?",
    a: "Rowbird is opening by invitation. Either someone in your group invites your email, or you join the waitlist and a Rowbird admin approves you. Once you're in, your own group can invite the rest of your people.",
  },
  {
    q: "How do games get handed out?",
    a: "When the group is set up, the owner picks a method: an even split, a random draw by share, a live draft everyone joins, or the admin handing them out by hand. Everyone marks which games they can't go to first, so nobody gets a game they can't attend unless there's no other choice.",
  },
  {
    q: "I can't go to one of my games. What now?",
    a: "Tap Offer or trade on the game and pick one of three choices. Someone can have it: give it away or sell it to your group or circle, and Rowbird walks you through the handoff. Open to trades: your group sees you'd swap it and sends you trade offers. Swap for a specific game: pick a game another member holds and propose a swap. A game does one of these at a time; picking another asks you to switch.",
  },
  {
    q: "Can I swap a game for one of someone else's?",
    a: "Yes. Tap Ask to swap on their game (or Offer or trade, then Swap for a specific game, on yours), pick the games you'd give and get, and add cash if you want. The other person can accept, decline, or counter. Games only change hands after you both confirm the tickets and any money actually moved.",
  },
  {
    q: "Does Rowbird move money?",
    a: "No. Cash is something you two agree on and send yourselves — Venmo, Cash App, PayPal, Zelle, or cash. Rowbird just asks you both to confirm it happened before the swap completes.",
  },
  {
    q: "Who can see what I mark on games?",
    a: "Only you and your group's admins. Your answers stay private from the rest of the group, and they lock once the games start being handed out.",
  },
  {
    q: "How do I change my name or photo?",
    a: "Profile → Profile. Your photo shows next to your name in chat, in member lists, and on the games you hold.",
  },
  {
    q: "How do I stop getting emails?",
    a: "Profile → Settings has switches for offer and handoff emails, trade emails, and group news. Alerts inside Rowbird keep arriving either way.",
  },
  {
    q: "How do I delete my account?",
    a: "Profile → Settings → Delete account. You'll be asked to type your email to confirm. If you're the only owner of a group, hand ownership to someone else first.",
  },
];

export const Route = createFileRoute("/_authenticated/profile_/help")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Help — Rowbird" },
      { name: "description", content: "How Rowbird works: season splits, offers, trades, dues and your account." },
      { property: "og:title", content: "Help — Rowbird" },
      { property: "og:description", content: "How Rowbird works: season splits, offers, trades, dues and your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HelpPage,
});

function HelpPage() {
  return (
    <AppShell title="Help" back>
      <Section title="Common questions">
        <Card className="p-0">
          <Accordion type="single" collapsible className="px-4">
            {FAQ.map((item, i) => (
              <AccordionItem key={item.q} value={`q${i}`} className="border-b-0 [&:not(:last-child)]:border-b">
                <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">{item.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Card>
      </Section>

      <Section title="Still stuck?">
        <Card className="flex items-center gap-3 p-4">
          <Mail className="size-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Email us and we'll sort it out.</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-mono text-sm font-semibold text-primary underline">
              {CONTACT_EMAIL}
            </a>
          </div>
        </Card>
      </Section>
      <nav aria-label="Legal" className="mt-6 flex flex-wrap gap-5 text-sm text-primary">
        <Link to="/terms" className="underline underline-offset-2">Terms of Service</Link>
        <Link to="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
      </nav>
    </AppShell>
  );
}

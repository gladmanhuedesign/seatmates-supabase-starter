import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, Check, Users, BriefcaseBusiness, ClipboardCheck, ChartNoAxesCombined } from 'lucide-react';
import { MarketingShell, marketingHead, CtaArrow } from '@/components/marketing-shell';
import { Button } from '@/components/ui/button';
import { BusinessWaitlist } from '@/components/business-waitlist';
import { BusinessScreen } from '@/components/business-screen';
import { BusinessEarlyAccess } from '@/components/business-early-access';
import { BUSINESS_TITLE, BUSINESS_DESCRIPTION, BUSINESS_FEATURES, BUSINESS_FAQ, BUSINESS_SHARE_META } from '@/content/business';
export const Route = createFileRoute('/business')({
  staticData: { sitemap: true },
  head: () => {
    const head = marketingHead('/business', BUSINESS_TITLE, BUSINESS_DESCRIPTION, [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: BUSINESS_TITLE, description: BUSINESS_DESCRIPTION, url: 'https://rowbird.app/business', isPartOf: { '@type': 'WebSite', name: 'Rowbird', url: 'https://rowbird.app' } },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: BUSINESS_FAQ.map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) },
    ]);
    return { ...head, meta: [...head.meta.filter(m => !('property' in m && m.property?.startsWith('og:image')) && !('name' in m && ['twitter:image', 'twitter:card', 'twitter:title', 'twitter:description'].includes(m.name ?? ''))), ...BUSINESS_SHARE_META, { name: 'twitter:title', content: BUSINESS_TITLE }, { name: 'twitter:description', content: BUSINESS_DESCRIPTION }] };
  },
  component: BusinessPage,
});
const icons = [Users, BriefcaseBusiness, ClipboardCheck, ChartNoAxesCombined];
function JoinButton() { return <Button asChild size="lg" className="h-auto min-h-12 whitespace-normal"><a href="#waitlist">Join the business waitlist<CtaArrow /></a></Button>; }
function BusinessPage() {
  return <MarketingShell>
    <section className="border-b border-border bg-linear-to-b from-primary/5 to-background">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:py-24">
        <div><p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-pop">Rowbird for Business · Early access</p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">Company season tickets, <span className="text-primary">used by the right people.</span></h1>
          <p className="mt-6 text-lg leading-8 text-muted-foreground">Rowbird helps companies give employees a fair shot at season tickets, hold the best games for clients, and see which seats actually get used. No more spreadsheet. No more empty seats.</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">The company features below are coming to Rowbird. Join the waitlist for early access.</p>
          <div className="mt-8 flex flex-wrap items-center gap-5"><JoinButton /><a href="#features" className="team-link inline-flex items-center gap-2 text-sm font-semibold">See how it works<ArrowRight className="size-4" /></a></div>
        </div>
        <div aria-label="Works today preview"><p className="mb-4 font-mono text-xs uppercase tracking-widest text-brand-pop">Works today · the shared-ticket product</p><BusinessScreen name="desktop-live-draft" caption="Today's Rowbird: a live draft for a shared-ticket group" eager /></div>
      </div>
    </section>
    <div className="mx-auto max-w-6xl px-5">
      <section className="py-16 sm:py-20"><h2 className="font-display text-3xl font-bold">Sound familiar?</h2><div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{["The same few people get every good game.", "The tickets live in one person's inbox, and they're the middleman for every request.", 'Seats go empty because nobody knew they were free.', 'Finance asks what the tickets were worth, and nobody can say.'].map((s,i) => <article key={s} className="rounded-2xl border bg-card p-6"><p className="font-mono text-xs text-primary">0{i+1}</p><p className="mt-5 font-display text-lg font-semibold leading-7">{s}</p></article>)}</div></section>
      <section id="features" className="scroll-mt-28 border-t py-16 sm:py-20"><p className="font-mono text-xs uppercase tracking-widest text-brand-pop">A better way to share the perk</p><h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Coming to Rowbird for Business</h2><p className="mt-4 max-w-2xl leading-7 text-muted-foreground">These four company features are not built yet. We're shaping them with early-access companies.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-2">{BUSINESS_FEATURES.map((f,i) => { const Icon = icons[i] ?? Users; return <article key={f.title} className="rounded-2xl border bg-card p-6 sm:p-8"><div className="flex items-center justify-between gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-brand-pop-tint"><Icon className="size-6 text-brand-pop" aria-hidden /></span><span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-primary">Early access</span></div><h3 className="mt-5 font-display text-2xl font-bold">{f.title}</h3><p className="mt-3 min-h-20 leading-7 text-muted-foreground">{f.text}</p><div className="mt-6 rounded-xl border border-dashed border-border bg-background/70 p-5"><p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Illustration · planned feature</p><p className="mt-3 text-sm font-semibold">{f.label}</p><ul className="mt-4 space-y-3">{f.rows.map(r => <li key={r} className="flex items-center gap-3 text-sm text-muted-foreground"><span className="flex size-6 items-center justify-center rounded-md bg-primary/10"><Check className="size-3 text-primary" /></span>{r}</li>)}</ul></div></article>; })}</div>
      </section>
      <section className="border-t py-16 sm:py-20" aria-labelledby="works-title"><p className="font-mono text-xs uppercase tracking-widest text-brand-pop">Works today</p><h2 id="works-title" className="mt-3 max-w-2xl font-display text-3xl font-bold sm:text-4xl">Built on the Rowbird you can use today</h2><p className="mt-4 max-w-3xl leading-8 text-muted-foreground">Rowbird already runs shared season tickets for groups: the whole season on one calendar, a live draft, offering or trading games someone can't use, and a clear record of who has each game.</p><div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold [&>a]:team-link"><Link to="/guides">Explore the guides<ArrowRight className="ml-2 inline size-4" /></Link><Link to="/guides/$slug" params={{ slug: 'how-to-run-a-season-ticket-draft' }}>How to run a season-ticket draft<ArrowRight className="ml-2 inline size-4" /></Link><Link to="/guides/$slug" params={{ slug: 'how-to-manage-company-season-tickets' }}>How to manage company season tickets<ArrowRight className="ml-2 inline size-4" /></Link><Link to="/guides/$slug" params={{ slug: 'company-season-ticket-policy-template' }}>Free company ticket policy template<ArrowRight className="ml-2 inline size-4" /></Link></div><div className="mt-10 grid items-center gap-8 lg:grid-cols-[1fr_2fr_1fr]"><BusinessScreen name="mobile-games-calendar" caption="Every home game, one calendar" /><BusinessScreen name="desktop-live-draft" caption="A live draft with your group" /><BusinessScreen name="game-sheet" caption="Who has the game, and what happens next" /></div></section>
      <section className="border-t py-16 sm:py-20"><h2 className="font-display text-3xl font-bold">Who it's for</h2><div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[['People and HR teams','A perk that feels fair to everyone.'],['Sales and account teams','The right seats for the right clients.'],['Office managers and executive assistants','Stop being the ticket middleman.'],['Owners of small businesses','Get full value from the seats you pay for.']].map(([title,text]) => <article key={title} className="rounded-2xl bg-secondary/40 p-6"><h3 className="font-display text-lg font-bold">{title}</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">{text}</p></article>)}</div></section>
      <BusinessEarlyAccess />
      <div className="mx-auto max-w-3xl pb-16"><BusinessWaitlist /></div>
      <section className="mx-auto max-w-3xl border-t py-16 sm:py-20"><p className="font-mono text-xs uppercase tracking-widest text-brand-pop">A few things to know</p><h2 className="mt-3 font-display text-3xl font-bold">Business FAQ</h2><div className="mt-7 divide-y">{BUSINESS_FAQ.map(f => <details key={f.question} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{f.question}<span aria-hidden className="font-mono text-primary group-open:rotate-45">+</span></summary><p className="mt-4 leading-7 text-muted-foreground">{f.answer}</p></details>)}</div></section>
    </div>
    <section className="border-t border-primary/20 bg-primary/10"><div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 sm:flex-row sm:items-center"><h2 className="font-display text-4xl font-extrabold">Make every seat count.</h2><JoinButton /></div></section>
  </MarketingShell>;
}

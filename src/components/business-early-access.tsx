import { ArrowRight } from 'lucide-react';
import { Button } from './ui/button';
import { BUSINESS_EARLY_ACCESS } from '@/content/business';

// Copy-only section: it links to the waitlist form below it and stores nothing itself.
export function BusinessEarlyAccess() {
  const { eyebrow, heading, body, cards, roadmap } = BUSINESS_EARLY_ACCESS;
  return (
    <section className="border-t py-16 sm:py-20" aria-labelledby="business-early-access-title">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">{eyebrow}</p>
      <h2 id="business-early-access-title" className="mt-3 max-w-2xl font-display text-3xl font-bold sm:text-4xl">{heading}</h2>
      <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">{body}</p>
      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        {cards.map((card, i) => (
          <article key={card.title} className="rounded-2xl border bg-card p-6">
            <p className="font-mono text-xs text-primary">0{i + 1}</p>
            <h3 className="mt-5 font-display text-lg font-semibold leading-7">{card.title}</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{card.text}</p>
          </article>
        ))}
      </div>
      <p id="business-roadmap-label" className="mt-8 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">On the roadmap</p>
      <ul aria-labelledby="business-roadmap-label" className="mt-3 flex flex-wrap gap-2">
        {roadmap.map(tag => (
          <li key={tag} className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-primary">{tag}</li>
        ))}
      </ul>
      <div className="mt-8">
        <Button asChild size="lg" className="h-auto min-h-12 whitespace-normal">
          <a href="#waitlist">Join and help shape it<ArrowRight /></a>
        </Button>
      </div>
    </section>
  );
}

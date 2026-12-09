import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen } from "lucide-react";
import { MarketingShell, marketingHead } from "@/components/marketing-shell";
import { guides } from "@/content/guides";

export const Route = createFileRoute("/guides")({
  staticData: { sitemap: true },
  head: () => marketingHead(
    "/guides",
    "Guides for sharing season tickets · Rowbird",
    "Practical guides for season-ticket organizers: run a fair draft, split costs, handle unused games and download a free draft template.",
  ),
  component: GuidesPage,
});

function GuidesPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-5xl px-5 py-14 md:py-20">
        <p className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-primary"><BookOpen className="size-4" /> Rowbird guides</p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold leading-tight md:text-6xl">Guides for sharing season tickets</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">Practical help for the person organizing the seats, the draft, the costs and the games nobody can use.</p>
        <GuideGrid items={guides.filter((guide) => guide.audience !== "business")} />
        <h2 className="mt-14 font-display text-3xl font-bold">For companies</h2>
        <p className="mt-3 max-w-2xl leading-7 text-muted-foreground">Managing season tickets for employees and clients. <Link to="/business" className="font-semibold text-primary hover:underline">Rowbird for Business</Link></p>
        <GuideGrid items={guides.filter((guide) => guide.audience === "business")} />
      </section>
    </MarketingShell>
  );
}

function GuideGrid({ items }: { items: typeof guides }) {
  return (
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {items.map((guide) => (
            <article key={guide.slug} className="flex flex-col rounded-2xl border bg-card p-6 shadow-card">
              <h2 className="font-display text-2xl font-bold leading-tight">{guide.h1}</h2>
              <p className="mt-3 flex-1 leading-7 text-muted-foreground">{guide.summary}</p>
              <Link to="/guides/$slug" params={{ slug: guide.slug }} className="mt-6 inline-flex items-center gap-2 font-semibold text-primary hover:underline">
                Read the guide <ArrowRight className="size-4" />
              </Link>
            </article>
          ))}
        </div>
  );
}

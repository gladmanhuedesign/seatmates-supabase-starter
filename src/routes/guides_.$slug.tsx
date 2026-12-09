import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { MarketingShell, SITE_URL, marketingHead } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { GuideContents, GuideMarkdown } from "@/components/guide-markdown";
import { firstGuideScreenshot } from "@/content/guides/screens";
import { GUIDE_AUTHOR, guideHeadings, getGuide, guideContent, guideUpdatedLabel, guides, stripCheckMarkers, type Guide } from "@/content/guides";

function guideHead(guide: Guide) {
  const path = `/guides/${guide.slug}`;
  const newGuide = ["how-to-split-red-wings-season-tickets", "season-ticket-sharing-agreement", "are-season-tickets-worth-it", "how-to-split-playoff-tickets"].includes(guide.slug);
  const image = guide.audience === "business" ? `${SITE_URL}/og/rowbird-business.png` : newGuide ? firstGuideScreenshot(guide.body) ?? `${SITE_URL}/og/rowbird-og.png` : `${SITE_URL}/og/guides/${guide.slug}.png`;
  const head = marketingHead(path, guide.title, guide.description);
  head.meta = head.meta.map((tag) => {
    if ("property" in tag && tag.property === "og:type") return { ...tag, content: "article" };
    if ("property" in tag && tag.property === "og:image") return { ...tag, content: image };
    if ("property" in tag && tag.property === "og:image:alt") return { ...tag, content: guide.h1 };
    if ("name" in tag && tag.name === "twitter:image") return { ...tag, content: image };
    return tag;
  });
  head.meta.push(
    { name: "twitter:title", content: guide.title },
    { name: "twitter:description", content: guide.description },
  );
  head.scripts.push(
    { type: "application/ld+json", children: JSON.stringify({
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE_URL}/guides` },
        { "@type": "ListItem", position: 3, name: guide.h1, item: `${SITE_URL}${path}` },
      ],
    }) },
    { type: "application/ld+json", children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.h1,
      description: guide.description,
      dateModified: guide.updated,
      mainEntityOfPage: `${SITE_URL}${path}`,
      image: firstGuideScreenshot(guide.body) ?? image,
      author: { "@type": "Person", name: GUIDE_AUTHOR.name, jobTitle: "Founder, Rowbird", ...(GUIDE_AUTHOR.photo ? { image: new URL(GUIDE_AUTHOR.photo, SITE_URL).href } : {}) },
      publisher: { "@type": "Organization", name: "Rowbird", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/rowbird-512.png` } },
    }) },
    { type: "application/ld+json", children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: guide.faq.map((item) => ({
        "@type": "Question",
        name: stripCheckMarkers(item.q),
        acceptedAnswer: { "@type": "Answer", text: stripCheckMarkers(item.a) },
      })),
    }) },
  );
  return head;
}

export const Route = createFileRoute("/guides_/$slug")({
  staticData: { sitemap: false },
  loader: ({ params }) => {
    if (!getGuide(params.slug)) throw notFound();
    return { slug: params.slug };
  },
  head: ({ params }) => {
    const guide = getGuide(params.slug);
    return guide
      ? guideHead(guide)
      : marketingHead("/guides", "Guide not found · Rowbird", "This Rowbird guide could not be found.");
  },
  component: GuidePage,
});

function GuidePage() {
  const { slug } = Route.useLoaderData();
  const guide = getGuide(slug);
  if (!guide) throw notFound();
  const content = guideContent(guide);
  const headings = guideHeadings(guide);
  const otherGuides = guides.filter((item) => item.slug !== guide.slug);

  return (
    <MarketingShell>
      <div className="mx-auto max-w-[720px] px-5 py-12 md:py-16">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Link to="/guides" className="font-semibold text-primary hover:underline">Guides</Link><span aria-hidden="true">›</span><span aria-current="page">{guide.h1}</span>{guide.audience === "business" && <Link to="/business" className="ml-auto font-semibold text-primary hover:underline">For business</Link>}</nav>
        <header className="mt-8 border-b pb-8">
          <h1 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">{guide.h1}</h1>
          <div className="mt-5 flex items-center gap-3">
            {GUIDE_AUTHOR.photo ? <img src={GUIDE_AUTHOR.photo} alt={GUIDE_AUTHOR.name} width={40} height={40} className="size-10 rounded-full object-cover" /> : <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-sm font-semibold text-primary">DC</span>}
            <div><p className="text-sm text-muted-foreground">By {GUIDE_AUTHOR.name} · {guideUpdatedLabel(guide.updated)}</p>{GUIDE_AUTHOR.bio !== "[bio]" && <p className="mt-1 text-sm text-muted-foreground">{GUIDE_AUTHOR.bio}</p>}</div>
          </div>
          <section aria-labelledby="quick-answer" className="mt-6 border-l-2 border-primary/50 bg-primary/5 px-5 py-4">
            <h2 id="quick-answer" className="font-mono text-xs font-bold uppercase tracking-wider text-primary">Quick answer</h2>
            <p className="mt-2 leading-7">{guide.answer}</p>
          </section>
          <section aria-labelledby="key-takeaways" className="mt-6">
            <h2 id="key-takeaways" className="font-semibold">Key takeaways</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">{guide.takeaways.map((item) => <li key={item} className="leading-7">{item}</li>)}</ul>
          </section>
          <p className="mt-5 text-lg leading-8 text-muted-foreground">{guide.summary}</p>
        </header>

        <GuideContents headings={headings} />
        <article className="legal-document guide-document mt-8">
          <GuideMarkdown>{content.main}</GuideMarkdown>

          <section className="mt-12 rounded-2xl border border-primary/40 bg-primary/10 p-6 sm:p-8">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">Run it with Rowbird</p>
            <h2 id={headings.at(-1)?.id} className="mt-3 font-display text-3xl font-extrabold">{content.pitchHeading}</h2>
            <GuideMarkdown>{content.pitchBody}</GuideMarkdown>
            <Button asChild size="lg" className="mt-2 h-12 px-6">
              <Link to="/waitlist" search={{ source: `guide:${guide.slug}` }}>Join the waitlist <ArrowRight /></Link>
            </Button>
          </section>
        </article>

        <section aria-labelledby="guide-faq" className="mt-14 border-t pt-10">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">Common questions</p>
          <h2 id="guide-faq" className="mt-2 font-display text-3xl font-extrabold">Frequently asked questions</h2>
          <div className="mt-6 divide-y rounded-xl border bg-card px-5">
            {guide.faq.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="list-none font-semibold leading-6 marker:hidden">{stripCheckMarkers(item.q)}<span className="float-right text-primary group-open:rotate-45">+</span></summary>
                <p className="mt-3 leading-7 text-muted-foreground">{stripCheckMarkers(item.a)}</p>
              </details>
            ))}
          </div>
        </section>

        <nav aria-labelledby="more-guides" className="mt-14 border-t pt-10">
          <h2 id="more-guides" className="font-display text-2xl font-extrabold">More guides</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {otherGuides.map((item) => (
              <li key={item.slug}>
                <Link to="/guides/$slug" params={{ slug: item.slug }} className="block h-full rounded-xl border bg-card p-4 transition-colors hover:border-primary/50">
                  <span className="block font-semibold leading-6">{item.h1}</span>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Read the guide <ArrowRight className="size-3.5" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </MarketingShell>
  );
}

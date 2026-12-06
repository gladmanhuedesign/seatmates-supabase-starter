import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { MarketingShell, SITE_URL, marketingHead } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { GuideTemplateRequest } from "@/components/guide-template-request";
import { getGuide, guideContent, guideUpdatedLabel, guides, stripCheckMarkers, type Guide } from "@/content/guides";

function guideHead(guide: Guide) {
  const path = `/guides/${guide.slug}`;
  const image = `${SITE_URL}/og/guides/${guide.slug}.png`;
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
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.h1,
      description: guide.description,
      dateModified: guide.updated,
      mainEntityOfPage: `${SITE_URL}${path}`,
      image,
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
  const guide = getGuide(slug)!;
  const content = guideContent(guide);
  const templateParts = guide.slug === "free-season-ticket-draft-template" ? content.main.split("[template-form]") : null;
  const otherGuides = guides.filter((item) => item.slug !== guide.slug);

  return (
    <MarketingShell>
      <div className="mx-auto max-w-[720px] px-5 py-12 md:py-16">
        <Link to="/guides" className="text-sm font-semibold text-primary hover:underline">← All guides</Link>
        <header className="mt-8 border-b pb-8">
          <h1 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">{guide.h1}</h1>
          <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-primary">{guideUpdatedLabel(guide.updated)}</p>
          <p className="mt-5 text-lg leading-8 text-muted-foreground">{guide.summary}</p>
        </header>

        <article className="legal-document guide-document mt-8">
          {templateParts ? (
            <>
              <ReactMarkdown>{templateParts[0] ?? ""}</ReactMarkdown>
              <GuideTemplateRequest />
              <ReactMarkdown>{templateParts.slice(1).join("[template-form]")}</ReactMarkdown>
            </>
          ) : <ReactMarkdown>{content.main}</ReactMarkdown>}

          <section className="mt-12 rounded-2xl border border-primary/40 bg-primary/10 p-6 sm:p-8">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">Run it with Rowbird</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold">{content.pitchHeading}</h2>
            <ReactMarkdown>{content.pitchBody}</ReactMarkdown>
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

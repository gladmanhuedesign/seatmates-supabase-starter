import { ArrowRight, Smartphone } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Logo } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

const LINKS = [
  { to: "/features", label: "Features" },
  { to: "/faq", label: "FAQ" },
  { to: "/business", label: "For business" },
] as const;

/** Small mono label in the brand yellow. `dot` adds the leading dot used on hero eyebrows. Dark surfaces only. */
export function PopLabel({ children, dot = false, className = "" }: { children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-brand-pop ${className}`}>
      {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand-pop" />}
      {children}
    </p>
  );
}

/** Yellow arrow for the main call to action. The button is white, so the arrow sits on a charcoal chip to stay readable. */
export function CtaArrow() {
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-foreground">
      <ArrowRight className="size-3.5 text-brand-pop" />
    </span>
  );
}

export function MarketingShell({ children, plain = false }: { children: ReactNode; plain?: boolean }) {
  return (
    <div className={`${plain ? "" : "marketing "}flex min-h-screen flex-col bg-background`}>
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4">
          <Link to="/" aria-label="Rowbird home"><Logo /></Link>
          <nav aria-label="Site" className="flex items-center gap-1 text-sm">
            <Link to="/" className="hidden rounded-md px-3 py-2 font-medium text-muted-foreground hover:text-foreground sm:inline-block" activeProps={{ className: "!text-foreground" }} activeOptions={{ exact: true }}>
              Home
            </Link>
            {LINKS.map((l) => (
              <Link key={l.to} to={l.to} className="hidden rounded-md px-3 py-2 font-medium text-muted-foreground hover:text-foreground sm:inline-block" activeProps={{ className: "!text-foreground" }}>
                {l.label}
              </Link>
            ))}
            <Link to="/auth" className="rounded-md px-3 py-2 font-medium text-muted-foreground hover:text-foreground">Sign in</Link>
            <Button asChild size="sm"><Link to="/waitlist">Join the waitlist</Link></Button>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border/60">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm text-muted-foreground sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <Logo />
            <p className="mt-3 max-w-sm">Shared season tickets, without the group-text chaos. Rowbird never asks for your Ticketmaster login and never moves money.</p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/features" className="hover:text-foreground">Features</Link>
            <Link to="/faq" className="hover:text-foreground">FAQ</Link>
            <Link to="/guides" className="hover:text-foreground">Guides</Link>
            <Link to="/business" className="hover:text-foreground">For business</Link>
            <Link to="/waitlist" className="hover:text-foreground">Waitlist</Link>
            <Link to="/auth" className="hover:text-foreground">Sign in</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Non-link "coming soon" badge for the native iPhone app. */
export function IosComingSoon({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 rounded-xl border border-border bg-background/70 px-3.5 py-2 backdrop-blur-sm ${className}`}>
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-brand-pop shadow-[0_0_10px_2px_color-mix(in_oklab,var(--brand-pop)_60%,transparent)]" />
      <Smartphone className="size-5 text-muted-foreground" aria-hidden />
      <span className="leading-tight">
        <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Coming soon</span>
        <span className="block text-sm font-semibold text-foreground">iOS app</span>
      </span>
    </span>
  );
}

export function CtaBand() {
  return (
    <section className="border-t border-border/60 bg-card">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-5 py-14 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl font-extrabold md:text-4xl">Save your group a seat.</h2>
          <p className="mt-2 text-muted-foreground">We're letting groups in a few at a time.</p>
          <IosComingSoon className="mt-4" />
        </div>
        <Button asChild size="lg" className="h-12 px-6 text-base"><Link to="/waitlist">Join the waitlist <CtaArrow /></Link></Button>
      </div>
    </section>
  );
}

export const SITE_URL = "https://rowbird.app";
const OG_IMAGE = `${SITE_URL}/og/rowbird-og.png`;

export function marketingHead(path: string, title: string, description: string, jsonLd: object[] = []) {
  const url = `${SITE_URL}${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { property: "og:site_name", content: "Rowbird" },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Rowbird — split season tickets with friends. MLB, NBA, NHL." },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: jsonLd.map((data) => ({ type: "application/ld+json", children: JSON.stringify(data) })),
  };
}

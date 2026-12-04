import { createFileRoute } from "@tanstack/react-router";
import { LegalDocument } from "@/components/legal-document";
import { marketingHead } from "@/components/marketing-shell";
import markdown from "@/content/legal/terms-of-service.md?raw";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => marketingHead("/terms", "Terms of Service · Rowbird", "Terms for using Rowbird's website, web app and iOS app to manage shared season tickets, groups, offers, trades and messages."),
  component: TermsPage,
});

function TermsPage() {
  return <LegalDocument markdown={markdown} />;
}
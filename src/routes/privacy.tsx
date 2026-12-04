import { createFileRoute } from "@tanstack/react-router";
import { LegalDocument } from "@/components/legal-document";
import { marketingHead } from "@/components/marketing-shell";
import markdown from "@/content/legal/privacy-policy.md?raw";

export const Route = createFileRoute("/privacy")({
  staticData: { sitemap: true },
  head: () => marketingHead("/privacy", "Privacy Policy · Rowbird", "How Rowbird collects, uses and shares information, and your privacy choices on the website, web app and iOS app."),
  component: PrivacyPage,
});

function PrivacyPage() {
  return <LegalDocument markdown={markdown} />;
}
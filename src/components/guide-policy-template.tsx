import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import policyText from "@/content/guides/company-policy.txt?raw";

export function GuidePolicyTemplate() {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(policyText);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }
  return <section aria-labelledby="policy-template-title" className="my-10 rounded-lg border border-primary/30 bg-card p-5 sm:p-7">
    <h2 id="policy-template-title" className="mt-0! mb-0! font-display text-2xl font-extrabold">Free company season ticket policy template</h2>
    <div className="mt-5 flex flex-wrap gap-3">
      <Button asChild><a href="/downloads/rowbird-company-season-ticket-policy.docx" download="rowbird-company-season-ticket-policy.docx" className="text-primary-foreground! no-underline!"><Download />Download for Word</a></Button>
      <Button asChild variant="outline"><a href="/downloads/rowbird-company-season-ticket-policy.pdf" download="rowbird-company-season-ticket-policy.pdf"><Download />Download PDF</a></Button>
      <Button asChild variant="outline"><a href="/downloads/rowbird-company-season-ticket-policy.txt" download="rowbird-company-season-ticket-policy.txt"><Download />Download text</a></Button>
      <Button variant="outline" onClick={copy}>{status === "copied" ? <Check /> : <Copy />}Copy as text</Button>
    </div>
    <p role="status" className="mt-3 text-sm text-muted-foreground">{status === "copied" ? "Policy copied." : status === "failed" ? "Copy isn't available in this browser. Select the policy below to copy it." : ""}</p>
    {status === "failed" && <textarea aria-label="Policy text" readOnly value={policyText} onFocus={(event) => event.currentTarget.select()} className="mt-3 h-48 w-full rounded-md border bg-background p-3 text-sm" />}
    <Link to="/business" hash="waitlist" className="mt-3 inline-block text-sm text-primary hover:underline">Join the business waitlist</Link>
  </section>;
}
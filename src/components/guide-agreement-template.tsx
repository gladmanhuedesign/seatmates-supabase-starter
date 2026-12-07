import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import agreementText from "@/content/guides/sharing-agreement.txt?raw";

export function GuideAgreementTemplate() {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(agreementText);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }
  return <section aria-labelledby="agreement-template-title" className="my-10 rounded-lg border border-primary/30 bg-card p-5 sm:p-7">
    <h2 id="agreement-template-title" className="mt-0! mb-0! font-display text-2xl font-extrabold">Free sharing agreement template</h2>
    <div className="mt-5 flex flex-wrap gap-3">
      <Button asChild><a href="/downloads/rowbird-season-ticket-sharing-agreement.docx" download="rowbird-season-ticket-sharing-agreement.docx" className="text-primary-foreground! no-underline!"><Download />Download for Word</a></Button>
      <Button asChild variant="outline"><a href="/downloads/rowbird-season-ticket-sharing-agreement.pdf" download="rowbird-season-ticket-sharing-agreement.pdf"><Download />Download PDF</a></Button>
      <Button variant="outline" onClick={copy}>{status === "copied" ? <Check /> : <Copy />}Copy as text</Button>
    </div>
    <p role="status" className="mt-3 text-sm text-muted-foreground">{status === "copied" ? "Agreement copied." : status === "failed" ? "Copy isn't available in this browser. Select the agreement below to copy it." : ""}</p>
    {status === "failed" && <textarea aria-label="Agreement text" readOnly value={agreementText} onFocus={(event) => event.currentTarget.select()} className="mt-3 h-48 w-full rounded-md border bg-background p-3 text-sm" />}
    <Link to="/waitlist" search={{ source: "guide:season-ticket-sharing-agreement" }} className="mt-3 inline-block text-sm text-primary hover:underline">Join the waitlist</Link>
  </section>;
}
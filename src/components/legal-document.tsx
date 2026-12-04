import ReactMarkdown from "react-markdown";
import { MarketingShell } from "@/components/marketing-shell";

function headingId(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

export function LegalDocument({ markdown }: { markdown: string }) {
  return (
    <MarketingShell>
      <article className="legal-document mx-auto max-w-3xl px-5 py-12 md:py-16">
        <ReactMarkdown components={{
          h2: ({ children, node, ...props }) => {
            const text = node?.children.map((child) => child.type === "text" ? child.value : "").join("") ?? String(children);
            const id = headingId(text);
            return <h2 {...props} id={id}><a href={`#${id}`}>{children}</a></h2>;
          },
        }}>{markdown}</ReactMarkdown>
      </article>
    </MarketingShell>
  );
}
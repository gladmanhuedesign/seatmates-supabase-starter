import { Children, isValidElement, useEffect, useRef, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { GuideTemplateRequest } from "@/components/guide-template-request";
import { GuideAgreementTemplate } from "@/components/guide-agreement-template";
import { GuidePolicyTemplate } from "@/components/guide-policy-template";
import { GuideCalculator } from "@/components/guide-calculator";
import { guideHeadingId } from "@/content/guides";
import { GUIDE_SCREENS } from "@/content/guides/screens";
function textContent(children: ReactNode): string {
  return Children.toArray(children).map((child) => {
    if (typeof child === "string" || typeof child === "number") return String(child);
    if (isValidElement<{ children?: ReactNode }>(child)) return textContent(child.props.children);
    return "";
  }).join("");
}
export function GuideMarkdown({ children }: { children: string }) {
  return children.split(/(\[screen:[^\]]+\]|\[template-form\]|\[agreement-template\]|\[policy-template\]|\[calculator\])/g).map((part, index) => {
    if (part === "[template-form]") return <GuideTemplateRequest key={index} />;
    if (part === "[agreement-template]") return <GuideAgreementTemplate key={index} />;
    if (part === "[policy-template]") return <GuidePolicyTemplate key={index} />;
    if (part === "[calculator]") return <GuideCalculator key={index} />;
    const marker = part.match(/^\[screen:([^|]+)\|(mobile|desktop)\|([^\]]+)\]$/);
    if (marker) {
      const name = marker[1];
      const screen = name ? GUIDE_SCREENS[name] : undefined;
      if (!screen?.image) return null;
      const mobile = marker[2] === "mobile";
      const caption = marker[3] ?? "";
      return <figure key={index} className={mobile ? "mx-auto my-8 w-full max-w-[320px]" : "my-8 w-full"}>
        <div className={mobile ? "overflow-hidden rounded-[24px] border border-border bg-background p-1" : "overflow-hidden rounded-lg border bg-card"}>
          {!mobile && <div aria-hidden="true" className="flex gap-1.5 border-b px-3 py-2.5">{[0, 1, 2].map((dot) => <span key={dot} className="size-2 rounded-full bg-muted-foreground/50" />)}</div>}
          <img src={screen.image} alt={`Rowbird app screenshot: ${caption}`} width={screen.width} height={screen.height} loading="lazy" decoding="async" className={mobile ? "block h-auto w-full rounded-[20px]" : "block h-auto w-full"} />
        </div>
        <figcaption className="mt-3 text-center text-sm leading-6 text-muted-foreground">{caption}</figcaption>
      </figure>;
    }
    return <ReactMarkdown key={index} remarkPlugins={[remarkGfm]} components={{
      h2: ({ children: heading }) => <h2 id={guideHeadingId(textContent(heading))}>{heading}</h2>,
      table: ({ children: rows }) => <div className="my-6 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Guide comparison table"><table className="w-full min-w-[560px] border-collapse text-left text-sm">{rows}</table></div>,
      th: ({ children: value }) => <th className="border bg-secondary px-4 py-3 font-semibold">{value}</th>,
      td: ({ children: value }) => <td className="border px-4 py-3 align-top">{value}</td>,
    }}>{part}</ReactMarkdown>;
  });
}

export function GuideContents({ headings }: { headings: { text: string; id: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => { if (ref.current) ref.current.open = media.matches; };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  if (headings.length < 4) return null;
  return <details ref={ref} className="guide-toc mt-8 border-y py-4">
    <summary className="font-semibold">On this page</summary>
    <nav aria-label="On this page"><ul className="mt-4 space-y-2">{headings.map((heading) => <li key={heading.id}><a href={`#${heading.id}`} className="text-sm text-primary hover:underline">{heading.text}</a></li>)}</ul></nav>
  </details>;
}

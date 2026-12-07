import { createFileRoute } from "@tanstack/react-router";
import { guidePlainText, guides } from "@/content/guides";
export const Route = createFileRoute("/llms-full.txt")({
  staticData: { sitemap: false },
  server: { handlers: {
    GET: () => new Response(`Rowbird — Guides for sharing season tickets\n\n${guides.map(guidePlainText).join("\n\n---\n\n")}`,
      { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } }),
  } },
});

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/stadium-image")({
  staticData: { sitemap: false },
  server: { handlers: { GET: async ({ request }) => {
    const { serveStadiumImage } = await import("@/lib/stadium-image.server");
    return serveStadiumImage(new URL(request.url).searchParams.get("source") ?? "");
  } } },
});
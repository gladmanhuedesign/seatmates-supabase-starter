export const IMAGE_CACHE_SECONDS = 30 * 24 * 60 * 60;

/** Fixed Wikimedia host/path only: never proxy arbitrary URLs or redirects. */
export function allowedStadiumImage(source: string): URL | null {
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || !["upload.wikimedia.org", "thumb.wikimedia.org"].includes(url.hostname) || url.port || url.username || url.password ||
      !url.pathname.startsWith("/wikipedia/") || !/\.(?:jpe?g|png|webp)$/i.test(url.pathname) || url.hash) return null;
    // Wikimedia now returns thumbnail URLs with attribution tracking parameters.
    if ([...url.searchParams.keys()].some((key) => !key.startsWith("utm_"))) return null;
    url.search = "";
    return url;
  } catch { return null; }
}

export async function serveStadiumImage(source: string, fetchImage: typeof fetch = fetch): Promise<Response> {
  const url = allowedStadiumImage(source);
  if (!url) return new Response("Invalid image source", { status: 400, headers: { "Cache-Control": "no-store" } });
  try {
    const options: RequestInit & { cf: { cacheEverything: boolean; cacheTtl: number } } = {
      redirect: "manual", headers: { "User-Agent": "Rowbird/1.0 (https://rowbird.app)" },
      cf: { cacheEverything: true, cacheTtl: IMAGE_CACHE_SECONDS },
    };
    const upstream = await fetchImage(url.href, options);
    const type = upstream.headers.get("Content-Type") ?? "";
    if (!upstream.ok || !/^image\/(jpeg|png|webp)(;|$)/i.test(type)) {
      return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
    }
    return new Response(upstream.body, { headers: {
      "Content-Type": type, "Cache-Control": `public, max-age=${IMAGE_CACHE_SECONDS}`,
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
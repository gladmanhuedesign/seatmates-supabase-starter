import { afterEach, describe, expect, it, vi } from "vitest";
import { encode } from "fast-png";
import { findStadiumInteriorPhoto } from "@/lib/stadium-photo.server";

afterEach(() => vi.unstubAllGlobals());
describe("interior lookup pipeline", () => {
  it.each([false, true])("merges searches, screens photos and preserves legacy fallback (all rejected: %s)", async (allRejected) => {
    const image = (white: boolean) => {
      const data = new Uint8Array(40 * 40 * 4);
      for (let i = 0; i < data.length; i += 4) data.set([white ? 245 : 100, white ? 245 : 100, white ? 245 : 100, 255], i);
      return new Uint8Array(encode({ width: 40, height: 40, channels: 4, data })).buffer;
    };
    const urls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input)); urls.push(url.href);
      if (url.hostname === "en.wikipedia.org") return Response.json({ query: { pages: [{ revisions: [{ slots: { main: { content: "| arena = [[Test Arena]]" } } }] }] } });
      if (url.hostname === "upload.wikimedia.org") return new Response(image(allRejected || url.pathname.includes("bowl")));
      const page = (name: string, index: number) => ({ title: `File:${name}.png`, index, imageinfo: [{ width: 2000, height: 1200, thumburl: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${name}.png`, descriptionurl: "https://commons.wikimedia.org/wiki/Test", extmetadata: {} }] });
      if (url.searchParams.has("titles")) return Response.json({ query: { pages: [{ imageinfo: [{ thumburl: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${url.searchParams.get("titles")}.png`, extmetadata: {} }] }] } });
      return Response.json({ query: { pages: [page("Arena interior", 1), page("Arena seating bowl", 2)] } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const photo = await findStadiumInteriorPhoto(`Lookup Test ${allRejected}`);
    // The preferred bowl has white bands; the generic interior passes unless all are rejected.
    expect(photo?.url).toContain("Arena interior");
    expect(urls.filter((u) => u.includes("gsrsearch="))).toHaveLength(3);
    expect(urls.filter((u) => u.includes("upload.wikimedia.org"))).toHaveLength(2);
    expect(urls.some((u) => u.includes("iiurlwidth=1920") && !u.includes("generator="))).toBe(true);
  });
});
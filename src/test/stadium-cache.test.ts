import { beforeEach, describe, expect, it, vi } from "vitest";
import { cachedPhotoData, PHOTO_CACHE_MS, stadiumImageUrl } from "@/lib/stadium-photo-cache";
import { allowedStadiumImage, IMAGE_CACHE_SECONDS, serveStadiumImage } from "@/lib/stadium-image.server";

const source = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Stadium.jpg/1920px-Stadium.jpg";
const photo = { url: source, venue: "Stadium", credit: "Photographer", license: "CC BY", source: "https://commons.wikimedia.org" };

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe("stadium photo cache", () => {
  it("reuses persisted metadata for tile/header lookups without a second load", async () => {
    const load = vi.fn().mockResolvedValue({ photo });
    await cachedPhotoData("Detroit Red Wings", load);
    expect(await cachedPhotoData("Detroit Red Wings", load)).toEqual({ photo });
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("refreshes metadata after a day", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    const load = vi.fn().mockResolvedValue({ photo });
    await cachedPhotoData("team", load);
    now.mockReturnValue(1000 + PHOTO_CACHE_MS);
    await cachedPhotoData("team", load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it("does not persist failed or missing photos", async () => {
    const load = vi.fn().mockResolvedValue({ photo: null });
    await cachedPhotoData("team", load);
    await cachedPhotoData("team", load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it("loads normally if storage is unavailable or corrupt", async () => {
    localStorage.setItem("rowbird:stadium:v2:team", "not json");
    expect(await cachedPhotoData("team", async () => ({ photo }))).toEqual({ photo });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Disabled"); });
    expect(await cachedPhotoData("team", async () => ({ photo }))).toEqual({ photo });
  });
});

describe("stadium image delivery", () => {
  it("accepts current Wikimedia thumbnails and strips tracking parameters", () => {
    expect(allowedStadiumImage("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Stadium.jpg/1920px-Stadium.jpg?utm_source=en.wikipedia.org")?.href)
      .toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Stadium.jpg/1920px-Stadium.jpg");
  });
  it("uses the same stable image URL everywhere", () => {
    expect(new URL(stadiumImageUrl(source), "https://rowbird.app").searchParams.get("source")).toBe(source);
  });
  it.each(["http://upload.wikimedia.org/wikipedia/image.jpg", "https://evil.com/image.jpg", "https://upload.wikimedia.org.evil.com/wikipedia/image.jpg", "https://user:pass@upload.wikimedia.org/wikipedia/image.jpg", "https://upload.wikimedia.org/wikipedia/image.svg", "https://127.0.0.1/image.jpg"])("rejects unsafe source %s", (url) => {
    expect(allowedStadiumImage(url)).toBeNull();
  });
  it("caches only valid image responses for browser reuse", async () => {
    const fetchImage = vi.fn<typeof fetch>().mockResolvedValue(new Response("image", { headers: { "Content-Type": "image/jpeg" } }));
    const response = await serveStadiumImage(source, fetchImage);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(`public, max-age=${IMAGE_CACHE_SECONDS}`);
    expect(fetchImage).toHaveBeenCalledWith(source, expect.objectContaining({ redirect: "manual", cf: { cacheEverything: true, cacheTtl: IMAGE_CACHE_SECONDS } }));
  });
  it("does not fetch invalid URLs or cache failures", async () => {
    const fetchImage = vi.fn<typeof fetch>().mockResolvedValue(new Response("error", { status: 429 }));
    expect((await serveStadiumImage("https://evil.com/image.jpg", fetchImage)).status).toBe(400);
    expect(fetchImage).not.toHaveBeenCalled();
    const response = await serveStadiumImage(source, fetchImage);
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
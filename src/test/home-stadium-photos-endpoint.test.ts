import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findStadiumPhoto: vi.fn() }));
vi.mock("@/lib/stadium-photo.server", () => ({ findStadiumPhoto: mocks.findStadiumPhoto }));

import { Route } from "@/routes/api/public/home-stadium-photos";

type GetHandler = (args: { request: Request }) => Promise<Response>;
const handlers = Route.options.server?.handlers as unknown as { GET: GetHandler };
const get = handlers.GET;

function photo(team: string) {
  return {
    venue: `${team} venue`,
    credit: "Photographer",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Arena.jpg",
    url: `/api/public/stadium-file?path=${encodeURIComponent(`${team}/exterior/arena.jpg`)}`,
  };
}

async function requestPhotos() {
  return get({ request: new Request("https://rowbird.app/api/public/home-stadium-photos") });
}

describe("GET /api/public/home-stadium-photos", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the documented public shape with absolute photo URLs and cache headers", async () => {
    mocks.findStadiumPhoto.mockImplementation(async (team: string) => photo(team));

    const response = await requestPhotos();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600, stale-while-revalidate=86400");
    const body = await response.json() as { photos: Record<string, string>[] };
    expect(body.photos).toHaveLength(12);
    for (const item of body.photos) {
      expect(Object.keys(item).sort()).toEqual(["credit", "license", "licenseUrl", "source", "url", "venue"]);
      expect(item["url"]).toMatch(/^https:\/\/rowbird\.app\/api\/public\/stadium-file\?path=/);
      const imageUrl = new URL(`${item["url"]}&width=960`);
      expect(imageUrl.searchParams.get("width")).toBe("960");
    }
    expect(body.photos[0]).toEqual({
      ...photo("Chicago Cubs"),
      url: "https://rowbird.app/api/public/stadium-file?path=Chicago%20Cubs%2Fexterior%2Farena.jpg",
    });
  });

  it("omits a failed lookup and still returns 200", async () => {
    mocks.findStadiumPhoto.mockImplementation(async (team: string) => {
      if (team === "Boston Red Sox") throw new Error("Lookup failed");
      return team === "Chicago Cubs" ? photo(team) : null;
    });

    const response = await requestPhotos();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      photos: [{
        ...photo("Chicago Cubs"),
        url: "https://rowbird.app/api/public/stadium-file?path=Chicago%20Cubs%2Fexterior%2Farena.jpg",
      }],
    });
    expect(mocks.findStadiumPhoto).toHaveBeenCalledTimes(12);
  });

  it("returns an empty list with 200 when no photos are available", async () => {
    mocks.findStadiumPhoto.mockRejectedValue(new Error("Lookup failed"));

    const response = await requestPhotos();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ photos: [] });
  });
});

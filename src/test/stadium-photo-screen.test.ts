import { describe, expect, it, vi, afterEach } from "vitest";
import { encode } from "fast-png";
import { encode as encodeJpeg } from "jpeg-js";
import { hasEmptyPhotoBands, screenInteriorPhoto } from "@/lib/stadium-photo-screen.server";

function pixels(top = 100, bottom = 100) {
  const width = 40, height = 40, channels = 4;
  const data = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * channels;
    const value = y < 8 ? top : y >= 30 ? bottom : 100;
    data.set([value, value, value, 255], i);
  }
  return { width, height, channels, data };
}
afterEach(() => vi.unstubAllGlobals());
describe("interior image band screening", () => {
  it("rejects a flat white upper fifth", () => expect(hasEmptyPhotoBands(pixels(245))).toBe(true));
  it("rejects a near-black bottom quarter", () => expect(hasEmptyPhotoBands(pixels(100, 10))).toBe(true));
  it("accepts ordinary arena content", () => expect(hasEmptyPhotoBands(pixels())).toBe(false));
  it("does not reject bright ice at the bottom", () => expect(hasEmptyPhotoBands(pixels(100, 245))).toBe(false));
  it("reads and rejects actual PNG image content", async () => {
    const bytes = encode(pixels(245));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array(bytes).buffer)));
    expect(await screenInteriorPhoto("https://upload.wikimedia.org/wikipedia/commons/a/ab/Arena.png")).toBe(false);
  });
  it("treats a failed image download as inconclusive", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await screenInteriorPhoto("https://upload.wikimedia.org/wikipedia/commons/a/ab/Arena.jpg")).toBeNull();
  });
  it("reads and rejects a JPEG with a black lower quarter", async () => {
    const bytes = encodeJpeg(pixels(100, 10), 90).data;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array(bytes).buffer)));
    expect(await screenInteriorPhoto("https://upload.wikimedia.org/wikipedia/commons/a/ab/Arena.jpg")).toBe(false);
  });
});
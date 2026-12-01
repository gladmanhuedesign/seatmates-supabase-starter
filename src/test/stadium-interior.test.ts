import { describe, expect, it } from "vitest";
import { pickInteriorImage } from "@/lib/stadium-photo.server";

const page = (title: string, width = 2000, height = 1200, index = 1) => ({ title, index, imageinfo: [{ thumburl: `https://upload.wikimedia.org/${title}`, width, height }] });

describe("pickInteriorImage", () => {
  it("picks a landscape inside-the-venue photo", () => {
    expect(pickInteriorImage([page("File:Arena exterior.jpg", 2000, 1200, 1), page("File:Arena interior 2019.jpg", 2000, 1200, 2)])?.title).toBe("File:Arena interior 2019.jpg");
  });
  it("returns null so the outside photo is used when nothing fits", () => {
    expect(pickInteriorImage([page("File:Arena entrance.jpg"), page("File:Arena interior.jpg", 800, 1200)])).toBeNull();
  });
});

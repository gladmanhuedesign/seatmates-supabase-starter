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
  it("prefers a seating bowl over a generic interior even with a later search rank", () => {
    expect(pickInteriorImage([page("File:Arena interior.jpg"), page("File:Arena seating bowl during game.jpg", 2000, 1200, 8)])?.title).toBe("File:Arena seating bowl during game.jpg");
  });
  it.each(["ceiling", "rafters", "concourse", "hall", "lobby", "scoreboard close-up"])("rejects %s shots", (word) => {
    expect(pickInteriorImage([page(`File:Arena interior ${word}.jpg`)])).toBeNull();
  });
  it("retains the old interior choice when explicitly used as the fallback", () => {
    expect(pickInteriorImage([page("File:Arena interior ceiling.jpg")], true)?.title).toBe("File:Arena interior ceiling.jpg");
  });
  it("still rejects narrow and undersized preferred photos", () => {
    expect(pickInteriorImage([page("File:Arena seating bowl.jpg", 1199, 600), page("File:Arena crowd panorama.jpg", 1500, 1400)])).toBeNull();
  });
});

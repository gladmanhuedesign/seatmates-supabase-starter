import { describe, expect, it } from "vitest";
import { preferenceStatusText } from "@/lib/preference-status";

describe("game card preference status", () => {
  it("names the answer the member gave", () => {
    expect(preferenceStatusText("cant")).toBe("Can't go");
    expect(preferenceStatusText("want")).toBe("Really want");
  });
  it("shows nothing for a neutral answer", () => {
    expect(preferenceStatusText(undefined)).toBeNull();
    expect(preferenceStatusText(null)).toBeNull();
  });
});

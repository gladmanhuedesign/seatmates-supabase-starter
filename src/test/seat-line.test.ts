import { describe, expect, it } from "vitest";
import { seatLine } from "@/lib/seat-line";

describe("seatLine", () => {
  const pkg = { section: "112", row: "8", extras: "Parking pass" };
  it("lists section, row, the chosen seats and extras", () => {
    expect(seatLine(pkg, ["3", "4"])).toBe("Sec 112 · Row 8 · Seats 3, 4 · Parking pass");
  });
  it("shows only the seats offered", () => {
    expect(seatLine(pkg, ["4"])).toBe("Sec 112 · Row 8 · Seat 4 · Parking pass");
  });
  it("uses a short range for texts", () => {
    expect(seatLine(pkg, ["4", "3"], { short: true })).toBe("Sec 112, Row 8, Seats 3–4");
  });
  it("leaves out a missing section", () => {
    expect(seatLine({ section: "", row: "", extras: "" }, ["1"])).toBe("Seat 1");
  });
});

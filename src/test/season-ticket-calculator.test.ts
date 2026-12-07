import { describe, expect, it } from "vitest";
import { CALCULATOR_EXAMPLE, calculateSeasonTickets } from "@/lib/season-ticket-calculator";

describe("season-ticket calculator", () => {
  it("divides the $8,400 package by 2 seats and 81 home games", () => {
    expect(calculateSeasonTickets(CALCULATOR_EXAMPLE).results?.costPerSeatPerGame).toBeCloseTo(51.85185185);
  });
  it("divides the whole package by the 70 games the group uses", () => {
    expect(calculateSeasonTickets(CALCULATOR_EXAMPLE).results?.costPerUsedGame).toBe(120);
  });
  it("splits the $8,400 package among 4 people", () => {
    expect(calculateSeasonTickets(CALCULATOR_EXAMPLE).results?.sharePerPerson).toBe(2100);
  });
  it("splits the 81 home games among 4 people", () => {
    expect(calculateSeasonTickets(CALCULATOR_EXAMPLE).results?.gamesPerPerson).toBe(20.25);
  });
  it("compares used games on a per-seat basis against $45 single tickets", () => {
    expect(calculateSeasonTickets(CALCULATOR_EXAMPLE).results?.comparison).toEqual({ outcome: "more expensive", differencePerSeatPerGame: 15 });
  });
  it("reports cheaper season tickets when single tickets cost $75", () => {
    expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, singleGamePrice: 75 }).results?.comparison).toEqual({ outcome: "cheaper", differencePerSeatPerGame: 15 });
  });
  it("reports equal cost at $60 single tickets", () => {
    expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, singleGamePrice: 60 }).results?.comparison).toEqual({ outcome: "the same price", differencePerSeatPerGame: 0 });
  });
  it("omits comparison when the optional single-game price is absent", () => {
    const { singleGamePrice: _price, ...input } = CALCULATOR_EXAMPLE;
    expect(calculateSeasonTickets(input).results?.comparison).toBeNull();
  });
  for (const key of ["seats", "games", "gamesUsed", "people"] as const) {
    it(`rejects zero ${key} rather than dividing by zero`, () => {
      expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, [key]: 0 }).results).toBeNull();
    });
    it(`rejects fractional ${key}`, () => {
      expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, [key]: 1.5 }).results).toBeNull();
    });
  }
  for (const key of ["price", "seats", "games", "gamesUsed", "people", "singleGamePrice"] as const) {
    it(`rejects negative ${key}`, () => {
      expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, [key]: -1 }).results).toBeNull();
    });
    it(`rejects nonfinite ${key}`, () => {
      expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, [key]: NaN }).results).toBeNull();
    });
  }
  it("accepts a zero price without negative costs", () => {
    expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, price: 0 }).results?.costPerUsedGame).toBe(0);
  });
  it("rejects more used games than the package contains", () => {
    expect(calculateSeasonTickets({ ...CALCULATOR_EXAMPLE, gamesUsed: 82 }).results).toBeNull();
  });
});
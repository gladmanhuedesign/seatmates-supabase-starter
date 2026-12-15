import { describe, expect, it } from "vitest";
import { firstName, gameRowStatus, gameRowTitle } from "@/lib/game-row";

describe("game row status: one label, coloured by meaning", () => {
  it("shows nothing when nothing is happening", () => {
    expect(gameRowStatus({ state: null })).toBeNull();
  });
  it("is amber only for the viewer's open offer or a swap awaiting them", () => {
    expect(gameRowStatus({ state: { kind: "offer", mine: true }, wantCount: 2 })).toEqual({ label: "Offered · 2 want it", tone: "attention" });
    expect(gameRowStatus({ state: { kind: "offer", mine: true }, wantCount: 1 })).toEqual({ label: "Offered · 1 wants it", tone: "attention" });
    expect(gameRowStatus({ state: { kind: "offer", mine: true }, wantCount: 0 })).toEqual({ label: "Offered", tone: "attention" });
    expect(gameRowStatus({ state: { kind: "swap", mine: true }, swapFromMe: false })).toEqual({ label: "Swap · your move", tone: "attention" });
  });
  it("is neutral for informational states", () => {
    expect(gameRowStatus({ state: { kind: "swap", mine: false }, swapFromMe: true })).toEqual({ label: "Swap sent", tone: "info" });
    expect(gameRowStatus({ state: { kind: "swap", mine: false }, swapFromMe: null })).toEqual({ label: "Swap pending", tone: "info" });
    expect(gameRowStatus({ state: { kind: "offer", mine: false }, wantCount: 3 })).toEqual({ label: "Up for grabs", tone: "info" });
    expect(gameRowStatus({ state: { kind: "post", mine: true } })).toEqual({ label: "Open to trades", tone: "info" });
    expect(gameRowStatus({ state: null, reserved: true })).toEqual({ label: "Trade reserved", tone: "info" });
    expect(gameRowStatus({ state: null, offered: true })).toEqual({ label: "Offered", tone: "info" });
  });
  it("is green only for done states", () => {
    expect(gameRowStatus({ state: { kind: "offer", mine: true, friendName: "Sam" } })).toEqual({ label: "Given to Sam", tone: "done" });
  });
});

describe("game row title", () => {
  it("drops the group's own team but keeps the full matchup for the label", () => {
    expect(gameRowTitle("Detroit Red Wings", "Toronto Maple Leafs")).toEqual({ short: "vs Toronto Maple Leafs", full: "Detroit Red Wings vs Toronto Maple Leafs" });
  });
  it("uses first names on filter chips", () => {
    expect(firstName("Sarah Nguyen")).toBe("Sarah");
    expect(firstName("")).toBe("Member");
  });
});

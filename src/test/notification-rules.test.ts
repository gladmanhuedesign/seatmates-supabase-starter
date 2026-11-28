import { describe, expect, it } from "vitest";
import { emailAllowedForKind, type NotificationPrefs } from "@/lib/rules";

const allOn: NotificationPrefs = { notify_offers: true, notify_trades: true, notify_group: true };

describe("email notification choices", () => {
  it("sends everything when a member has saved no choices yet", () => {
    expect(emailAllowedForKind("offer", null)).toBe(true);
    expect(emailAllowedForKind("group", undefined)).toBe(true);
  });

  it("turns off offer and handoff emails together", () => {
    const prefs = { ...allOn, notify_offers: false };
    expect(emailAllowedForKind("offer", prefs)).toBe(false);
    expect(emailAllowedForKind("handoff", prefs)).toBe(false);
    expect(emailAllowedForKind("trade", prefs)).toBe(true);
    expect(emailAllowedForKind("group", prefs)).toBe(true);
  });

  it("keeps trade emails when only trades are switched off", () => {
    const prefs = { ...allOn, notify_trades: false };
    expect(emailAllowedForKind("trade", prefs)).toBe(false);
    expect(emailAllowedForKind("offer", prefs)).toBe(true);
    expect(emailAllowedForKind("group", prefs)).toBe(true);
  });

  it("keeps group news when only group news is switched off", () => {
    const prefs = { ...allOn, notify_group: false };
    expect(emailAllowedForKind("group", prefs)).toBe(false);
    expect(emailAllowedForKind("offer", prefs)).toBe(true);
    expect(emailAllowedForKind("trade", prefs)).toBe(true);
  });
});

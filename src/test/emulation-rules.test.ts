import { describe, expect, it } from "vitest";
import { assertEmulationAllowed } from "@/lib/emulation-rules";

describe("platform admin emulation", () => {
  it("rejects non-admin identities even for existing targets", () => {
    expect(() => assertEmulationAllowed(false, true, true)).toThrow("Only platform admins");
  });
  it("rejects unavailable targets", () => {
    expect(() => assertEmulationAllowed(true, false, true)).toThrow("no longer available");
  });
  it("permits verified admins to inspect existing users", () => {
    expect(() => assertEmulationAllowed(true, true)).not.toThrow();
  });
  it("permits verified admins to make real changes as the user", () => {
    expect(() => assertEmulationAllowed(true, true, false)).not.toThrow();
  });
  it("blocks account deletion while emulating", () => {
    expect(() => assertEmulationAllowed(true, true, true)).toThrow("Account deletion");
  });
});
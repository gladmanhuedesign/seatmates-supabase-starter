import { beforeEach, expect, it } from "vitest";
import { getEmulatedUser, setEmulatedUser } from "@/lib/emulation-state";

beforeEach(() => sessionStorage.clear());
it("stores emulation per tab and restores the selected identity", () => {
  const user = { id: "member-a", name: "Test member", avatar: null };
  setEmulatedUser(user);
  expect(getEmulatedUser()).toEqual(user);
  setEmulatedUser(null);
  expect(getEmulatedUser()).toBeNull();
});
it("ignores invalid stored identity data", () => {
  sessionStorage.setItem("rowbird:emulated-user", JSON.stringify({ id: 42, name: "Test" }));
  expect(getEmulatedUser()).toBeNull();
});
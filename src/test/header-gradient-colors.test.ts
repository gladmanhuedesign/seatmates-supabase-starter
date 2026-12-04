import { expect, it } from "vitest";
import { headerGradientColor } from "@/lib/header-gradient-colors";

it("replaces white in the header overlay with the black scrim token", () => {
  expect(headerGradientColor("#FFFFFF")).toBe("var(--tile-scrim)");
});
it("replaces very light grey and silver in header overlays", () => {
  expect(headerGradientColor("#EEEEEE")).toBe("var(--tile-scrim)");
  expect(headerGradientColor("#C4CED4")).toBe("var(--tile-scrim)");
});
it("keeps saturated team colors and darker grey unchanged", () => {
  expect(headerGradientColor("#CE2028")).toBe("#CE2028");
  expect(headerGradientColor("#FFC72C")).toBe("#FFC72C");
  expect(headerGradientColor("#A1A9AD")).toBe("#A1A9AD");
});
it("does not mutate the saved team color pair", () => {
  const colors = { primary: "#FFFFFF", secondary: "#CE2028" };
  headerGradientColor(colors.primary);
  expect(colors).toEqual({ primary: "#FFFFFF", secondary: "#CE2028" });
});
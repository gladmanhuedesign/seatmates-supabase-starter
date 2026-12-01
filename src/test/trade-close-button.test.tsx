import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TradeCloseButton } from "@/components/trade-close-button";

const navigation = vi.hoisted(() => ({ canGoBack: true, back: vi.fn(), navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  useCanGoBack: () => navigation.canGoBack,
  useRouter: () => ({ history: { back: navigation.back }, navigate: navigation.navigate }),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("closing a trade", () => {
  it("returns to the previous page instead of navigating to group trades", () => {
    navigation.canGoBack = true;
    render(<TradeCloseButton groupId="group-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
  it("falls back to group trades when opened directly with no previous page", () => {
    navigation.canGoBack = false;
    render(<TradeCloseButton groupId="group-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.navigate).toHaveBeenCalledWith({ to: "/g/$groupId/trades", params: { groupId: "group-1" }, replace: true });
  });
});
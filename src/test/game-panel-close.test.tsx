import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return { ...actual, useServerFn: () => async () => ({}) };
});
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined }),
  queryOptions: (o: unknown) => o,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/lib/offers.functions", () => ({ createOffer: vi.fn(), withdrawOffer: vi.fn() }));
vi.mock("@/lib/trades.functions", () => ({ closeTradePost: vi.fn(), respondToTrade: vi.fn() }));
vi.mock("@/lib/game-actions.functions", () => ({ getGameAction: vi.fn(), startGameAction: vi.fn() }));
vi.mock("@/lib/stadium-photo.functions", () => ({ getStadiumInteriorPhoto: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { GameDetailSheet } from "@/components/game-detail-sheet";

const onClose = vi.fn();

function openPanel() {
  render(
    <GameDetailSheet
      groupId="group-1"
      groupName="Hockeytown Crew"
      game={{
        id: "game-1",
        starts_at: "2027-01-27T18:30:00Z",
        opponent_name: "Toronto Maple Leafs",
        moved_at: null,
        previous_starts_at: null,
      }}
      home={{ name: "Detroit Red Wings", leagueId: 12, colors: null }}
      awayColors={null}
      seats={[{ seat: "1", holder_id: "me" }]}
      pkgSeats={["1"]}
      members={[{ userId: "me", name: "Dan", color: 0 }]}
      memberById={new Map([["me", { userId: "me", name: "Dan", color: 0 }]])}
      me="me"
      offers={[]}
      reservedSeats={[]}
      preference={undefined}
      memberPrefs={null}
      canEditPreference
      onClose={onClose}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("the game panel's close control", () => {
  it("shows a close button the panel's own hiding rule leaves visible", () => {
    openPanel();
    const closes = screen.getAllByRole("button", { name: "Close" });
    const marked = closes.find((b) => b.hasAttribute("data-game-close"));
    expect(marked).toBeTruthy();
    fireEvent.click(marked as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

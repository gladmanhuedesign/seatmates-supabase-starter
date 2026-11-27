import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MonthCalendar, type CalGame } from "@/components/month-calendar";

const GAMES = [
  { id: "g1", starts_at: "2027-04-10T18:05:00Z", opponent_name: "Boston Red Sox" },
  { id: "g2", starts_at: "2027-04-10T23:00:00Z", opponent_name: "Boston Red Sox" },
  { id: "g3", starts_at: "2027-04-17T18:05:00Z", opponent_name: "Tampa Bay Rays" },
];

describe("MonthCalendar", () => {
  it("makes only days with games tappable and hands back that day's games", () => {
    const onPick = vi.fn();
    render(
      <MonthCalendar
        games={GAMES}
        onPick={onPick}
        renderDay={(day, gs) => <span data-testid={`cell-${day}`}>{gs.map((g) => g.id).join("+")}</span>}
      />,
    );

    const picked = screen.getByRole("button", { name: /^10: vs Boston Red Sox, vs Boston Red Sox$/ });
    fireEvent.click(picked);
    expect(onPick).toHaveBeenCalledTimes(1);
    const [day, games] = (onPick.mock.calls[0] ?? []) as [number, CalGame[]];
    expect(day).toBe(10);
    expect(games.map((g) => g.id)).toEqual(["g1", "g2"]);

    expect(screen.queryByRole("button", { name: /^11:/ })).toBeNull();
    expect(screen.getByTestId("cell-17").textContent).toBe("g3");
  });
});

import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ answer: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/groups.functions", () => ({ setPreference: mocks.answer }));
vi.mock("@/components/ui/dropdown-menu", () => {
  const Wrap = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    DropdownMenu: Wrap, DropdownMenuContent: Wrap, DropdownMenuLabel: Wrap,
    DropdownMenuTrigger: Wrap, DropdownMenuSeparator: () => null,
    DropdownMenuItem: ({ children, onSelect, disabled }: { children: ReactNode; onSelect: () => void; disabled: boolean }) => (
      <button disabled={disabled} onClick={onSelect}>{children}</button>
    ),
  };
});
import { GamePreferenceMenu } from "@/components/game-preference-menu";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("explicit neutral game preference", () => {
  for (const value of [undefined, "cant", "want"] as const) {
    it(`saves Neutral as an empty preference when the previous answer is ${value ?? "neutral"}`, async () => {
      mocks.answer.mockResolvedValue({ ok: true });
      render(<QueryClientProvider client={new QueryClient()}>
        <GamePreferenceMenu groupId="group-1" gameId="game-1" gameLabel="Detroit game" value={value} />
      </QueryClientProvider>);
      fireEvent.click(screen.getByRole("button", { name: "Neutral" }));
      await waitFor(() => expect(mocks.answer).toHaveBeenCalledWith({ data: { groupId: "group-1", gameId: "game-1", preference: null } }));
    });
  }
});
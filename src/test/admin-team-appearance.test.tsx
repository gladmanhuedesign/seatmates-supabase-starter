import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ save: vi.fn(), list: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/team-color-admin.functions", () => ({ saveAdminTeamColors: mocks.save, listAdminTeamColors: mocks.list }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { TeamColorRow } from "@/components/admin-team-colors";
import { adminTeamColorsQuery } from "@/lib/team-color-admin-query";

it("saves an optional pill border and restores automatic colors through the editor", async () => {
  const team = { key: "57:DET", name: "Detroit Red Wings", code: "DET", leagueId: 57, colors: { primary: "#CE2028", secondary: "#000000" }, original: { primary: "#CE2028", secondary: "#000000" }, customized: false };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(adminTeamColorsQuery.queryKey, [team]);
  mocks.save.mockImplementation(async ({ data }) => data.action === "restore"
    ? { primary: "#CE2028", secondary: "#000000", customized: false }
    : { primary: data.primary, secondary: data.secondary, customized: true, pill: { border: data.pillBorder, background: data.pillBackground, text: data.pillText } });
  render(<QueryClientProvider client={client}><TeamColorRow team={team} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("checkbox", { name: "Custom border" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Detroit Red Wings pill border hex color" }), { target: { value: "#ABCDEF" } });
  fireEvent.click(screen.getByRole("button", { name: "Save colors" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: { action: "save", leagueId: 57, code: "DET", primary: "#CE2028", secondary: "#000000", pillBorder: "#ABCDEF", pillBackground: null, pillText: null } }));
  await waitFor(() => expect(client.getQueryData(adminTeamColorsQuery.queryKey)).toEqual([{ ...team, customized: true, colors: { ...team.colors, pill: { border: "#ABCDEF", background: null, text: null } } }]));
  fireEvent.click(screen.getByRole("button", { name: "Restore original colors" }));
  await waitFor(() => expect(screen.getByRole("checkbox", { name: "Custom border" })).not.toBeChecked());
  expect(mocks.save).toHaveBeenLastCalledWith({ data: { action: "restore", leagueId: 57, code: "DET" } });
});
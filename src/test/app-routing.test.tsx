import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("registers the Groups and main Chat destinations", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/groups").at(-1)?.routeId).toBe("/_authenticated/groups");
    expect(router.matchRoutes("/chat").at(-1)?.routeId).toBe("/_authenticated/chat");
  });

  it("opens New group independently of the Groups directory", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/groups/new");

    expect(matches.map((match) => match.routeId)).toEqual([
      rootRouteId,
      "/_authenticated",
      "/_authenticated/groups_/new",
    ]);
  });

  it("registers the public guide index and guide detail pages", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/guides").at(-1)?.routeId).toBe("/guides");
    expect(router.matchRoutes("/guides/how-to-run-a-season-ticket-draft").at(-1)?.routeId).toBe("/guides_/$slug");
  });

  it("registers group chat and trade pages", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const groupId = "1f61bfb1-4bd1-498d-8b27-6fd126150caf";
    const tradeId = "00000000-0000-0000-0000-000000000000";

    expect(router.matchRoutes(`/g/${groupId}/chat`).at(-1)?.routeId).toBe("/_authenticated/g/$groupId_/chat");
    expect(router.matchRoutes(`/g/${groupId}/trades`).at(-1)?.routeId).toBe("/_authenticated/g/$groupId_/trades");
    expect(router.matchRoutes(`/g/${groupId}/trades/${tradeId}`).at(-1)?.routeId).toBe("/_authenticated/g/$groupId_/trades_/$tradeId");
  });
});

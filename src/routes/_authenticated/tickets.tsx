import { createFileRoute, redirect } from "@tanstack/react-router";
import { groupsQuery, meQuery } from "@/lib/queries";
import { readStoredGroup } from "@/lib/current-group";

/** "My tickets" became the Games page's Mine filter; old links land there in the current group. */
export const Route = createFileRoute("/_authenticated/tickets")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "My games — Rowbird" },
      { name: "description", content: "The games you hold." },
      { property: "og:title", content: "My games — Rowbird" },
      { property: "og:description", content: "The games you hold." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const [groups, me] = await Promise.all([
      context.queryClient.ensureQueryData(groupsQuery()),
      context.queryClient.ensureQueryData(meQuery()),
    ]);
    const ids = new Set(groups.filter((g) => g.roles.some((r) => r !== "friend")).map((g) => g.id));
    const target = [readStoredGroup(), me.last_group_id, ...ids].find((id): id is string => !!id && ids.has(id));
    if (!target) throw redirect({ to: "/home" });
    throw redirect({ to: "/g/$groupId/games", params: { groupId: target }, search: { holder: me.id } });
  },
  component: () => null,
});

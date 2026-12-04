import { createFileRoute, redirect } from "@tanstack/react-router";
import { HomeFeed } from "@/components/home-feed";
import { groupsQuery, homeQuery, meQuery } from "@/lib/queries";

/** All groups: upcoming games, offers and trades across every group, plus the group tiles. */
export const Route = createFileRoute("/_authenticated/groups")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "All groups — Rowbird" },
      { name: "description", content: "Games, offers and trades across every one of your groups." },
      { property: "og:title", content: "All groups — Rowbird" },
      { property: "og:description", content: "Games, offers and trades across every one of your groups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const groups = await context.queryClient.ensureQueryData(groupsQuery());
    if (groups.length === 0) throw redirect({ to: "/start" });
    const only = groups.length === 1 ? groups[0] : undefined;
    if (only) throw redirect({ to: "/g/$groupId", params: { groupId: only.id } });
    await Promise.all([context.queryClient.ensureQueryData(homeQuery()), context.queryClient.ensureQueryData(meQuery())]);
  },
  component: () => <HomeFeed />,
});

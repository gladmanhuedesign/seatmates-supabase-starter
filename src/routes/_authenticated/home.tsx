import { createFileRoute, redirect } from "@tanstack/react-router";
import { groupsQuery, meQuery } from "@/lib/queries";
import { linkMyContacts } from "@/lib/friends.functions";
import { readStoredGroup } from "@/lib/current-group";

/**
 * Old /home links and sign-in land here: no groups → first-run screen; otherwise the last group used
 * (this device, then the profile), a single group's Home, or All groups for several groups.
 */
export const Route = createFileRoute("/_authenticated/home")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Home — Rowbird" },
      { name: "description", content: "Your group's games, offers and trades." },
      { property: "og:title", content: "Home — Rowbird" },
      { property: "og:description", content: "Your group's games, offers and trades." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const [groups, me] = await Promise.all([
      context.queryClient.ensureQueryData(groupsQuery()),
      context.queryClient.ensureQueryData(meQuery()),
    ]);
    if (groups.length === 0) {
      // Circle Friends have no groups; link (idempotent, never throws) and send them to their page.
      const friend = await linkMyContacts().catch(() => null);
      throw redirect({ to: friend?.isFriend ? "/friend" : "/start" });
    }
    const ids = new Set(groups.map((g) => g.id));
    const stored = typeof window === "undefined" ? null : readStoredGroup();
    const last = [stored, me.last_group_id].find((id): id is string => !!id && ids.has(id));
    const target = last ?? (groups.length === 1 ? groups[0]?.id : undefined);
    if (target) throw redirect({ to: "/g/$groupId", params: { groupId: target } });
    throw redirect({ to: "/groups" });
  },
  component: () => null,
});

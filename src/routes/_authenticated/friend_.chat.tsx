import { createFileRoute } from "@tanstack/react-router";
import { AppShell, Empty } from "@/components/app-shell";

export const Route = createFileRoute("/_authenticated/friend_/chat")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Chat — Rowbird" },
      { name: "description", content: "Messages with the people who offer you games." },
      { property: "og:title", content: "Chat — Rowbird" },
      { property: "og:description", content: "Messages with the people who offer you games." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell title="Chat">
      <Empty>Chat coming soon. You'll be able to message the people who offer you games here.</Empty>
    </AppShell>
  ),
});

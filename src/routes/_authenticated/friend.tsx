import { createFileRoute } from "@tanstack/react-router";
import { AppShell, Card } from "@/components/app-shell";

// Phase 1 placeholder for Circle Friends (people in a circle with no group); phase 2 replaces it.
export const Route = createFileRoute("/_authenticated/friend")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Your offers — Rowbird" },
      { name: "description", content: "Games your friends offer you." },
      { property: "og:title", content: "Your offers — Rowbird" },
      { property: "og:description", content: "Games your friends offer you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FriendPage,
});

function FriendPage() {
  return (
    <AppShell title="Your offers">
      <Card className="p-6">
        <p className="font-display text-2xl font-extrabold">Your offers will show up here</p>
        <p className="mt-2 text-sm text-muted-foreground">When a friend offers you a game on Rowbird, you'll see it on this page.</p>
      </Card>
    </AppShell>
  );
}

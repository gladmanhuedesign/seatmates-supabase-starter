import { createFileRoute, redirect } from "@tanstack/react-router";

// Old URL kept so existing links land on the renamed page.
export const Route = createFileRoute("/how-it-works")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/features", statusCode: 301 });
  },
});

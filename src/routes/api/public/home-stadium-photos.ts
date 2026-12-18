import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/home-stadium-photos")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const { homeStadiumPhotosResponse } = await import("@/lib/home-stadium-photos.server");
        return homeStadiumPhotosResponse();
      },
    },
  },
});

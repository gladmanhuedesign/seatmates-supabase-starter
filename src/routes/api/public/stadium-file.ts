import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/stadium-file')({
  staticData: { sitemap: false },
  server: { handlers: { GET: async ({ request }) => {
    const { serveStoredPhoto } = await import('@/lib/stadium-photo-library.server');
    return serveStoredPhoto(new URL(request.url).searchParams.get('path') ?? '');
  } } },
});
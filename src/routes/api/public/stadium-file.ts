import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/stadium-file')({
  staticData: { sitemap: false },
  server: { handlers: { GET: async ({ request }) => {
    const { serveStoredPhoto } = await import('@/lib/stadium-photo-library.server');
    const params = new URL(request.url).searchParams;
    return serveStoredPhoto(params.get('path') ?? '', Number(params.get('width')));
  } } },
});
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
export const Route = createFileRoute('/api/public/stadium-photo-refresh')({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const secret = process.env['STADIUM_PHOTO_REFRESH_SECRET'];
    const presented = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
    // Hash before constant-time comparison, including unequal input lengths.
    const { timingSafeEqual, createHash } = await import('node:crypto');
    if (!secret || !timingSafeEqual(createHash('sha256').update(secret).digest(), createHash('sha256').update(presented).digest())) return new Response('Unauthorized', { status: 401 });
    const parsed = z.object({ offset: z.number().int().min(0).max(500).default(0) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response('Invalid request', { status: 400 });
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { data, error } = await db.from('teams').select('name').order('name');
    if (error) return new Response('Unavailable', { status: 503 });
    const names = [...new Set((data ?? []).map((t) => t.name))];
    const name = names[parsed.data.offset];
    if (name) { const { checkTeamPhotos } = await import('@/lib/stadium-photo-library.server'); await checkTeamPhotos(name); }
    return Response.json({ nextOffset: name && parsed.data.offset + 1 < names.length ? parsed.data.offset + 1 : null }, { headers: { 'Cache-Control': 'no-store' } });
  } } },
});
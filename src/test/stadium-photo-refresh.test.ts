import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/stadium-photo-sizes.server', () => ({ resizePhoto: () => [] }));
const mocks = vi.hoisted(() => ({ current: null as null | Record<string, unknown>, writes: [] as Record<string, unknown>[], upload: vi.fn(), remove: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
  from: () => {
    let writing = false;
    const chain = { eq: () => chain, is: () => chain, select: () => writing ? Promise.resolve({ data: [{ team_name: 'Detroit Red Wings' }], error: null }) : chain,
      maybeSingle: async () => ({ data: mocks.current, error: null }),
      update: (value: Record<string, unknown>) => { writing = true; mocks.writes.push(value); return chain; },
      upsert: (value: Record<string, unknown>) => { writing = true; mocks.writes.push(value); return chain; },
    }; return chain;
  },
} }));
vi.mock('@/lib/stadium-photo.server', () => ({
  lookupStadiumPhoto: async () => ({ url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Arena.jpg', venue: 'Arena', credit: 'Photographer', license: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Arena.jpg' }),
  lookupInterior: async () => ({ url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/ArenaInside.jpg', venue: 'Arena', credit: 'Photographer', license: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:ArenaInside.jpg' }),
}));
import { checkTeamPhotos } from '@/lib/stadium-photo-library.server';
describe('monthly photo suggestions', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.writes.length = 0; mocks.upload.mockResolvedValue({ error: null }); mocks.remove.mockResolvedValue({ error: null }); vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([255,216,255,0])))); });
  it('keeps the current manually chosen image and stores new results as suggestions only', async () => {
    mocks.current = { storage_path: 'original.jpg', original_url: 'manual', pinned: true, candidate: null };
    await checkTeamPhotos('Detroit Red Wings');
    expect(mocks.writes).toHaveLength(2);
    for (const update of mocks.writes) { expect(update['candidate']).toEqual(expect.objectContaining({ credit: 'Photographer', license: 'CC BY 4.0' })); expect(update).not.toHaveProperty('storage_path'); }
  });
  it('fills missing images on initial import with credit retained', async () => {
    mocks.current = null;
    await checkTeamPhotos('Detroit Red Wings');
    expect(mocks.writes).toHaveLength(2);
    expect(mocks.writes[0]).toEqual(expect.objectContaining({ credit: 'Photographer', license: 'CC BY 4.0', storage_path: expect.any(String) }));
  });
  it('keeps an explicitly removed photo on the default during monthly checks', async () => {
    mocks.current = { storage_path: null, original_url: '', pinned: true, candidate: null };
    await checkTeamPhotos('Detroit Red Wings');
    expect(mocks.writes).toHaveLength(2);
    for (const update of mocks.writes) {
      expect(update['candidate']).toEqual(expect.objectContaining({ storage_path: expect.any(String) }));
      expect(update).not.toHaveProperty('storage_path');
      expect(update).not.toHaveProperty('pinned');
    }
  });
});
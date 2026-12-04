import { beforeEach, describe, it, expect, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => ({ select: async () => ({ data: [{ storage_path: 'public/arena.jpg', candidate: null, history: [] }] }) }) }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { storage: { from: () => ({ download: mocks.download }) } } }));
import { serveStoredPhoto } from '@/lib/stadium-photo-library.server';
describe('stored photo derivative delivery', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('SUPABASE_URL','https://example.supabase.co'); vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','publishable'); });
  it('serves only a derivative of a catalogued original', async () => {
    mocks.download.mockResolvedValue({ data: new Blob(['small image'], { type: 'image/jpeg' }), error: null });
    expect((await serveStoredPhoto('public/arena.jpg',480)).status).toBe(200);
    expect(mocks.download).toHaveBeenCalledWith('public/arena.jpg.480.jpg');
  });
  it('never reads an uncatalogued private photo or its derivative', async () => {
    expect((await serveStoredPhoto('private/avatar.jpg',480)).status).toBe(404);
    expect(mocks.download).not.toHaveBeenCalled();
  });
  it('keeps original delivery working when a smaller size is unavailable', async () => {
    mocks.download.mockResolvedValueOnce({ data: null, error: {} }).mockResolvedValueOnce({ data: new Blob(['original'], { type: 'image/jpeg' }), error: null });
    expect((await serveStoredPhoto('public/arena.jpg',960)).status).toBe(200);
    expect(mocks.download).toHaveBeenLastCalledWith('public/arena.jpg');
  });
});

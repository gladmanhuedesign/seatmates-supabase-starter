import { describe, expect, it, vi, beforeEach } from 'vitest';
import { defaultInteriorPhoto } from '@/lib/default-interior-photos';
import { stadiumImageUrl } from '@/lib/stadium-photo-cache';
const mocks = vi.hoisted(() => ({ stored: vi.fn(), fallback: vi.fn() }));
vi.mock('@/lib/stadium-photo-library.server', () => ({ readStoredPhoto: mocks.stored, readDefaultInterior: mocks.fallback }));
import { findStadiumInteriorPhoto } from '@/lib/stadium-photo.server';
describe('sport default interiors', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each([[1,'baseball'],[12,'basketball'],[57,'hockey']] as const)('uses the supplied %s sport default with three sizes and no credit', (id, sport) => {
    const photo = defaultInteriorPhoto(id, 'Arena');
    expect(photo?.url).toContain(`${sport}-1600.jpg`);
    for (const size of [480,960,1600]) expect(photo?.srcSet).toContain(`${sport}-${size}.jpg ${size}w`);
    expect(photo?.credit).toBe(''); expect(photo?.license).toBe(''); expect(photo?.source).toBe('');
    expect(photo?.venue).toBe('Arena'); expect(stadiumImageUrl(photo?.url ?? '')).toBe(photo?.url);
  });
  it('keeps a venue interior when present', async () => {
    mocks.stored.mockResolvedValue({ url:'stored-interior' });
    expect(await findStadiumInteriorPhoto('Detroit Red Wings')).toEqual({ url:'stored-interior' });
    expect(mocks.fallback).not.toHaveBeenCalled();
  });
  it('uses the sport default when an interior is missing or removed without searching Commons', async () => {
    mocks.stored.mockResolvedValue(null); mocks.fallback.mockResolvedValue(defaultInteriorPhoto(57));
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect((await findStadiumInteriorPhoto('Detroit Red Wings', 57))?.url).toContain('hockey-1600.jpg');
    expect(mocks.fallback).toHaveBeenCalledWith('Detroit Red Wings', 57); expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

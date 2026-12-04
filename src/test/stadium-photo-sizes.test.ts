import { describe, it, expect } from 'vitest';
import { encode, decode } from 'jpeg-js';
import { resizePhoto } from '@/lib/stadium-photo-sizes.server';
import { photoSrcSet, photoSizeUrl, storedPhotoUrl } from '@/lib/stadium-photo-library';
describe('stored photo sizes', () => {
  it('creates three proportional versions without enlarging the source', () => {
    const data = new Uint8Array(1800 * 900 * 4).fill(120);
    const source = new Uint8Array(encode({ width: 1800, height: 900, data }, 90).data);
    const photos = resizePhoto(source);
    expect(photos.map((p) => [p.size, p.width, p.height])).toEqual([[480,480,240],[960,960,480],[1600,1600,800]]);
    expect(decode(photos[0]?.bytes ?? new Uint8Array()).width).toBe(480);
    expect(photos[0]?.bytes.length).toBeLessThan(source.length);
  });
  it('does not upscale small originals', () => {
    const photos = resizePhoto(new Uint8Array(encode({ width: 8, height: 4, data: new Uint8Array(128).fill(120) }, 80).data));
    expect(photos.map((p) => [p.width,p.height])).toEqual([[8,4],[8,4],[8,4]]);
  });
  it('only adds responsive sizes to stored photos', () => {
    const url = storedPhotoUrl('arena/interior/a.jpg');
    expect(photoSizeUrl(url, 480)).toBe(`${url}&width=480`);
    expect(photoSrcSet(url)).toContain('&width=960 960w');
    expect(photoSrcSet('https://upload.wikimedia.org/a.jpg')).toBeUndefined();
  });
});

import { describe, it, expect } from 'vitest';
import { commonsResult } from '@/lib/stadium-photo-search.server';
const page = { title: 'File:Arena interior.jpg', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Arena.jpg', width: 1920, height: 1080, descriptionurl: 'https://commons.wikimedia.org/wiki/File:Arena.jpg', extmetadata: { Artist: { value: '<a>Photographer</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] };
describe('admin photo search eligibility', () => {
  it('retains photographer and license for search selection', () => {
    expect(commonsResult(page)).toEqual(expect.objectContaining({ credit: 'Photographer', license: 'CC BY-SA 4.0', source: page.imageinfo[0]?.descriptionurl }));
  });
  it('rejects restricted licenses', () => {
    const ii = page.imageinfo[0]; if (!ii) throw new Error('Missing test image');
    expect(commonsResult({ ...page, imageinfo: [{ ...ii, extmetadata: { ...ii.extmetadata, LicenseShortName: { value: 'CC BY-NC 4.0' } } }] })).toBeNull();
  });
  it('rejects arbitrary image hosts', () => {
    const ii = page.imageinfo[0]; if (!ii) throw new Error('Missing test image');
    expect(commonsResult({ ...page, imageinfo: [{ ...ii, thumburl: 'https://example.com/photo.jpg' }] })).toBeNull();
  });
});

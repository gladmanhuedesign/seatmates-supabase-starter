import { allowedStadiumImage } from './stadium-image.server';
import { reusablePhotoLicense, type PhotoView } from './stadium-photo-library';
const strip = (s: string | undefined) => (s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
export type CommonsResult = { title: string; url: string; credit: string; license: string; licenseUrl: string; source: string; width: number; height: number };
export function commonsResult(page: { title?: string; imageinfo?: { thumburl?: string; width?: number; height?: number; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }[] }): CommonsResult | null {
  const ii = page.imageinfo?.[0], meta = ii?.extmetadata;
  const license = strip(meta?.['LicenseShortName']?.value), credit = strip(meta?.['Artist']?.value);
  if (!page.title || !/\.(jpe?g|png)$/i.test(page.title) || !ii?.thumburl || !allowedStadiumImage(ii.thumburl) || !credit || !reusablePhotoLicense(license) || !ii.width || !ii.height || ii.width < 1200 || ii.width < ii.height) return null;
  const licenseUrl = meta?.['LicenseUrl']?.value ?? '';
  return { title: page.title, url: ii.thumburl, width: ii.width, height: ii.height, credit, license, licenseUrl: licenseUrl.startsWith('https://') ? licenseUrl : '', source: ii.descriptionurl?.startsWith('https://commons.wikimedia.org/') ? ii.descriptionurl : 'https://commons.wikimedia.org' };
}
async function commons(extra: Record<string, string>, width: number) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: String(width), ...extra })) url.searchParams.set(k, v);
  const response = await fetch(url, { headers: { 'User-Agent': 'Rowbird/1.0 (https://rowbird.app)' }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Couldn't search Wikimedia Commons. Try again.");
  const data = await response.json();
  return data;
}
export async function searchCommonsPhotos(query: string, offset: number) {
  const data = await commons({ generator: 'search', gsrnamespace: '6', gsrlimit: '24', gsroffset: String(offset), gsrsearch: query }, 480);
  const pages = (data?.query?.pages ?? []) as Parameters<typeof commonsResult>[0][];
  return { results: pages.map(commonsResult).filter((p): p is CommonsResult => p !== null), nextOffset: typeof data?.continue?.gsroffset === 'number' ? data.continue.gsroffset as number : null };
}
export async function selectCommonsPhoto(teamName: string, view: PhotoView, title: string, venue: string) {
  const data = await commons({ titles: title }, 1920);
  const result = commonsResult(data?.query?.pages?.[0] ?? {});
  if (!result) throw new Error('This photo is unavailable or lacks a supported reuse license');
  const url = allowedStadiumImage(result.url);
  if (!url) throw new Error('Unsupported image source');
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok || !response.body) throw new Error("Couldn't download photo");
  const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let length = 0;
  while (true) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.length; if (length > 10 * 1024 * 1024) { await reader.cancel(); throw new Error('Photo too large'); } chunks.push(chunk.value); }
  const bytes = new Uint8Array(length); let at = 0; for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
  const { storePhotoBytes } = await import('./stadium-photo-library.server');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const path = await storePhotoBytes(bytes, teamName, view);
  const { error } = await db.from('stadium_photos').upsert({ team_name: teamName, view_type: view, storage_path: path, venue, credit: result.credit, license: result.license, license_url: result.licenseUrl, source: result.source, original_url: result.url, pinned: true }, { onConflict: 'team_name,view_type' });
  if (error) { await db.storage.from('stadium-photos').remove([path]); throw new Error("Couldn't save photo"); }
  return { ok: true };
}

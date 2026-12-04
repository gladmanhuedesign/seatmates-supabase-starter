/** Only public photo metadata is persisted; never user or group data. */
import { photoSizeUrl } from './stadium-photo-library';
export const PHOTO_CACHE_MS = 24 * 60 * 60 * 1000;
export type StadiumPhoto = { url: string; venue: string; credit: string; license: string; source: string; licenseUrl?: string; srcSet?: string; isDefault?: boolean };

export async function cachedPhotoData<T>(key: string, load: () => Promise<T>): Promise<T> {
  const storageKey = `rowbird:stadium:v4:${key}`;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const entry = JSON.parse(raw) as { at: number; data: T };
        if (Number.isFinite(entry.at) && Date.now() - entry.at >= 0 && Date.now() - entry.at < PHOTO_CACHE_MS) return entry.data;
      }
    } catch { /* Storage can be disabled; keep loading normally. */ }
  }
  const data = await load();
  // Do not persist empty results or temporary failures for a whole day.
  const result = data as { photo?: unknown; photos?: unknown[] };
  if (typeof window !== "undefined" && (result.photo || result.photos?.length)) {
    try { window.localStorage.setItem(storageKey, JSON.stringify({ at: Date.now(), data })); } catch { /* Full/disabled storage. */ }
  }
  return data;
}

export function stadiumImageUrl(source: string, width = 1600): string {
  if (source.startsWith('/__l5e/assets-v1/')) return source;
  if (source.startsWith('/api/public/stadium-file?path=')) return photoSizeUrl(source, width);
  return `/api/public/stadium-image?source=${encodeURIComponent(source)}`;
}

export function clearPhotoMetadataCache() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('rowbird:stadium:')) localStorage.removeItem(key);
  } catch { /* Storage can be disabled. */ }
}
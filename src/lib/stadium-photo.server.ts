/* Finds a stadium photo on Wikipedia/Wikimedia Commons: team article infobox → venue article → its lead image. */
const UA = { headers: { "User-Agent": "Rowbird/1.0 (https://rowbird.app)" } };

import { PHOTO_CACHE_MS, type StadiumPhoto } from "./stadium-photo-cache";
export type { StadiumPhoto } from "./stadium-photo-cache";

const photos = new Map<string, { at: number; photo: StadiumPhoto | null }>();
const pending = new Map<string, Promise<StadiumPhoto | null>>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function wiki(params: Record<string, string>): Promise<any> {
  const u = new URL("https://en.wikipedia.org/w/api.php");
  for (const [k, v] of Object.entries({ format: "json", formatversion: "2", redirects: "1", ...params })) u.searchParams.set(k, v);
  const r = await fetch(u, UA);
  if (!r.ok) throw new Error(`Wikipedia ${r.status}`);
  return r.json();
}

const strip = (s: string | undefined) => (s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

export async function findStadiumPhoto(teamName: string): Promise<StadiumPhoto | null> {
  const key = teamName.trim().toLowerCase();
  const cached = photos.get(key);
  if (cached && Date.now() - cached.at < (cached.photo ? PHOTO_CACHE_MS : 60_000)) return cached.photo;
  const existing = pending.get(key);
  if (existing) return existing;
  const lookup = lookupStadiumPhoto(teamName).then((photo) => {
    // Bound public input cache growth in long-lived workers.
    if (photos.size >= 200) {
      const oldest = photos.keys().next().value;
      if (oldest !== undefined) photos.delete(oldest);
    }
    photos.set(key, { at: Date.now(), photo });
    return photo;
  }).finally(() => pending.delete(key));
  pending.set(key, lookup);
  return lookup;
}

async function venueFor(teamName: string): Promise<string | null> {
  const t = await wiki({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", titles: teamName });
  const text: string = t?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? "";
  return text.match(/\|\s*(?:ballpark|arena|stadium)\s*=\s*\[\[([^\]|]+)/i)?.[1]?.trim() ?? null;
}

async function lookupStadiumPhoto(teamName: string): Promise<StadiumPhoto | null> {
  const venue = await venueFor(teamName);
  if (!venue) return null;
  const p = await wiki({ action: "query", prop: "pageimages", piprop: "name", titles: venue });
  const file: string | undefined = p?.query?.pages?.[0]?.pageimage;
  if (!file) return null;
  const i = await wiki({ action: "query", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1920", titles: `File:${file}` });
  const ii = i?.query?.pages?.[0]?.imageinfo?.[0];
  if (!ii?.thumburl) return null;
  return {
    url: ii.thumburl,
    venue,
    credit: strip(ii.extmetadata?.Artist?.value) || "Wikimedia Commons",
    license: strip(ii.extmetadata?.LicenseShortName?.value),
    source: ii.descriptionurl ?? "https://commons.wikimedia.org",
  };
}

const interiors = new Map<string, { at: number; photo: StadiumPhoto | null }>();
const INTERIOR_WORDS = /interior|inside|court|rink|field|bowl|seating|ice|game|crowd|panorama/i;
const NOT_INTERIOR = /exterior|outside|entrance|aerial|construction|sign|logo|map|statue/i;

/** Pick a landscape Commons image whose title reads like an inside-the-venue shot. Exported for tests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pickInteriorImage(pages: any[]): any | null {
  const ranked = [...pages].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  for (const p of ranked) {
    const ii = p?.imageinfo?.[0];
    const title: string = p?.title ?? "";
    if (!ii?.thumburl || !/\.(jpe?g|png|webp)$/i.test(title)) continue;
    if (!INTERIOR_WORDS.test(title) || NOT_INTERIOR.test(title)) continue;
    if (!(ii.width >= 1200 && ii.width >= ii.height * 1.3)) continue;
    return { title, ii };
  }
  return null;
}

async function lookupInterior(teamName: string): Promise<StadiumPhoto | null> {
  const venue = await venueFor(teamName);
  if (!venue) return null;
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  const params = {
    action: "query", format: "json", formatversion: "2", generator: "search", gsrnamespace: "6",
    gsrsearch: `"${venue}" interior`, gsrlimit: "20", prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "1920",
  };
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const r = await fetch(u, UA);
  if (!r.ok) return null;
  const j = await r.json();
  const hit = pickInteriorImage(j?.query?.pages ?? []);
  if (!hit) return null;
  return {
    url: hit.ii.thumburl,
    venue,
    credit: strip(hit.ii.extmetadata?.Artist?.value) || "Wikimedia Commons",
    license: strip(hit.ii.extmetadata?.LicenseShortName?.value),
    source: hit.ii.descriptionurl ?? "https://commons.wikimedia.org",
  };
}

/** Inside-the-venue photo when Commons has one, otherwise the regular stadium photo. */
export async function findStadiumInteriorPhoto(teamName: string): Promise<StadiumPhoto | null> {
  const key = teamName.trim().toLowerCase();
  const cached = interiors.get(key);
  let photo = cached && Date.now() - cached.at < PHOTO_CACHE_MS ? cached.photo : undefined;
  if (photo === undefined) {
    photo = await lookupInterior(teamName).catch(() => null);
    if (interiors.size >= 200) {
      const oldest = interiors.keys().next().value;
      if (oldest !== undefined) interiors.delete(oldest);
    }
    interiors.set(key, { at: Date.now(), photo });
  }
  return photo ?? findStadiumPhoto(teamName);
}

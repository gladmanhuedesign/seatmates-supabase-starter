/* Finds a stadium photo on Wikipedia/Wikimedia Commons: team article infobox → venue article → its lead image. */
const UA = { headers: { "User-Agent": "Rowbird/1.0 (https://rowbird.app)" } };

export type StadiumPhoto = { url: string; venue: string; credit: string; license: string; source: string };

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
  const t = await wiki({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", titles: teamName });
  const text: string = t?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? "";
  const venue = text.match(/\|\s*(?:ballpark|arena|stadium)\s*=\s*\[\[([^\]|]+)/i)?.[1]?.trim();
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

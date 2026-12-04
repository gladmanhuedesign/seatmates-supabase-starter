import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { allowedStadiumImage } from "./stadium-image.server";
import { imageSignature, photoCandidateSchema, reusablePhotoLicense, storedPhotoUrl, photoVariantPath, type PhotoView } from "./stadium-photo-library";
import type { StadiumPhoto } from "./stadium-photo-cache";

function publicPhotosClient() {
  const url = process.env['SUPABASE_URL']; const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error("Photo storage unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const h = new Headers(init?.headers); if (key.startsWith('sb_')) h.delete('Authorization'); h.set('apikey', key);
    return fetch(input, { ...init, headers: h });
  } } });
}
export async function readStoredPhoto(teamName: string, view: PhotoView): Promise<StadiumPhoto | null> {
  const { data, error } = await publicPhotosClient().from("stadium_photos").select("storage_path,venue,credit,license,source,license_url").eq("team_name", teamName).eq("view_type", view).maybeSingle();
  if (error || !data?.storage_path) return null;
  return { url: storedPhotoUrl(data.storage_path), venue: data.venue, credit: data.credit, license: data.license, source: data.source, licenseUrl: data.license_url };
}
export async function readDefaultInterior(teamName: string, leagueId?: number): Promise<StadiumPhoto | null> {
  const client = publicPhotosClient();
  const photo = await client.from('stadium_photos').select('venue').eq('team_name', teamName).eq('view_type', 'interior').maybeSingle();
  const { defaultInteriorPhoto } = await import('./default-interior-photos');
  return defaultInteriorPhoto(leagueId, photo.data?.venue ?? '');
}
export async function storePhotoBytes(bytes: Uint8Array, teamName: string, view: PhotoView) {
  const mime = imageSignature(bytes);
  if (!mime || bytes.length > 10 * 1024 * 1024) throw new Error("Use a JPEG, PNG or WebP photo under 10 MB");
  const ext = mime.split('/')[1];
  const path = `${encodeURIComponent(teamName).replace(/%/g, '_')}/${view}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from("stadium-photos").upload(path, bytes, { contentType: mime, cacheControl: "2592000", upsert: false });
  if (error) throw new Error("Couldn't store photo");
  try { await storePhotoSizes(path, bytes); }
  catch (error) { await db.storage.from('stadium-photos').remove([path, ...[480, 960, 1600].map((width) => photoVariantPath(path, width))]); throw error; }
  return path;
}
export async function storePhotoSizes(path: string, bytes?: Uint8Array) {
  if (!bytes) {
    const { data, error } = await db.storage.from('stadium-photos').download(path);
    if (error || !data) throw new Error("Couldn't load photo");
    bytes = new Uint8Array(await data.arrayBuffer());
  }
  const { resizePhoto } = await import('./stadium-photo-sizes.server');
  const variants = resizePhoto(bytes);
  for (const variant of variants) {
    const { error } = await db.storage.from('stadium-photos').upload(photoVariantPath(path, variant.size), variant.bytes, { contentType: 'image/jpeg', cacheControl: '2592000', upsert: true });
    if (error) throw new Error("Couldn't store smaller photo");
  }
  return variants.length;
}
export async function checkTeamPhotos(teamName: string) {
  // Every search is fresh: do not reuse yesterday's selected image.
  const { lookupStadiumPhoto, lookupInterior } = await import('./stadium-photo.server');
  for (const view of ["exterior", "interior"] as const) {
    try {
      const photo = view === "exterior" ? await lookupStadiumPhoto(teamName) : await lookupInterior(teamName);
      if (!photo) throw new Error("No suitable photo found");
      if (!reusablePhotoLicense(photo.license) || !photo.credit) throw new Error("Photo lacks a supported reuse license or credit");
      const url = allowedStadiumImage(photo.url); if (!url) throw new Error("Unsupported photo source");
      const { data: current, error: readError } = await db.from("stadium_photos").select("*").eq("team_name", teamName).eq("view_type", view).maybeSingle();
      if (readError) throw readError;
      const candidate = photoCandidateSchema.safeParse(current?.candidate);
      if (current?.original_url === photo.url || candidate.success && candidate.data.original_url === photo.url) {
        const { error } = await db.from("stadium_photos").update({ last_checked_at: new Date().toISOString(), last_error: null }).eq("team_name", teamName).eq("view_type", view);
        if (error) throw error;
        continue;
      }
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("Photo download unavailable");
      if (Number(response.headers.get('Content-Length')) > 10 * 1024 * 1024) throw new Error("Photo too large");
      const bytes = new Uint8Array(await response.arrayBuffer());
      const path = await storePhotoBytes(bytes, teamName, view);
      const metadata = { storage_path: path, venue: photo.venue, credit: photo.credit, license: photo.license, source: photo.source, license_url: photo.licenseUrl ?? '', original_url: photo.url, quality_score: 0 };
      // Initial import supplies missing images; every subsequent replacement awaits approval.
      const update = { ...(current?.storage_path || current?.pinned ? { candidate: metadata } : metadata), last_checked_at: new Date().toISOString(), last_error: null };
      let result;
      if (current) {
        const write = db.from('stadium_photos').update(update).eq('team_name', teamName).eq('view_type', view).eq('pinned', current.pinned ?? false);
        result = await (current.storage_path ? write.eq('storage_path', current.storage_path) : write.is('storage_path', null)).select('team_name');
      } else {
        result = await db.from('stadium_photos').upsert({ team_name: teamName, view_type: view, ...update }, { onConflict: 'team_name,view_type', ignoreDuplicates: true }).select('team_name');
      }
      if (result.error || !result.data?.length) { await db.storage.from('stadium-photos').remove([path]); if (result.error) throw result.error; continue; }
      if (candidate.success) await db.storage.from('stadium-photos').remove([candidate.data.storage_path]);
    } catch (e) {
      console.error("Stadium photo check failed", teamName, view, e);
      await db.from("stadium_photos").upsert({ team_name: teamName, view_type: view, last_checked_at: new Date().toISOString(), last_error: "Couldn't check this photo. Try again." }, { onConflict: "team_name,view_type" });
    }
  }
}
export async function serveStoredPhoto(path: string, width?: number) {
  if (!path || path.length > 300 || path.includes('..')) return new Response('Not found', { status: 404 });
  const { data: rows } = await publicPhotosClient().from('stadium_photos').select('storage_path,candidate,history');
  const published = (rows ?? []).some((r) => r.storage_path === path || photoCandidateSchema.safeParse(r.candidate).data?.storage_path === path ||
    Array.isArray(r.history) && r.history.some((h) => photoCandidateSchema.safeParse(h).data?.storage_path === path));
  if (!published) return new Response('Not found', { status: 404 });
  // Only files expressly catalogued as public stadium photos are readable from this private bucket.
  const variant = [480, 960, 1600].includes(width ?? 0) ? await db.storage.from('stadium-photos').download(photoVariantPath(path, width ?? 0)) : null;
  const { data, error } = variant?.data ? variant : await db.storage.from('stadium-photos').download(path);
  if (error || !data) return new Response('Photo unavailable', { status: 404 });
  return new Response(data, { headers: { 'Content-Type': data.type, 'Cache-Control': 'public, max-age=2592000', 'X-Content-Type-Options': 'nosniff' } });
}
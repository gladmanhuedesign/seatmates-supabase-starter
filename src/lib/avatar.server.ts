import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

const TTL_SECONDS = 60 * 60 * 24;
/** Signed links are re-used for a day so repeated reads don't re-sign the same photo. */
const cache = new Map<string, { url: string; expiresAt: number }>();

/**
 * Turns stored photo paths into links a browser can open.
 * The `avatars` bucket is private, so nobody can browse it — only these links work,
 * and they are only handed out by server code that already checked who is asking.
 */
export async function signedAvatarUrls(paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (!wanted.length) return out;

  const now = Date.now();
  const missing: string[] = [];
  for (const path of wanted) {
    const hit = cache.get(path);
    if (hit && hit.expiresAt > now) out.set(path, hit.url);
    else missing.push(path);
  }
  if (!missing.length) return out;

  try {
    const { data, error } = await db.storage.from("avatars").createSignedUrls(missing, TTL_SECONDS);
    if (error || !data) return out;
    data.forEach((signed, i) => {
      const path = missing[i];
      if (!path || !signed.signedUrl) return;
      out.set(path, signed.signedUrl);
      cache.set(path, { url: signed.signedUrl, expiresAt: now + (TTL_SECONDS - 600) * 1000 });
    });
  } catch (e) {
    console.error("[avatar] signing failed", e);
  }
  return out;
}

/** The photo to show for a profile row: a pasted link wins, then the uploaded photo. */
export async function avatarUrlFor(row: { avatar_url?: string | null; avatar_path?: string | null }) {
  if (row.avatar_url) return row.avatar_url;
  if (row.avatar_path) return (await signedAvatarUrls([row.avatar_path])).get(row.avatar_path) ?? null;
  return null;
}

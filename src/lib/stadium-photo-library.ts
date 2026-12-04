import { z } from "zod";

export const photoViewSchema = z.enum(["interior", "exterior"]);
export const photoKeySchema = z.object({ teamName: z.string().trim().min(1).max(100), view: photoViewSchema });
export type PhotoView = z.infer<typeof photoViewSchema>;
export const photoCandidateSchema = z.object({
  storage_path: z.string().min(1), venue: z.string(), credit: z.string().min(1),
  license: z.string().min(1), source: z.string(), license_url: z.string(),
  original_url: z.string(), quality_score: z.number(),
});
export type PhotoCandidate = z.infer<typeof photoCandidateSchema>;
export function storedPhotoUrl(path: string) { return `/api/public/stadium-file?path=${encodeURIComponent(path)}`; }
export function photoVariantPath(path: string, width: number) { return `${path}.${width}.jpg`; }
export function photoSizeUrl(url: string, width: number) { return url.startsWith('/api/public/stadium-file?') ? `${url}&width=${width}` : url; }
export function photoSrcSet(url: string) { return url.startsWith('/api/public/stadium-file?') ? [480, 960, 1600].map((w) => `${photoSizeUrl(url, w)} ${w}w`).join(', ') : undefined; }
export function reusablePhotoLicense(license: string) { return /^(CC BY(?:-SA)?(?: \d(?:\.\d)?)?|CC0(?: \d(?:\.\d)?)?|Public domain|Own photo)$/i.test(license.trim()); }
export function imageSignature(bytes: Uint8Array) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
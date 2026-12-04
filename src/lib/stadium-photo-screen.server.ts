import { decode as decodeJpeg } from "jpeg-js";
import { decode as decodePng } from "fast-png";
import { allowedStadiumImage } from "./stadium-image.server";

type Pixels = { width: number; height: number; data: ArrayLike<number>; channels: number };

/** Conservative band checks: do not mistake a detailed crowd or an ice rink for empty space. */
export function hasEmptyPhotoBands(image: Pixels): boolean {
  const { width, height, data, channels } = image;
  if (width < 1 || height < 4 || channels < 3) return false;
  function band(start: number, end: number) {
    let count = 0, sum = 0, square = 0, white = 0, black = 0;
    for (let y = start; y < end; y++) for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * channels;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r === undefined || g === undefined || b === undefined) continue;
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count++; sum += luma; square += luma * luma;
      if (luma > 220) white++;
      if (luma < 28) black++;
    }
    return { white: white / count, black: black / count, deviation: Math.sqrt(Math.max(0, square / count - (sum / count) ** 2)) };
  }
  const top = band(0, Math.ceil(height * 0.2));
  const bottom = band(Math.floor(height * 0.75), height);
  return (top.white >= 0.85 && top.deviation < 18) || bottom.black >= 0.85;
}

/** null means unavailable/unsupported, not a successfully screened image. */
export async function screenInteriorPhoto(source: string): Promise<boolean | null> {
  const url = allowedStadiumImage(source);
  if (!url) return null;
  try {
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(4000) });
    if (!response.ok || Number(response.headers.get("content-length")) > 2_000_000) return null;
    if (!response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > 2_000_000) { await reader.cancel(); return null; }
      chunks.push(chunk.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    if (bytes[0] === 255 && bytes[1] === 216) {
      const image = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 1, maxMemoryUsageInMB: 16 });
      return !hasEmptyPhotoBands({ ...image, channels: 4 });
    }
    if (bytes[0] === 137 && bytes[1] === 80 && bytes.length >= 24) {
      const header = new DataView(bytes.buffer);
      if (header.getUint32(16) * header.getUint32(20) > 1_000_000) return null;
      const image = decodePng(bytes);
      if (image.depth !== 8 || image.channels < 3) return null;
      return !hasEmptyPhotoBands(image);
    }
    return null;
  } catch { return null; }
}
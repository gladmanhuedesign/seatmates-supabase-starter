import { decode, encode } from 'jpeg-js';
import { decode as png } from 'fast-png';
import { imageSignature } from './stadium-photo-library';
export const PHOTO_WIDTHS = [480, 960, 1600] as const;
export function resizePhoto(bytes: Uint8Array) {
  const mime = imageSignature(bytes);
  if (mime !== 'image/jpeg' && mime !== 'image/png') return [];
  const image = mime === 'image/jpeg' ? { ...decode(bytes, { useTArray: true, maxResolutionInMP: 12, maxMemoryUsageInMB: 128 }), channels: 4, depth: 8 } : png(bytes);
  if (image.depth !== 8 || image.width * image.height > 12_000_000) return [];
  return PHOTO_WIDTHS.map((size) => {
    const width = Math.min(size, image.width), height = Math.max(1, Math.round(image.height * width / image.width));
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const sx = (x + .5) * image.width / width - .5, sy = (y + .5) * image.height / height - .5;
      const x0 = Math.max(0, Math.floor(sx)), y0 = Math.max(0, Math.floor(sy));
      const x1 = Math.min(image.width - 1, x0 + 1), y1 = Math.min(image.height - 1, y0 + 1);
      const fx = Math.max(0, sx - x0), fy = Math.max(0, sy - y0);
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const channel = image.channels < 3 ? 0 : c;
        const at = (px: number, py: number) => image.data[(py * image.width + px) * image.channels + channel] ?? 0;
        data[i + c] = (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
      }
      data[i + 3] = 255;
    }
    return { size, width, height, bytes: new Uint8Array(encode({ width, height, data }, 78).data) };
  });
}

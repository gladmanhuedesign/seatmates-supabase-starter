/**
 * Browser-only helper that turns a picked photo into a square JPEG
 * small enough for the `avatars` bucket (5 MB cap, images only).
 */
const MAX_BYTES = 5 * 1024 * 1024;
const SIZE = 512;

export async function makeAvatarBlob(file: File, size = SIZE): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Pick a photo file");
  if (file.size > MAX_BYTES) throw new Error("That photo is too big — pick one under 5 MB");

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare your photo");

  const side = Math.min(bitmap.width, bitmap.height);
  const x = (bitmap.width - side) / 2;
  const y = (bitmap.height - side) / 2;
  ctx.drawImage(bitmap, x, y, side, side, 0, 0, size, size);
  bitmap.close?.();

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't process that photo"))),
      "image/jpeg",
      0.86,
    ),
  );
}

/** Where a member's own photo lives in the bucket. */
export function avatarPathFor(userId: string) {
  return `${userId}/avatar.jpg`;
}

/** Normalize user uploads before sending, including WebP and phone-camera orientation. */
export async function preparePhotoUpload(form: FormData) {
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return;
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Couldn't prepare photo");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Couldn't prepare photo")), 'image/jpeg', .9));
    form.set('file', new File([blob], 'stadium.jpg', { type: 'image/jpeg' }));
  } finally { image.close(); }
}

// Compression côté client (1600 px max, qualité 80 %) et empreinte SHA-256 des preuves photo.

export async function sha256(blob: Blob) {
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function compresser(file: File, max = 1600, qualite = 0.8): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file; // PDF justificatif : conservé tel quel
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k);
  const h = Math.round(bmp.height * k);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const toBlob = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, qualite));
  // Safari iOS ne sait pas encoder en WebP : repli JPEG.
  const webp = await toBlob('image/webp');
  if (webp && webp.type === 'image/webp') return webp;
  return (await toBlob('image/jpeg')) ?? file;
}

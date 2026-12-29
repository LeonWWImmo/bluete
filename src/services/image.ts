const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.82;

/** Verkleinert ein Foto und wandelt jedes Format (auch HEIC auf dem iPhone) in JPEG um. */
export async function toCompactJpeg(source: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Foto konnte nicht gelesen werden'))),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

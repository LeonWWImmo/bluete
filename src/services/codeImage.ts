/**
 * Bereitet ein Kamerabild für den Strichcode-Leser auf. Kleine oder leicht unscharfe Codes liest er
 * erst, wenn der Ausschnitt vergrössert und quer zu den Strichen nachgeschärft ist.
 */
export interface Pass {
  /** Anteil des Bildes um die Mitte. */
  share: number;
  scale: number;
  /** Breite der Umgebung, gegen die geschärft wird, in Pixeln. 0 lässt das Bild unverändert. */
  radius: number;
  amount: number;
  /** Drehung in Grad. Der Leser verträgt nur wenig Schräglage. */
  angle?: number;
}

/** Gemessen an künstlich verkleinerten und unscharfen Codes, siehe docs/scanner.md. */
export const SHARP_PASSES: readonly Pass[] = [
  { share: 0.5, scale: 3, radius: 4, amount: 2 },
  { share: 0.75, scale: 2, radius: 6, amount: 3 },
  { share: 0.75, scale: 1.5, radius: 3, amount: 1, angle: 30 },
  { share: 0.5, scale: 2, radius: 5, amount: 2 },
  { share: 0.75, scale: 1.5, radius: 3, amount: 1, angle: -30 },
];
/** Mehr bringt nichts und dauert auf dem Handy zu lange. */
const MAX_WIDTH = 2880;

/** Hebt Kanten in Zeilenrichtung hervor: Abstand zum Mittel der Nachbarn, verstärkt. */
export function sharpenRows({ data, width, height }: ImageData, radius: number, amount: number) {
  const row = new Float32Array(width);
  const span = 2 * radius + 1;
  for (let y = 0; y < height; y += 1) {
    const start = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      const at = start + x * 4;
      row[x] = data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11;
    }
    const valueAt = (x: number) => row[Math.min(width - 1, Math.max(0, x))];
    let sum = 0;
    for (let x = -radius; x <= radius; x += 1) sum += valueAt(x);
    for (let x = 0; x < width; x += 1) {
      const value = row[x] + amount * (row[x] - sum / span);
      const at = start + x * 4;
      data[at] = data[at + 1] = data[at + 2] = value;
      sum += valueAt(x + radius + 1) - valueAt(x - radius);
    }
  }
}

const sizeOf = (source: HTMLVideoElement | ImageBitmap) =>
  source instanceof HTMLVideoElement
    ? { width: source.videoWidth, height: source.videoHeight }
    : { width: source.width, height: source.height };

const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');

/** Zeichnet einen Ausschnitt, bei Bedarf vergrössert und nachgeschärft. */
export function renderPass(source: HTMLVideoElement | ImageBitmap, pass: Pass): ImageData | null {
  const { width, height } = sizeOf(source);
  const context = canvas?.getContext('2d', { willReadFrequently: true });
  if (!canvas || !context || !width || !height) return null;
  const cropWidth = width * pass.share;
  const cropHeight = height * pass.share;
  const scale = Math.min(pass.scale, MAX_WIDTH / cropWidth);
  canvas.width = Math.round(cropWidth * scale);
  // In der Höhe reicht die ursprüngliche Auflösung, die Striche laufen senkrecht.
  canvas.height = Math.round(cropHeight * Math.min(1, scale));
  context.imageSmoothingQuality = 'high';
  const factorY = canvas.height / cropHeight;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(scale, factorY);
  context.rotate(((pass.angle ?? 0) * Math.PI) / 180);
  context.drawImage(source, -width / 2, -height / 2);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  if (pass.radius > 0) sharpenRows(image, pass.radius, pass.amount);
  return image;
}

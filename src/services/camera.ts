/**
 * Zusätzliche Kamerafunktionen. Sie sind je nach Handy und Browser vorhanden oder nicht und fehlen
 * in den Typen von TypeScript.
 */
export interface CameraCapabilities {
  focusMode?: string[];
  zoom?: { min: number; max: number; step?: number };
  torch?: boolean;
  pointsOfInterest?: unknown;
}
type CameraSettings = Partial<{
  focusMode: string;
  zoom: number;
  torch: boolean;
  pointsOfInterest: { x: number; y: number }[];
}>;

export const capabilitiesOf = (track: MediaStreamTrack): CameraCapabilities =>
  (track.getCapabilities?.() as CameraCapabilities | undefined) ?? {};

/** Wendet Einstellungen an, soweit das Gerät sie kennt. */
export async function applySettings(
  track: MediaStreamTrack,
  settings: CameraSettings,
): Promise<boolean> {
  try {
    await track.applyConstraints({ advanced: [settings as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

const FRONT = /front|vorder|user|selfie|facetime/i;
const BACK = /back|rück|rear|umgebung|environment/i;
/** Fasst mehrere Linsen zusammen und wechselt aus der Nähe von selbst auf die passende. */
const COMBINED = /triple|dreifach|dual|doppel|zwei/i;
/** Ultraweitwinkel und Tele stellen auf vielen Handys aus der Nähe nicht scharf. */
const SPECIAL = /ultra|tele|depth|tiefe|macro|makro/i;

function rank(label: string): number {
  if (COMBINED.test(label)) return 0;
  if (SPECIAL.test(label)) return 2;
  return 1;
}

/**
 * Solche Kameras auf dem iPhone zeigen bei Zoom 1 das Ultraweitwinkel, das gewohnte Bild kommt bei 2.
 */
export const startsUltraWide = (label: string) =>
  /triple|dreifach|dual.?wide|dual.?weit|doppel.?weit/i.test(label);

/** Rückkameras, die geeignetste zuerst. Namen gibt es erst nach der Kamerafreigabe. */
export function sortRearCameras<T extends { label: string }>(cameras: readonly T[]): T[] {
  const rear = cameras.filter(({ label }) => BACK.test(label) && !FRONT.test(label));
  // Android zählt durch, "camera 0" ist die Hauptkamera.
  const numberOf = (label: string) => Number(label.match(/\b\d+/)?.[0] ?? 0);
  return rear.sort(
    (a, b) => rank(a.label) - rank(b.label) || numberOf(a.label) - numberOf(b.label),
  );
}

/** Näher ran holt der Zoom: Das Handy darf weiter weg bleiben, wo die Linse scharf stellt. */
const SCAN_ZOOM = 1.8;
const RESUME_AFTER_MS = 2500;

export async function prepareTrack(track: MediaStreamTrack, forCode: boolean): Promise<void> {
  const { focusMode, zoom } = capabilitiesOf(track);
  // Einzeln, sonst verwirft ein Gerät mit einer unbekannten Einstellung auch die anderen.
  if (focusMode?.includes('continuous')) await applySettings(track, { focusMode: 'continuous' });
  if (zoom) {
    const normal = startsUltraWide(track.label) ? 2 : 1;
    const wanted = forCode ? normal * SCAN_ZOOM : normal;
    await applySettings(track, { zoom: Math.min(zoom.max, Math.max(zoom.min, wanted)) });
  }
}

/** Stellt auf einen Punkt scharf (Werte von 0 bis 1). `false`, wenn das Gerät das nicht kann. */
export async function focusOn(
  track: MediaStreamTrack,
  point: { x: number; y: number },
): Promise<boolean> {
  const { focusMode = [], pointsOfInterest } = capabilitiesOf(track);
  if (pointsOfInterest) await applySettings(track, { pointsOfInterest: [point] });
  const once = ['single-shot', 'manual'].find((mode) => focusMode.includes(mode));
  if (!once) return false;
  await applySettings(track, { focusMode: once });
  if (focusMode.includes('continuous')) {
    window.setTimeout(
      () => void applySettings(track, { focusMode: 'continuous' }),
      once === 'manual' ? 100 : RESUME_AFTER_MS,
    );
  }
  return true;
}

/** Warum es kein Kamerabild gibt. Jeder Grund braucht eine andere Lösung. */
export type CameraProblem = 'gesperrt' | 'besetzt' | 'fehlt' | 'unsicher';

export function problemOf(error: unknown): CameraProblem {
  if (!('mediaDevices' in navigator)) return 'unsicher';
  switch (error instanceof DOMException ? error.name : '') {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'gesperrt';
    case 'NotReadableError':
    case 'AbortError':
      return 'besetzt';
    default:
      return 'fehlt';
  }
}

/**
 * Webcams von Laptops haben meist einen festen Fokus für den Abstand zum Gesicht. Ein Strichcode
 * wird damit erst ab etwa 45 cm lesbar, siehe docs/scanner.md.
 */
export function hasFixedFocus(track: MediaStreamTrack): boolean {
  const { focusMode = [] } = capabilitiesOf(track);
  if (focusMode.some((mode) => mode !== 'none' && mode !== 'manual')) return false;
  return track.getSettings().facingMode !== 'environment' && !BACK.test(track.label);
}

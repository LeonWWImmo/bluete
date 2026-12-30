import { describe, expect, it, vi } from 'vitest';
import { focusOn, hasFixedFocus, prepareTrack, problemOf, sortRearCameras } from './camera';

const labels = (...names: string[]) =>
  sortRearCameras(names.map((label) => ({ label }))).map(({ label }) => label);

function fakeTrack(capabilities: object, label = 'camera 0, facing back') {
  const applyConstraints = vi.fn(async () => undefined);
  const track = { label, getCapabilities: () => capabilities, applyConstraints };
  const applied = () =>
    applyConstraints.mock.calls.map(
      ([constraints]: unknown[]) => (constraints as { advanced: object[] }).advanced[0],
    );
  return { track: track as unknown as MediaStreamTrack, applied };
}

describe('Kamerawahl', () => {
  it('nimmt auf dem iPhone die Kamera, die aus der Nähe die Linse wechselt', () => {
    expect(
      labels(
        'Rückseitige Ultra-Weitwinkelkamera',
        'Rückkamera',
        'Frontkamera',
        'Rückseitige Dreifachkamera',
      )[0],
    ).toBe('Rückseitige Dreifachkamera');
    expect(labels('Front Camera', 'Back Ultra Wide Camera', 'Back Camera')).toEqual([
      'Back Camera',
      'Back Ultra Wide Camera',
    ]);
  });

  it('nimmt auf Android die Hauptkamera', () => {
    expect(
      labels('camera2 2, facing back', 'camera2 1, facing front', 'camera2 0, facing back')[0],
    ).toBe('camera2 0, facing back');
  });
});

describe('Scharfstellen', () => {
  it('schaltet beim Scannen Autofokus und Zoom ein', async () => {
    const { track, applied } = fakeTrack({
      focusMode: ['continuous', 'manual'],
      zoom: { min: 1, max: 8 },
    });
    await prepareTrack(track, true);
    expect(applied()).toEqual([{ focusMode: 'continuous' }, { zoom: 1.8 }]);
  });

  it('zeigt auf einer Kombi-Kamera beim Fotografieren das gewohnte Bild', async () => {
    const { track, applied } = fakeTrack({ zoom: { min: 1, max: 10 } }, 'Back Triple Camera');
    await prepareTrack(track, false);
    expect(applied()).toEqual([{ zoom: 2 }]);
  });

  it('verlangt nichts, was die Kamera nicht kann', async () => {
    const { track, applied } = fakeTrack({});
    await prepareTrack(track, true);
    expect(await focusOn(track, { x: 0.5, y: 0.5 })).toBe(false);
    expect(applied()).toEqual([]);
  });
});

describe('Webcam am Computer', () => {
  const track = (label: string, facingMode?: string, focusMode?: string[]) =>
    ({
      label,
      getSettings: () => ({ facingMode }),
      getCapabilities: () => ({ focusMode }),
    }) as unknown as MediaStreamTrack;

  it('erkennt Kameras, die nahe Codes nicht scharf stellen', () => {
    expect(hasFixedFocus(track('Integrated Webcam'))).toBe(true);
    expect(hasFixedFocus(track('FHD User Facing', 'user', ['none']))).toBe(true);
    expect(hasFixedFocus(track('Webcam mit Autofokus', undefined, ['continuous']))).toBe(false);
    expect(hasFixedFocus(track('Rückkamera', 'environment'))).toBe(false);
  });

  it('unterscheidet, warum die Kamera nicht startet', () => {
    vi.stubGlobal('navigator', { mediaDevices: {} });
    expect(problemOf(new DOMException('', 'NotAllowedError'))).toBe('gesperrt');
    expect(problemOf(new DOMException('', 'NotReadableError'))).toBe('besetzt');
    expect(problemOf(new DOMException('', 'NotFoundError'))).toBe('fehlt');
    vi.stubGlobal('navigator', {});
    expect(problemOf(new TypeError())).toBe('unsicher');
    vi.unstubAllGlobals();
  });
});

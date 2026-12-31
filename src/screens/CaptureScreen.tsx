import { lazy, Suspense, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import type { Product } from '../domain/products';
import { isStorageFull } from '../data/errors';
import { grabFrame, useCamera } from '../hooks/useCamera';
import { useCodeScanner } from '../hooks/useCodeScanner';
import { goBack, hrefFor, redirect } from '../router';
import type { CodeResult } from '../services/barcode';
import type { CameraProblem } from '../services/camera';
import { capturePhoto, saveCodeForLater } from '../services/capture';
import { lookupProduct } from '../services/products';
import { Segments } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { CodeForm } from './capture/CodeForm';
import { ProductForm, type ProductStart } from './capture/ProductForm';
import { ProductSheet } from './capture/ProductSheet';

/** Nur in der Entwicklung: Testbilder zum Antippen, im fertigen Build nicht enthalten. */
const TestPhotos = import.meta.env.DEV ? lazy(() => import('../dev/TestPhotos')) : null;

type Mode = 'foto' | 'code';
type Scan =
  | { state: 'scanning' }
  | { state: 'searching' }
  | { state: 'found'; product: Product }
  | { state: 'editing'; start: ProductStart }
  | { state: 'offline'; code: string }
  | { state: 'other' };

const PROBLEMS: Record<CameraProblem, readonly [title: string, help: string]> = {
  gesperrt: [
    'Die Kamera ist gesperrt',
    'Erlaube sie beim Symbol links neben der Adresse oder in den Einstellungen des Handys.',
  ],
  besetzt: [
    'Die Kamera ist besetzt',
    'Ein anderes Programm benutzt sie gerade. Schliess es und versuch es nochmals.',
  ],
  fehlt: ['Keine Kamera gefunden', 'Du kannst ein vorhandenes Bild wählen.'],
  unsicher: [
    'Der Browser gibt die Kamera nicht frei',
    'Sie geht nur über eine sichere Adresse, die mit https beginnt.',
  ],
};

const SCANNER_FAILED = 'Der Scanner startet nicht. Tippe die Nummer ein.';

export function CaptureScreen() {
  const [mode, setMode] = useState<Mode>('foto');
  const [scan, setScan] = useState<Scan>({ state: 'scanning' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number; key: number } | null>(null);
  const isCode = mode === 'code';
  const camera = useCamera(isCode);
  const { videoRef } = camera;
  const isReady = camera.state === 'ready';
  const problem =
    camera.state === 'ready' || camera.state === 'starting' ? null : PROBLEMS[camera.state];
  const isWorking = useRef(false);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraAppRef = useRef<HTMLInputElement>(null);

  const findProduct = async (code: string) => {
    setError('');
    setScan({ state: 'searching' });
    const lookup = await lookupProduct(code);
    if (lookup.state === 'found') setScan({ state: 'found', product: lookup.product });
    else if (lookup.state === 'offline') setScan({ state: 'offline', code });
    else {
      const start = lookup.state === 'incomplete' ? lookup.draft : { code };
      setScan({ state: 'editing', start });
    }
  };

  const handleResult = (result: CodeResult) => {
    if (result.state === 'product') void findProduct(result.code);
    else setScan({ state: 'other' });
  };

  const isSlow = useCodeScanner(videoRef, isCode && isReady && scan.state === 'scanning', {
    onResult: handleResult,
    onError: () => setError(SCANNER_FAILED),
  });

  const handleImage = async (source: Blob | (() => Promise<Blob>)) => {
    // Der Zustand kommt erst nach dem nächsten Zeichnen an, ein Doppeltipp ist schneller.
    if (isWorking.current) return;
    isWorking.current = true;
    setError('');
    setBusy(true);
    try {
      const image = source instanceof Blob ? source : await source();
      if (!isCode) {
        const meal = await capturePhoto(image);
        redirect('mahlzeit', meal.id);
        return;
      }
      const { readCodeFromPhoto } = await import('../services/barcode');
      const result = await readCodeFromPhoto(image);
      if (result) handleResult(result);
      else setError('Auf dem Bild ist kein Code zu erkennen. Fotografiere ihn gerade und ganz.');
    } catch (reason) {
      setError(
        isStorageFull(reason)
          ? 'Das Handy hat keinen freien Speicher mehr. Schaffe Platz und versuche es nochmals.'
          : 'Dieses Bild lässt sich nicht öffnen.',
      );
    } finally {
      isWorking.current = false;
      setBusy(false);
    }
  };

  const takePhoto = async () => {
    const video = videoRef.current;
    if (video) await handleImage(() => grabFrame(video));
  };

  const pickFile = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (file) void handleImage(file);
  };

  const focusAt = (event: PointerEvent<HTMLVideoElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const point = { x: event.clientX - box.left, y: event.clientY - box.top };
    setFocusPoint({ ...point, key: event.timeStamp });
    void camera.focus({ x: point.x / box.width, y: point.y / box.height });
  };

  const keepCode = async (code: string) => {
    const meal = await saveCodeForLater(code);
    redirect('mahlzeit', meal.id);
  };

  const resumeScan = () => setScan({ state: 'scanning' });

  const hint = () => {
    if (busy) return 'Bild wird gelesen …';
    if (scan.state === 'searching') return 'Wird gesucht …';
    if (!isReady) return 'Fotografiere den Code oder tippe die Nummer ein.';
    if (camera.isFixedFocus) {
      return isSlow
        ? 'Nichts gefunden. Webcams sehen nahe Codes unscharf: Nimm das Handy oder tippe die Nummer ein.'
        : 'Diese Kamera stellt nahe Dinge nicht scharf. Halte den Code etwa 45 cm entfernt.';
    }
    return isSlow
      ? 'Unscharf? Geh etwa 20 cm weg und tippe ins Bild. Oder nimm den Knopf unten.'
      : 'Halte den Code quer ins Bild, etwa 20 cm entfernt.';
  };

  return (
    <main className="screen capture">
      <h1 className="visually-hidden">Essen aufnehmen</h1>
      <div className="viewfinder">
        <video
          ref={videoRef}
          playsInline
          muted
          hidden={!isReady}
          // Nach vorne gerichtet zielt man wie im Spiegel.
          data-mirrored={camera.isFixedFocus || undefined}
          onPointerDown={focusAt}
        />
        {problem && (
          <div className="camera-problem">
            <p>
              <b>{problem[0]}</b>
              {problem[1]}
            </p>
            <button type="button" className="button" onClick={camera.restart}>
              Nochmals versuchen
            </button>
          </div>
        )}
        {isCode && isReady && <span className="scan-frame" />}
        {focusPoint && isReady && (
          <span
            key={focusPoint.key}
            className="focus-ring"
            style={{ left: focusPoint.x, top: focusPoint.y }}
          />
        )}
        <button type="button" className="round-button" aria-label="Zurück" onClick={goBack}>
          <Icon name="back" />
        </button>
        {isReady && (
          <div className="camera-tools">
            {camera.toggleTorch && (
              <button
                type="button"
                className="round-button"
                aria-label="Licht"
                aria-pressed={camera.torch}
                onClick={() => void camera.toggleTorch?.()}
              >
                <Icon name="light" />
              </button>
            )}
            {camera.switchCamera && (
              <button
                type="button"
                className="round-button"
                aria-label="Andere Kamera"
                onClick={camera.switchCamera}
              >
                <Icon name="switch" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="capture-panel">
        <Segments
          label="Art der Aufnahme"
          options={[
            ['foto', 'Foto'],
            ['code', 'Code'],
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setError('');
            resumeScan();
          }}
        />
        {isCode && (
          <>
            <p className="hint scan-hint" role="status">
              {hint()}
            </p>
            <CodeForm onCode={(code) => void findProduct(code)} />
          </>
        )}
        <div className="capture-actions">
          <button
            type="button"
            className="capture-side"
            disabled={busy}
            onClick={() => galleryRef.current?.click()}
          >
            <Icon name="image" size={26} />
            Galerie
          </button>
          {isCode ? (
            // Die Kamera-App des Handys stellt immer scharf, auch wenn der Browser es nicht kann.
            <button
              type="button"
              className="button quiet scan-photo"
              disabled={busy}
              onClick={() => cameraAppRef.current?.click()}
            >
              Code fotografieren
            </button>
          ) : (
            <button
              type="button"
              className="shutter"
              aria-label="Foto aufnehmen"
              disabled={!isReady || busy}
              onClick={() => void takePhoto()}
            />
          )}
          <a className="capture-side" href={hrefFor('suchen')}>
            <Icon name="search" size={26} />
            Suchen
          </a>
        </div>
        <p className="error" role="alert">
          {error}
        </p>
        <input ref={galleryRef} type="file" accept="image/*" hidden onChange={pickFile} />
        <input
          ref={cameraAppRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={pickFile}
        />
        {TestPhotos && (
          <Suspense>
            <TestPhotos kind={mode} onPick={(photo) => void handleImage(photo)} />
          </Suspense>
        )}
      </div>

      {scan.state === 'found' && (
        <ProductSheet
          product={scan.product}
          onEdit={() => setScan({ state: 'editing', start: scan.product })}
          onClose={resumeScan}
        />
      )}
      {scan.state === 'editing' && (
        <ProductForm
          start={scan.start}
          onSaved={(product) => setScan({ state: 'found', product })}
          onClose={resumeScan}
        />
      )}
      {scan.state === 'other' && (
        <Sheet label="Keine Produktnummer" onClose={resumeScan}>
          <h2>Keine Produktnummer</h2>
          <p className="hint">
            Dieser Code führt nur auf eine Webseite. Scan den Strichcode mit der Nummer darunter, er
            ist meistens hinten auf der Packung.
          </p>
          <button type="button" className="button" onClick={resumeScan}>
            Nochmals scannen
          </button>
        </Sheet>
      )}
      {scan.state === 'offline' && (
        <Sheet label="Kein Netz" onClose={resumeScan}>
          <h2>Kein Netz</h2>
          <p className="hint">Ich merke mir den Code und schlage das Produkt später nach.</p>
          <button type="button" className="button" onClick={() => void keepCode(scan.code)}>
            Code merken
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setScan({ state: 'editing', start: { code: scan.code } })}
          >
            Selbst erfassen
          </button>
          <button type="button" className="text-button" onClick={resumeScan}>
            Abbrechen
          </button>
        </Sheet>
      )}
    </main>
  );
}

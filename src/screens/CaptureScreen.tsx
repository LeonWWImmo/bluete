import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createMeal } from '../data/repository';
import type { Product } from '../data/db';
import { sumItems, type MealItem } from '../domain/meals';
import { NUTRIENTS } from '../domain/nutrients';
import { grabFrame, useCamera } from '../hooks/useCamera';
import { goBack, hrefFor, redirect } from '../router';
import { capturePhoto, saveCodeForLater } from '../services/capture';
import { isProductCode, lookupProduct, productToItem } from '../services/products';
import { GramsInput, Segments } from '../ui/controls';
import { formatNumber } from '../ui/format';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';

/** Nur in der Entwicklung: Testfotos zum Antippen, im fertigen Build nicht enthalten. */
const TestPhotos = import.meta.env.DEV ? lazy(() => import('../dev/TestPhotos')) : null;

type Mode = 'foto' | 'code';
type Scan =
  | { state: 'scanning' }
  | { state: 'searching' }
  | { state: 'found'; product: Product }
  | { state: 'unknown' }
  | { state: 'offline'; code: string };

const SCAN_INTERVAL_MS = 250;

function ProductSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const [item, setItem] = useState<MealItem>(() => productToItem(product));
  const hasMicronutrients = NUTRIENTS.some(({ key }) => product.per100[key] !== null);
  const save = async () => {
    const meal = await createMeal({ title: product.name, items: [item], status: 'ready' });
    redirect('mahlzeit', meal.id);
  };
  return (
    <Sheet label={product.name} onClose={onClose}>
      <h2>{product.name}</h2>
      <GramsInput grams={item.grams} onChange={(grams) => setItem({ ...item, grams })} />
      <p className="hint">
        {formatNumber(sumItems([item]).kcal)} kcal
        {!hasMicronutrients &&
          '. Vitamine und Mineralstoffe sind bei diesem Produkt nicht erfasst.'}
      </p>
      <button type="button" className="button" onClick={() => void save()}>
        Eintragen
      </button>
    </Sheet>
  );
}

function CodeForm({ onCode }: { onCode: (code: string) => void }) {
  const [code, setCode] = useState('');
  return (
    <form
      className="code-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (isProductCode(code)) onCode(code);
      }}
    >
      <input
        inputMode="numeric"
        placeholder="Nummer eintippen"
        aria-label="Nummer unter dem Strichcode"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
      />
      <button type="submit" className="button" disabled={!isProductCode(code)}>
        Suchen
      </button>
    </form>
  );
}

export function CaptureScreen() {
  const [mode, setMode] = useState<Mode>('foto');
  const [scan, setScan] = useState<Scan>({ state: 'scanning' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { videoRef, state: camera } = useCamera();
  const fileRef = useRef<HTMLInputElement>(null);
  const isScanning = mode === 'code' && camera === 'ready' && scan.state === 'scanning';

  const findProduct = async (code: string) => {
    setError('');
    setScan({ state: 'searching' });
    const lookup = await lookupProduct(code);
    if (lookup.state === 'found') setScan({ state: 'found', product: lookup.product });
    else setScan(lookup.state === 'offline' ? { state: 'offline', code } : { state: 'unknown' });
  };

  useEffect(() => {
    if (!isScanning) return;
    let active = true;
    let timer: number | undefined;
    const tick = async () => {
      const { detectProductCode } = await import('../services/barcode');
      const code = videoRef.current ? await detectProductCode(videoRef.current) : null;
      if (!active) return;
      if (code) void findProduct(code);
      else timer = window.setTimeout(() => void run(), SCAN_INTERVAL_MS);
    };
    const run = () =>
      tick().catch(() => {
        if (active) setError('Der Scanner startet nicht. Tippe die Nummer ein.');
      });
    void run();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isScanning, videoRef]);

  const handleImage = async (image: Blob) => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'foto') {
        const meal = await capturePhoto(image);
        redirect('mahlzeit', meal.id);
        return;
      }
      const { detectProductCode } = await import('../services/barcode');
      const code = await detectProductCode(image);
      if (code) await findProduct(code);
      else setError('Auf dem Bild ist kein Strichcode zu erkennen.');
    } catch {
      setError('Dieses Bild lässt sich nicht öffnen.');
    } finally {
      setBusy(false);
    }
  };

  const takePhoto = async () => {
    if (videoRef.current) await handleImage(await grabFrame(videoRef.current));
  };

  const pickFile = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (file) void handleImage(file);
  };

  const keepCode = async (code: string) => {
    const meal = await saveCodeForLater(code);
    redirect('mahlzeit', meal.id);
  };

  const resumeScan = () => setScan({ state: 'scanning' });

  return (
    <main className="screen capture">
      <h1 className="visually-hidden">Essen aufnehmen</h1>
      <div className="viewfinder">
        <video ref={videoRef} playsInline muted hidden={camera !== 'ready'} />
        {camera === 'unavailable' && (
          <p>
            Keine Kamera verfügbar.
            <br />
            Du kannst ein vorhandenes Bild wählen.
          </p>
        )}
        {mode === 'code' && camera === 'ready' && <span className="scan-frame" />}
        <button type="button" className="round-button" aria-label="Zurück" onClick={goBack}>
          <Icon name="back" />
        </button>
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
        {mode === 'code' && <CodeForm onCode={(code) => void findProduct(code)} />}
        <div className="capture-actions">
          <button
            type="button"
            className="capture-side"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="image" size={26} />
            Galerie
          </button>
          {mode === 'foto' ? (
            <button
              type="button"
              className="shutter"
              aria-label="Foto aufnehmen"
              disabled={camera !== 'ready' || busy}
              onClick={() => void takePhoto()}
            />
          ) : (
            <p className="hint">
              {scan.state === 'searching'
                ? 'Wird gesucht …'
                : 'Strichcode oder QR-Code ins Bild halten'}
            </p>
          )}
          <a className="capture-side" href={hrefFor('suchen')}>
            <Icon name="search" size={26} />
            Suchen
          </a>
        </div>
        <p className="error" role="status">
          {error}
        </p>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        {TestPhotos && mode === 'foto' && (
          <Suspense>
            <TestPhotos onPick={(photo) => void handleImage(photo)} />
          </Suspense>
        )}
      </div>

      {scan.state === 'found' && <ProductSheet product={scan.product} onClose={resumeScan} />}
      {scan.state === 'unknown' && (
        <Sheet label="Produkt nicht gefunden" onClose={resumeScan}>
          <h2>Produkt nicht gefunden</h2>
          <p className="hint">
            Such ein ähnliches Lebensmittel, die Nährwerte sind oft fast gleich.
          </p>
          <a className="button" href={hrefFor('suchen')}>
            Ähnliches suchen
          </a>
          <button type="button" className="text-button" onClick={resumeScan}>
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
          <button type="button" className="text-button" onClick={resumeScan}>
            Abbrechen
          </button>
        </Sheet>
      )}
    </main>
  );
}

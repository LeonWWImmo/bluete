import { useRef, useState } from 'react';
import type { TextLine } from '../domain/recipeText';
import { formatPercent } from './format';
import { Icon } from './Icon';

interface TextScanProps {
  label: string;
  onRead: (lines: TextLine[], images: readonly File[]) => void;
}

/** Wählt Bilder und liest ihren Text, ganz auf dem Gerät. */
export function TextScan({ label, onRead }: TextScanProps) {
  const input = useRef<HTMLInputElement>(null);
  const [share, setShare] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const read = async (images: readonly File[]) => {
    if (images.length === 0) return;
    setFailed(false);
    setShare(0);
    try {
      const { readText } = await import('../services/ocr');
      onRead(await readText(images, setShare), images);
    } catch {
      setFailed(true);
    } finally {
      setShare(null);
    }
  };

  return (
    <div className="text-scan">
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label={label}
        onChange={(event) => {
          void read([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
      {share === null ? (
        <button type="button" className="button" onClick={() => input.current?.click()}>
          <span>
            <Icon name="image" />
            {label}
          </span>
        </button>
      ) : (
        <div role="status" className="installer">
          <progress value={share} aria-label="Fortschritt" />
          {share === 0 ? 'Texterkennung startet' : `${formatPercent(share)} gelesen`}
        </div>
      )}
      {failed && (
        <p className="error" role="alert">
          Das Lesen hat nicht geklappt. Beim ersten Mal braucht es Netz, danach geht es ohne.
        </p>
      )}
    </div>
  );
}

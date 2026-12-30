import { useRef, useState, type ChangeEvent } from 'react';
import { exportBackup, importBackup } from '../../data/backup';
import { dayKey } from '../../domain/days';

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function BackupSection() {
  const [message, setMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const save = async () => download(await exportBackup(), `bluete-${dayKey(new Date())}.json`);

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (!file) return;
    try {
      const count = await importBackup(await file.text());
      setMessage(
        count === 0
          ? 'Es war schon alles da.'
          : `${count} ${count === 1 ? 'Eintrag' : 'Einträge'} ergänzt.`,
      );
    } catch {
      setMessage('Diese Datei ist keine Sicherung aus dieser App.');
    }
  };

  return (
    <section className="settings">
      <h2>Sicherung</h2>
      <p>Deine Daten liegen nur auf diesem Gerät. Die Sicherung enthält alles ausser den Fotos.</p>
      <div className="button-row">
        <button type="button" className="button" onClick={() => void save()}>
          Sichern
        </button>
        <button type="button" className="button quiet" onClick={() => fileRef.current?.click()}>
          Einspielen
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Sicherung wählen"
        onChange={(event) => void restore(event)}
      />
      <p role="status">{message}</p>
    </section>
  );
}

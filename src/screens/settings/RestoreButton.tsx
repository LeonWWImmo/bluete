import { useRef, useState, type ChangeEvent } from 'react';

/** Wählt eine Sicherung aus und spielt sie ein. */
export function RestoreButton({ label }: { label: string }) {
  const [message, setMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    if (!file) return;
    setIsBusy(true);
    setMessage('Wird eingespielt');
    // Erst jetzt laden, die Prüfregeln würden sonst jeden Start der App bremsen.
    const { importBackup, IncompleteBackupError, isForeignFile } =
      await import('../../data/backup');
    try {
      const count = await importBackup(file);
      void import('../../services/products').then(({ enrichHistoryAgain }) => enrichHistoryAgain());
      setMessage(
        count === 0
          ? 'Es war schon alles da.'
          : `${count} ${count === 1 ? 'Eintrag' : 'Einträge'} ergänzt.`,
      );
    } catch (error) {
      setMessage(
        error instanceof IncompleteBackupError
          ? 'Die Datei ist unvollständig. Übertrage sie nochmals.'
          : isForeignFile(error)
            ? 'Diese Datei ist keine Sicherung aus dieser App.'
            : 'Einspielen abgebrochen, die Datei ist in Ordnung. Prüfe, ob das Handy genug freien Speicher hat, und versuche es nochmals.',
      );
    } finally {
      setIsBusy(false);
      // Erst jetzt leeren: Safari gibt die Datei sonst frei, bevor sie gelesen ist.
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <button
        type="button"
        className="button quiet"
        disabled={isBusy}
        onClick={() => fileRef.current?.click()}
      >
        {label}
      </button>
      {/* Ohne "accept": Das iPhone würde die eigene Dateiendung sonst ausgrauen. */}
      <input
        ref={fileRef}
        type="file"
        hidden
        aria-label="Sicherung wählen"
        onChange={(event) => void restore(event)}
      />
      <p role="status">{message}</p>
    </>
  );
}

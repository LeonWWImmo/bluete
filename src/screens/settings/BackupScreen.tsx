import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { backupStatus } from '../../data/backupStatus';
import { db } from '../../data/db';
import { formatDate } from '../../domain/days';
import { canShareFile, createBackupFile, handOver, keepStorage } from '../../services/backupFile';
import { isInstalled } from '../../services/install';
import { BackButton } from '../../ui/controls';
import { formatMeasured } from '../../ui/format';
import { RestoreButton } from './RestoreButton';
import { MoreInfo } from '../../ui/MoreInfo';

const BYTES_PER_MB = 1_000_000;

function StorageState() {
  const [isKept, setIsKept] = useState<boolean | null>(null);
  const counts = useLiveQuery(async () => ({
    meals: await db.meals.count(),
    photos: await db.photos.count(),
  }));
  useEffect(() => {
    let active = true;
    void keepStorage().then((kept) => {
      if (active) setIsKept(kept);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <section className="settings">
      <h2>Auf diesem Gerät</h2>
      <p>
        {counts && (
          <>
            {counts.meals} {counts.meals === 1 ? 'Mahlzeit' : 'Mahlzeiten'} und {counts.photos}{' '}
            {counts.photos === 1 ? 'Foto' : 'Fotos'}.{' '}
          </>
        )}
      </p>
      {isKept !== null && (
        <p>
          <b>
            {isKept ? 'Vor dem Aufräumen geschützt.' : 'Noch nicht vor dem Aufräumen geschützt.'}
          </b>{' '}
          {isKept
            ? 'Lösch weder die App noch die Browserdaten, sonst sind sie weg.'
            : isInstalled()
              ? 'Wird der Speicher knapp, könnte das Handy sie löschen. Sichere darum regelmässig.'
              : 'Leg die App auf den Startbildschirm und öffne sie von dort. Im Browser kann das Handy die Daten sonst löschen.'}
        </p>
      )}
    </section>
  );
}

function SaveSection() {
  const status = useLiveQuery(() => backupStatus());
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const deliver = async (ready: File) => {
    const result = await handOver(ready);
    setFile(result === 'saved' ? null : ready);
    const size = `${formatMeasured(Math.max(0.1, Math.round(ready.size / BYTES_PER_MB / 0.1) * 0.1))} MB`;
    setMessage(
      result === 'saved'
        ? canShareFile(ready)
          ? `Gesichert, ${size}.`
          : `Gesichert, ${size}. Die Datei liegt bei deinen Downloads.`
        : result === 'blocked'
          ? `Die Datei ist bereit, ${size}.`
          : 'Noch nicht gesichert.',
    );
  };
  const save = async () => {
    setIsBusy(true);
    setMessage('Wird vorbereitet');
    try {
      await deliver(file ?? (await createBackupFile()));
    } catch {
      setMessage('Sichern hat nicht geklappt. Prüfe, ob das Handy genug freien Speicher hat.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="settings">
      <h2>Sichern</h2>
      <p>Leg die Datei ausserhalb des Handys ab. Sie ist nicht verschlüsselt.</p>
      {status && (
        <p>
          <b>
            {status.last === null
              ? 'Noch nie gesichert.'
              : `Zuletzt gesichert am ${formatDate(new Date(status.last))}.`}
          </b>
        </p>
      )}
      <button type="button" className="button" disabled={isBusy} onClick={() => void save()}>
        {file ? 'Datei speichern' : 'Jetzt sichern'}
      </button>
      <p role="status">{message}</p>
    </section>
  );
}

/** Wo die Daten liegen, wie man sie sichert und auf ein neues Handy bringt. */
export function BackupScreen() {
  return (
    <main className="screen needs detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Deine Daten</h1>
      <StorageState />
      <SaveSection />
      <section className="settings">
        <h2>Neues Handy</h2>
        <RestoreButton label="Sicherung einspielen" />
      </section>
      <MoreInfo
        notes={[
          {
            title: 'Was in der Sicherung steckt',
            text: 'Eine Datei mit allem: Mahlzeiten, Fotos, Rezepte, Blutwerte, Zyklus und Profil. Gut aufgehoben ist sie zum Beispiel in iCloud oder Google Drive.',
          },
          {
            title: 'Wo deine Daten liegen',
            text: 'Alles liegt nur auf diesem Gerät, nichts davon geht ins Internet. Beim Einspielen bleiben vorhandene Einträge erhalten, nichts wird doppelt.',
          },
        ]}
      >
        <section>
          <h3>So geht der Umzug</h3>
          <ol className="steps">
            <li>Auf dem alten Handy sichern und die Datei an dich selbst schicken oder ablegen.</li>
            <li>Auf dem neuen Handy die App öffnen und «Sicherung einspielen» wählen.</li>
            <li>Prüfen, ob alles da ist. Erst dann das alte Handy löschen.</li>
          </ol>
        </section>
      </MoreInfo>
    </main>
  );
}

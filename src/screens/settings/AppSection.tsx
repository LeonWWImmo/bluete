import { useState } from 'react';
import { applyUpdate, checkForUpdate, useUpdateReady } from '../../services/updates';
import { InstallCard } from '../../ui/InstallCard';

const REPOSITORY = 'https://github.com/LeonWWImmo/bluete';

export function AppSection() {
  const isReady = useUpdateReady();
  const [message, setMessage] = useState('');
  const check = async () => {
    setMessage('Wird geprüft');
    const isChecked = await checkForUpdate();
    setMessage(
      isChecked ? 'Neue Versionen laden im Hintergrund.' : 'Gerade nicht möglich. Hast du Netz?',
    );
  };
  return (
    <section className="settings">
      <h2>App</h2>
      <InstallCard />
      <p>
        Version {__APP_VERSION__}. Sie aktualisiert sich von selbst, deine Einträge bleiben dabei
        erhalten.{' '}
        <a className="link" href={`${REPOSITORY}/blob/main/CHANGELOG.md`}>
          Was ist neu
        </a>
      </p>
      {isReady ? (
        <button type="button" className="button" onClick={() => void applyUpdate()}>
          Neue Version laden
        </button>
      ) : (
        <button type="button" className="button quiet" onClick={() => void check()}>
          Nach Update suchen
        </button>
      )}
      <p role="status">{isReady ? 'Eine neue Version ist bereit.' : message}</p>
    </section>
  );
}

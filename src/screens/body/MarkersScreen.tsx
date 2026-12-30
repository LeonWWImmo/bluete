import { useLiveQuery } from 'dexie-react-hooks';
import { allBloodValues } from '../../data/repository';
import { findMarker, groupsFor } from '../../domain/bloodMarkers';
import { hasSickleCellDisease } from '../../domain/conditions';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor } from '../../router';
import { BackButton } from '../../ui/controls';
import { DropAlert } from './DropAlert';
import { MarkerRow } from './MarkerRow';

/** Alle Blutwerte, gruppiert wie auf einem Befund. */
export function MarkersScreen() {
  const { person } = usePerson();
  const values = useLiveQuery(allBloodValues);
  if (!values) return <main className="screen body detail" />;
  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Blutbild und Blutwerte</h1>
      <p>
        {hasSickleCellDisease(person.conditions ?? {})
          ? 'Eingeordnet für Sichelzellkrankheit. Am meisten sagt der Vergleich mit deinen früheren Werten.'
          : 'Fotografiere deinen Befund oder trag die Werte ein.'}
      </p>
      <DropAlert values={values} />
      <a className="button marker-add" href={hrefFor('befund')}>
        Befund erfassen
      </a>
      {groupsFor(person).map(([label, ids]) => (
        <section key={label} className="body-section">
          <h2>{label}</h2>
          {ids.map((id) => {
            const marker = findMarker(id);
            return marker && <MarkerRow key={id} marker={marker} values={values} person={person} />;
          })}
        </section>
      ))}
    </main>
  );
}

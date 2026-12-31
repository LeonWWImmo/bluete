import { useLiveQuery } from 'dexie-react-hooks';
import { allBloodValues } from '../../data/repository';
import { findMarker, groupsFor } from '../../domain/bloodMarkers';
import { hasSickleCellDisease } from '../../domain/conditions';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor } from '../../router';
import { Loading } from '../../ui/Loading';
import { BackButton } from '../../ui/controls';
import { DropAlert } from './DropAlert';
import { MarkerRow } from './MarkerRow';
import { MoreInfo } from '../../ui/MoreInfo';

/** Alle Blutwerte, gruppiert wie auf einem Befund. */
export function MarkersScreen() {
  const { person } = usePerson();
  const values = useLiveQuery(allBloodValues);
  if (!values) return <Loading className="screen body detail" />;
  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Blutbild und Blutwerte</h1>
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
      <MoreInfo
        notes={[
          {
            title: 'So kommen die Werte in die App',
            text: 'Fotografiere deinen Befund oder tippe auf einen Wert und trag ihn ein.',
          },
          {
            title: 'Wie die App einordnet',
            text: hasSickleCellDisease(person.conditions ?? {})
              ? 'Eingeordnet für Sichelzellkrankheit. Am meisten sagt der Vergleich mit deinen früheren Werten.'
              : 'Nach Leitlinien oder nach dem Bereich, der auf deinem Befund steht. Das ersetzt kein Gespräch in der Praxis.',
          },
        ]}
      />
    </main>
  );
}

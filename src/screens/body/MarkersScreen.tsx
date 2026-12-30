import { useLiveQuery } from 'dexie-react-hooks';
import { allBloodValues } from '../../data/repository';
import { findMarker, MARKER_GROUPS, type Person } from '../../domain/bloodMarkers';
import { BackButton } from '../../ui/controls';
import { latestByMarker, MarkerRow } from './MarkerRow';

/** Liste aller Blutwerte, um einen ganzen Befund zügig einzutragen. */
export function MarkersScreen({ person }: { person: Person }) {
  const values = useLiveQuery(allBloodValues);
  if (!values) return <main className="screen body detail" />;
  const latest = latestByMarker(values);
  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Blutwerte</h1>
      {MARKER_GROUPS.map(([label, ids]) => (
        <section key={label} className="body-section">
          <h2>{label}</h2>
          {ids.map((id) => {
            const marker = findMarker(id);
            return (
              marker && (
                <MarkerRow key={id} marker={marker} latest={latest.get(id)} person={person} />
              )
            );
          })}
        </section>
      ))}
    </main>
  );
}

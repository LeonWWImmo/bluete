import { useLiveQuery } from 'dexie-react-hooks';
import { allBloodValues } from '../../data/repository';
import { findMarker, type Person } from '../../domain/bloodMarkers';
import { checkValue } from '../../domain/health';
import type { NutrientTotals } from '../../domain/nutrients';
import type { Theme } from '../../domain/themes';
import { useAverage } from '../../hooks/useAverage';
import { Blossom } from '../../ui/Blossom';
import { BackButton } from '../../ui/controls';
import { CheckList, summarize } from './CheckList';
import { latestByMarker, MarkerRow } from './MarkerRow';

interface ThemeScreenProps {
  theme: Theme;
  targets: NutrientTotals;
  person: Person;
}

export function ThemeScreen({ theme, targets, person }: ThemeScreenProps) {
  const average = useAverage(targets);
  const values = useLiveQuery(allBloodValues);
  if (average === undefined || !values) return <main className="screen body detail" />;
  const checks = average && theme.roles.map(([key]) => checkValue(key, average, targets));
  const latest = latestByMarker(values);
  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <div className="theme-head">
        <div>
          <h1>{theme.label}</h1>
          {checks && <b>{summarize(checks)}</b>}
        </div>
        {checks && <Blossom checks={checks} size={104} />}
      </div>
      <p>{theme.intro}</p>

      <section className="body-section">
        <h2>Aus deinem Essen</h2>
        <CheckList entries={theme.roles} average={average} targets={targets} />
      </section>
      <section className="body-section">
        <h2>Was sonst zählt</h2>
        <p>{theme.habit}</p>
        {person.sex === 'w' && person.phase === 'periode' && theme.habitForWomen && (
          <p>{theme.habitForWomen}</p>
        )}
      </section>
      {theme.markers.length > 0 && (
        <section className="body-section">
          <h2>Im Blut messbar</h2>
          {theme.markers.map((id) => {
            const marker = findMarker(id);
            return (
              marker && (
                <MarkerRow key={id} marker={marker} latest={latest.get(id)} person={person} />
              )
            );
          })}
        </section>
      )}
    </main>
  );
}

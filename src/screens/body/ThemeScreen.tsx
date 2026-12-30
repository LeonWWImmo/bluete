import { useLiveQuery } from 'dexie-react-hooks';
import { allBloodValues, changeProfile } from '../../data/repository';
import { findMarker } from '../../domain/bloodMarkers';
import { checkValue } from '../../domain/health';
import { labelsOf, markersOf, type Theme } from '../../domain/themes';
import { useAverage } from '../../hooks/useAverage';
import { usePerson } from '../../hooks/usePerson';
import { Blossom } from '../../ui/Blossom';
import { BackButton } from '../../ui/controls';
import { CheckList, summarize } from './CheckList';
import { MarkerRow } from './MarkerRow';

export function ThemeScreen({ theme }: { theme: Theme }) {
  const { profile, person, targets, rules, hasCycle } = usePerson();
  const average = useAverage(targets);
  const values = useLiveQuery(allBloodValues);
  if (average === undefined || !values) return <main className="screen body detail" />;
  const checks =
    average && theme.roles.map(([key]) => checkValue(key, average, targets, rules.neutral));
  const markers = markersOf(theme, person.sex);
  const isFocus = profile.focus === theme.id;
  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <div className="theme-head">
        <div>
          <h1>{labelsOf(theme, person.sex).label}</h1>
          {checks && <b>{summarize(checks)}</b>}
        </div>
        {checks && <Blossom checks={checks} size={104} />}
      </div>
      <p>{theme.intro}</p>

      <section className="body-section">
        <h2>Aus deinem Essen</h2>
        <CheckList entries={theme.roles} average={average} targets={targets} />
        <button
          type="button"
          className={isFocus ? 'button' : 'button quiet'}
          aria-pressed={isFocus}
          onClick={() => void changeProfile({ focus: isFocus ? undefined : theme.id })}
        >
          {isFocus ? 'Im Fokus deiner Vorschläge' : 'Bei Vorschlägen bevorzugen'}
        </button>
      </section>
      {markers.length > 0 && (
        <section className="body-section">
          <h2>Im Blut gemessen</h2>
          {markers.map((id) => {
            const marker = findMarker(id);
            return marker && <MarkerRow key={id} marker={marker} values={values} person={person} />;
          })}
        </section>
      )}
      <section className="body-section">
        <h2>Was sonst zählt</h2>
        <p>{theme.habit}</p>
        {hasCycle && theme.habitForWomen && <p>{theme.habitForWomen}</p>}
      </section>
    </main>
  );
}

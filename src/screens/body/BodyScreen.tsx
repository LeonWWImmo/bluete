import { useLiveQuery } from 'dexie-react-hooks';
import { allBloodValues } from '../../data/repository';
import { findMarker, type Person } from '../../domain/bloodMarkers';
import { checkValue, type Average } from '../../domain/health';
import type { NutrientTotals } from '../../domain/nutrients';
import { findTheme, THEME_GROUPS, type Theme } from '../../domain/themes';
import { useAverage } from '../../hooks/useAverage';
import { hrefFor } from '../../router';
import { Blossom } from '../../ui/Blossom';
import { Icon } from '../../ui/Icon';
import { summarize } from './CheckList';
import { latestByMarker, MarkerRow } from './MarkerRow';
import { SupplementSection } from './SupplementSection';

interface ThemeRowProps {
  theme: Theme;
  average: Average | null;
  targets: NutrientTotals;
}

function ThemeRow({ theme, average, targets }: ThemeRowProps) {
  const checks = average && theme.roles.map(([key]) => checkValue(key, average, targets));
  return (
    <a className="body-row" href={hrefFor('koerper', theme.id)}>
      {checks && <Blossom checks={checks} size={54} />}
      <span>
        <b>{theme.label}</b>
        {checks ? summarize(checks) : theme.intro}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}

function BloodSection({ person }: { person: Person }) {
  const values = useLiveQuery(allBloodValues);
  if (!values) return null;
  const latest = [...latestByMarker(values).values()];
  return (
    <section className="body-section">
      <h2>Blutwerte</h2>
      {latest.length === 0 && (
        <p>
          Trag die Werte von deinem Laborbefund ein. Du siehst, was sie bedeuten und was dein Essen
          dazu beiträgt.
        </p>
      )}
      {latest.map((value) => {
        const marker = findMarker(value.marker);
        return (
          marker && <MarkerRow key={marker.id} marker={marker} latest={value} person={person} />
        );
      })}
      <a className="button" href={hrefFor('blutwerte')}>
        Blutwerte eintragen
      </a>
    </section>
  );
}

export function BodyScreen({ targets, person }: { targets: NutrientTotals; person: Person }) {
  const average = useAverage(targets);
  if (average === undefined) return <main className="screen body" />;
  return (
    <main className="screen body">
      <header className="screen-header">
        <h1>Körper</h1>
        <a href={hrefFor('bedarf')} className="round-button" aria-label="Dein Bedarf">
          <Icon name="person" />
        </a>
      </header>
      <p className="hint">
        {average
          ? `So versorgt dich dein Essen. Schnitt aus ${average.days === 1 ? 'einem vollständigen Tag' : `${average.days} vollständigen Tagen`}.`
          : 'Sobald ein ganzer Tag eingetragen ist, siehst du hier ab dem nächsten Tag, wie dein Essen dich versorgt.'}
      </p>
      {THEME_GROUPS.map(([label, ids]) => (
        <section key={label} className="body-section">
          <h2>{label}</h2>
          {ids.map((id) => {
            const theme = findTheme(id);
            return theme && <ThemeRow key={id} theme={theme} average={average} targets={targets} />;
          })}
        </section>
      ))}
      <BloodSection person={person} />
      <SupplementSection targets={targets} average={average} isAdult={person.age >= 18} />
      <p className="hint body-note">
        Die App ordnet ein, sie stellt keine Diagnose. Besprich auffällige Werte und Beschwerden mit
        einer Ärztin oder einem Arzt.
      </p>
    </main>
  );
}

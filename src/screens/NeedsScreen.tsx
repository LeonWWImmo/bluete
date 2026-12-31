import { changeProfile } from '../data/profileStore';
import type { Diet } from '../domain/foodGroups';
import { ADULT_AGE, type Profile } from '../domain/needs';
import { useAverage } from '../hooks/useAverage';
import { usePerson } from '../hooks/usePerson';
import { hrefFor } from '../router';
import { BackButton, Segments } from '../ui/controls';
import { SupplementSection } from './body/SupplementSection';
import { AppSection } from './settings/AppSection';
import { OfflineSection } from './settings/OfflineSection';
import { ProfileForm } from './ProfileForm';
import type { Note } from '../domain/conditions';
import { MoreInfo } from '../ui/MoreInfo';

const DIETS: readonly (readonly [Diet, string])[] = [
  ['alles', 'Alles'],
  ['vegetarisch', 'Vegetarisch'],
  ['vegan', 'Vegan'],
];

const changesOf = (before: Profile, after: Profile): Partial<Profile> =>
  Object.fromEntries(
    Object.entries(after).filter(([key, value]) => before[key as keyof Profile] !== value),
  );

const ABOUT: readonly Note[] = [
  {
    title: 'Für wen die Werte gelten',
    text: 'Es sind Richtgrössen für gesunde Menschen, sie ersetzen keine ärztliche Beratung. Für Schwangerschaft und Stillzeit gelten andere Werte. Krankheiten, Unverträglichkeiten, Blutwerte und Gewicht verändern, was für dich richtig ist.',
  },
  {
    title: 'Fotoerkennung',
    text: 'Sie läuft ganz auf deinem Handy: kostenlos, ohne Netz, und kein Foto verlässt das Gerät. Aus jeder Mahlzeit, die du bestätigst, lernt sie dazu. Bildmodell SigLIP\u00a02 von Google, trainiert mit den Fotodatensätzen Food Recognition Benchmark 2022 und Food-101. Texterkennung: Tesseract.',
  },
  {
    title: 'Updates',
    text: 'Die App aktualisiert sich von selbst, deine Einträge bleiben dabei erhalten.',
  },
  {
    title: 'Woher die Nährwerte kommen',
    text: 'Schweizer Nährwertdatenbank V\u00a07.1, Bundesamt für Lebensmittelsicherheit und Veterinärwesen (naehrwertdaten.ch). Ergänzend: Max Rubner-Institut (2025), Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank, Karlsruhe, DOI 10.25826/Data20251217-134202-0 (CC BY 4.0, Auswahl, Namen angepasst). Gerichte wie Ramen oder Poke Bowl sind aus ihren Zutaten berechnet, dein Rezept kann abweichen. Verpackte Produkte: Open Food Facts (ODbL).',
  },
  {
    title: 'Woher der Bedarf kommt',
    text: 'Referenzwerte der DGE/ÖGE, Kalorien nach Mifflin-St Jeor. Salz und gesättigte Fette: WHO. Obergrenzen für Präparate: EFSA. Wochenziele: Schweizer Ernährungsempfehlungen (BLV/SGE 2024).',
  },
  {
    title: 'Woher die Gesundheitsangaben kommen',
    text: 'Wirkung der Nährstoffe: zugelassene Aussagen nach Verordnung (EU) 432/2012. Blutwerte: mediX, EEK/BAG, AGLA, ESC/EAS, SGED, EAU, EASL und gesundheit.gv.at. Sichelzellkrankheit: Quellen unter Besonderheiten.',
  },
];

export function NeedsScreen() {
  const { profile, person, targets } = usePerson();
  const fromFood = useAverage(targets, { onlyFood: true });
  const hiddenCount = profile.hiddenIdeas?.length ?? 0;
  // Nur das Geänderte speichern: Der Rest kann inzwischen anderswo neu eingetragen sein.
  const change = (changes: Partial<Profile>) => void changeProfile(changes);
  return (
    <main className="screen needs detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Dein Bedarf</h1>
      <ProfileForm profile={profile} onChange={(next) => change(changesOf(profile, next))} />
      <section className="settings">
        <h2>Vorschläge</h2>
        <Segments
          label="Ernährung"
          options={DIETS}
          value={profile.diet ?? 'alles'}
          onChange={(diet) => change({ diet })}
        />
        {hiddenCount > 0 && (
          <p>
            {hiddenCount === 1
              ? 'Eine Idee kommt nicht mehr.'
              : `${hiddenCount} Ideen kommen nicht mehr.`}{' '}
            <button type="button" className="link" onClick={() => change({ hiddenIdeas: [] })}>
              Wieder zeigen
            </button>
          </p>
        )}
      </section>
      <SupplementSection
        targets={targets}
        fromFood={fromFood?.totals}
        isAdult={person.age >= ADULT_AGE}
      />
      <section className="settings">
        <h2>Gesundheit</h2>
        <a className="button quiet" href={hrefFor('besonderheiten')}>
          Besonderheiten
        </a>
        <a className="button quiet" href={hrefFor('blutwerte')}>
          Blutwerte öffnen
        </a>
        <a className="button quiet" href={hrefFor('gewicht')}>
          Gewichtsverlauf
        </a>
      </section>
      <OfflineSection />
      <AppSection />
      <section className="settings">
        <h2>Startbildschirm</h2>
        <a className="button quiet" href={hrefFor('widget')}>
          Widget einrichten
        </a>
      </section>
      <section className="settings">
        <h2>Deine Daten</h2>
        <a className="button quiet" href={hrefFor('sicherung')}>
          Sichern und umziehen
        </a>
      </section>
      <MoreInfo notes={ABOUT} />
    </main>
  );
}

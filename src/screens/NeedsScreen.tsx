import { useState } from 'react';
import { changeProfile } from '../data/repository';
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

const DIETS: readonly (readonly [Diet, string])[] = [
  ['alles', 'Alles'],
  ['vegetarisch', 'Vegetarisch'],
  ['vegan', 'Vegan'],
];

const changesOf = (before: Profile, after: Profile): Partial<Profile> =>
  Object.fromEntries(
    Object.entries(after).filter(([key, value]) => before[key as keyof Profile] !== value),
  );

export function NeedsScreen() {
  const { profile: saved, person, targets } = usePerson();
  const [profile, setProfile] = useState(saved);
  const fromFood = useAverage(targets, { onlyFood: true });
  const hiddenCount = saved.hiddenIdeas?.length ?? 0;
  // Nur das Geänderte speichern: Der Rest kann inzwischen anderswo neu eingetragen sein.
  const change = (changes: Partial<Profile>) => {
    setProfile((current) => ({ ...current, ...changes }));
    void changeProfile(changes);
  };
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
        <p>
          Krankheiten, Unverträglichkeiten, Blutwerte und Gewicht verändern, was für dich richtig
          ist.
        </p>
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
        <h2>Deine Daten</h2>
        <p>Sichern, wiederherstellen und auf ein neues Handy mitnehmen.</p>
        <a className="button quiet" href={hrefFor('sicherung')}>
          Sichern und umziehen
        </a>
      </section>
      <section className="settings">
        <h2>Woher die Zahlen kommen</h2>
        <p>
          Nährwerte: Schweizer Nährwertdatenbank V&nbsp;7.1, Bundesamt für Lebensmittelsicherheit
          und Veterinärwesen (naehrwertdaten.ch). Ergänzend: Max Rubner-Institut (2025),
          Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank, Karlsruhe,
          DOI 10.25826/Data20251217-134202-0 (CC BY 4.0, Auswahl, Namen angepasst). Gerichte wie
          Ramen oder Poke Bowl sind aus ihren Zutaten berechnet, dein Rezept kann abweichen.
          Verpackte Produkte: Open Food Facts (ODbL).
        </p>
        <p>
          Tagesbedarf: Referenzwerte der DGE/ÖGE, Kalorien nach Mifflin-St Jeor. Salz und gesättigte
          Fette: WHO. Obergrenzen für Präparate: EFSA.
        </p>
        <p>
          Wirkung der Nährstoffe: zugelassene Aussagen nach Verordnung (EU) 432/2012. Blutwerte:
          mediX, EEK/BAG, AGLA, ESC/EAS, SGED, EAU, EASL und gesundheit.gv.at.
        </p>
        <p>
          Wochenziele: Schweizer Ernährungsempfehlungen (BLV/SGE 2024). Fotoerkennung: Bildmodell
          SigLIP&nbsp;2 von Google, trainiert mit den Fotodatensätzen Food Recognition Benchmark
          2022 und Food-101.
        </p>
        <p>
          Die Werte sind Richtgrössen für gesunde Menschen und ersetzen keine ärztliche Beratung.
          Texterkennung: Tesseract. Sichelzellkrankheit: Quellen unter Besonderheiten. Für
          Schwangerschaft und Stillzeit gelten andere Werte.
        </p>
      </section>
    </main>
  );
}

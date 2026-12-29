import { useState } from 'react';
import { saveProfile } from '../data/repository';
import type { Profile } from '../domain/needs';
import { BackupSection } from './settings/BackupSection';
import { OfflineSection } from './settings/OfflineSection';
import { ProfileForm } from './ProfileForm';

export function NeedsScreen({ profile: saved }: { profile: Profile }) {
  const [profile, setProfile] = useState(saved);
  const change = (next: Profile) => {
    setProfile(next);
    void saveProfile(next);
  };
  return (
    <main className="screen needs">
      <header className="screen-header">
        <h1>Dein Bedarf</h1>
      </header>
      <ProfileForm profile={profile} onChange={change} />
      <OfflineSection />
      <BackupSection />
      <section className="settings">
        <h2>Woher die Zahlen kommen</h2>
        <p>
          Nährwerte: Schweizer Nährwertdatenbank V&nbsp;7.1, Bundesamt für Lebensmittelsicherheit
          und Veterinärwesen (naehrwertdaten.ch). Verpackte Produkte: Open Food Facts (ODbL).
          Tagesbedarf: Referenzwerte der DGE/ÖGE, Kalorien nach Mifflin-St Jeor.
        </p>
        <p>
          Die Werte sind Richtgrössen für gesunde Menschen und ersetzen keine ärztliche Beratung.
          Für Schwangerschaft und Stillzeit gelten andere Werte.
        </p>
      </section>
    </main>
  );
}

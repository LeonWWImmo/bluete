import { useState } from 'react';
import { saveProfile } from '../data/profileStore';
import type { Profile } from '../domain/needs';
import { InstallCard } from '../ui/InstallCard';
import { ProfileForm } from './ProfileForm';
import { RestoreButton } from './settings/RestoreButton';

const START_PROFILE: Profile = {
  sex: 'm',
  birthYear: new Date().getFullYear() - 30,
  heightCm: 175,
  weightKg: 75,
  activity: 1.5,
  goal: 'halten',
};

/** Schon beim Einrichten merken: Wer zwischendurch die App wechselt, fängt nicht von vorne an. */
const DRAFT_KEY = 'bluete-entwurf';

function readDraft(): Profile {
  try {
    return { ...START_PROFILE, ...JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') };
  } catch {
    return START_PROFILE;
  }
}

export function WelcomeScreen() {
  const [profile, setProfile] = useState(readDraft);
  const change = (next: Profile) => {
    setProfile(next);
    localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
  };
  const begin = async () => {
    await saveProfile(profile);
    localStorage.removeItem(DRAFT_KEY);
  };

  return (
    <main className="screen needs welcome">
      <header className="screen-header">
        <h1>Wie viel brauchst du?</h1>
      </header>
      <p className="hint">
        Stell deine Werte ein. Daraus rechnet die App deinen Tagesbedarf. Alles bleibt auf diesem
        Gerät.
      </p>
      <InstallCard />
      <ProfileForm profile={profile} onChange={change} />
      <button type="button" className="button" onClick={() => void begin()}>
        Loslegen
      </button>
      <section className="settings">
        <h2>Schon eine Sicherung?</h2>
        <p>Vom alten Handy kommt alles mit: Profil, Mahlzeiten und Fotos.</p>
        <RestoreButton label="Sicherung einspielen" />
      </section>
    </main>
  );
}

import { useState } from 'react';
import { saveProfile } from '../data/repository';
import type { Profile } from '../domain/needs';
import { ProfileForm } from './ProfileForm';

const START_PROFILE: Profile = {
  sex: 'm',
  birthYear: new Date().getFullYear() - 30,
  heightCm: 175,
  weightKg: 75,
  activity: 1.5,
  goal: 'halten',
};

export function WelcomeScreen() {
  const [profile, setProfile] = useState(START_PROFILE);

  const start = async () => {
    await saveProfile(profile);
    // Bittet das Handy, die Daten bei Platzmangel nicht zu löschen.
    await navigator.storage?.persist?.();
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
      <ProfileForm profile={profile} onChange={setProfile} />
      <button type="button" className="button" onClick={() => void start()}>
        Loslegen
      </button>
    </main>
  );
}

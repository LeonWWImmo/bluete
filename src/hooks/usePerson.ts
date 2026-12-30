import { createContext, use } from 'react';
import type { Person } from '../domain/bloodMarkers';
import { rulesFor, type Rules } from '../domain/conditions';
import { ageOf, dailyNeeds, phaseOf, type Profile } from '../domain/needs';
import type { NutrientTotals } from '../domain/nutrients';

export interface PersonInfo {
  profile: Profile;
  person: Person;
  targets: NutrientTotals;
  rules: Rules;
  hasCycle: boolean;
}

/** Alles, was sich aus dem Profil ergibt, an einem Ort berechnet. */
export function personFrom(profile: Profile): PersonInfo {
  const age = ageOf(profile);
  const person: Person = {
    sex: profile.sex,
    age,
    phase: phaseOf(profile, age),
    conditions: profile.conditions,
  };
  return {
    profile,
    person,
    targets: dailyNeeds(profile).targets,
    rules: rulesFor(profile.conditions),
    hasCycle: person.sex === 'w' && person.phase === 'periode',
  };
}

export const PersonContext = createContext<PersonInfo | null>(null);

export function usePerson(): PersonInfo {
  const info = use(PersonContext);
  if (!info) throw new Error('Kein Profil geladen');
  return info;
}

import type { Rules } from './conditions';
import type { Meal } from './meals';
import { sumItems } from './meals';

export type TrainingGoal = 'halten' | 'aufbau' | 'abnehmen';

export interface Training {
  goal: TrainingGoal;
  /** Trainingstage, 0 ist Sonntag wie bei `Date.getDay`. */
  days: number[];
}

/**
 * Eiweiss pro kg Körpergewicht und Tag. Quelle: International Society of Sports Nutrition,
 * Position Stand 2017 (Jäger et al.): 1,4 bis 2,0 g reichen den meisten Trainierenden, bei
 * Krafttraining eher das obere Ende. Pro Mahlzeit etwa 0,25 g pro kg oder 20 bis 40 g, alle 3 bis 4
 * Stunden.
 */
const PER_KG: Record<TrainingGoal, number> = { halten: 1.6, aufbau: 1.8, abnehmen: 2 };
const PER_MEAL_KG = 0.25;
const MEAL_RANGE = { min: 20, max: 40 };
const MEALS_PER_DAY = 4;
const ADULT = 18;

/** Bei Sichelzell- oder Nierenkrankheit und unter 18 legt das Training das Ziel nicht höher. */
export type TrainingLimit = 'nieren' | 'sichelzellen' | 'jugend';

export function trainingLimit(
  { conditions = {} }: { conditions?: { kidneys?: boolean; sickleCell?: boolean } },
  age: number,
): TrainingLimit | null {
  if (conditions.kidneys) return 'nieren';
  if (conditions.sickleCell) return 'sichelzellen';
  return age < ADULT ? 'jugend' : null;
}

export const proteinPerKg = (
  profile: { training?: Training; conditions?: { kidneys?: boolean; sickleCell?: boolean } },
  rules: Rules,
  age: number,
) =>
  profile.training && !trainingLimit(profile, age)
    ? PER_KG[profile.training.goal]
    : rules.proteinPerKg;

/** Was eine Mahlzeit bringen soll, damit die Muskeln davon bauen können. */
export function proteinPerMeal(weightKg: number, dayTarget: number): number {
  const wanted = Math.max(weightKg * PER_MEAL_KG, dayTarget / MEALS_PER_DAY);
  return Math.round(Math.min(MEAL_RANGE.max, Math.max(MEAL_RANGE.min, wanted)));
}

export interface ProteinDay {
  eaten: number;
  open: number;
  /** Auf so viele Mahlzeiten verteilt sich der Rest gut. */
  mealsLeft: number;
  meals: { id: string; title: string; eatenAt: number; grams: number; isEnough: boolean }[];
}

/** Kleine Bissen fast ohne Eiweiss gehören nicht in die Übersicht. */
const WORTH_LISTING = 3;

export function proteinDay(
  meals: readonly Meal[],
  target: number,
  perMeal: number,
  fromSupplements = 0,
): ProteinDay {
  const listed = meals.map(({ id, title, eatenAt, items }) => {
    const grams = sumItems(items).protein;
    return { id, title, eatenAt, grams, isEnough: grams >= perMeal * 0.9 };
  });
  const eaten = listed.reduce((sum, { grams }) => sum + grams, fromSupplements);
  const open = Math.max(0, target - eaten);
  return {
    eaten,
    open,
    mealsLeft: Math.ceil(open / perMeal),
    meals: listed.filter(({ grams }) => grams >= WORTH_LISTING),
  };
}

export const isTrainingDay = (training: Training | undefined, date: Date) =>
  training?.days.includes(date.getDay()) ?? false;

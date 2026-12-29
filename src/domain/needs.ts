import type { NutrientKey, NutrientTotals } from './nutrients';

export type Sex = 'm' | 'w';
export type Goal = 'abnehmen' | 'halten' | 'zunehmen';

export interface Profile {
  sex: Sex;
  birthYear: number;
  heightCm: number;
  weightKg: number;
  /** Faktor auf den Grundumsatz (PAL), etwa 1,2 bis 2,2. */
  activity: number;
  goal: Goal;
}

export interface DailyNeeds {
  /** Kalorien in völliger Ruhe. */
  basalKcal: number;
  targets: NutrientTotals;
}

export const MIN_AGE = 15;
const ADULT_AGE = 18;
const GOAL_KCAL: Record<Goal, number> = { abnehmen: -400, halten: 0, zunehmen: 300 };
const PROTEIN_G_PER_KG = 1.6;
const FAT_SHARE = 0.3;
const MAX_REFERENCE_BMI = 25;
const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 };

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export const ageOf = (profile: Profile, today = new Date()) =>
  today.getFullYear() - profile.birthYear;

/** Unter 18 Jahren bietet die App bewusst kein Abnehmziel an. */
export const allowedGoals = (age: number): Goal[] =>
  age < ADULT_AGE ? ['halten', 'zunehmen'] : ['abnehmen', 'halten', 'zunehmen'];

/** Grundumsatz nach Mifflin-St Jeor. */
export function basalMetabolicRate({ sex, weightKg, heightCm }: Profile, age: number): number {
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'm' ? 5 : -161));
}

/**
 * Referenzwerte der DGE/ÖGE (abgerufen Dezember 2026, dge.de/wissenschaft/referenzwerte).
 * Zink: mittlere Phytatzufuhr. Schwangerschaft und Stillzeit sind nicht abgedeckt.
 */
export function micronutrientTargets(sex: Sex, age: number): Record<NutrientKey, number> {
  const male = sex === 'm';
  const teen = age < 19;
  const pick = (men: number, women: number) => (male ? men : women);
  return {
    C: teen ? pick(105, 90) : pick(110, 95),
    D: 20,
    B12: 4,
    B9: 300,
    A: teen ? pick(950, 800) : age >= 65 ? pick(800, 700) : pick(850, 700),
    B6: pick(1.6, 1.4),
    Ca: teen ? 1200 : 1000,
    Mg: teen ? pick(330, 260) : pick(350, 300),
    Fe: pick(11, age >= 51 ? 14 : 16),
    Zn: teen ? pick(14, 11) : pick(14, 8),
    K: 4000,
    I: 150,
  };
}

export function dailyNeeds(profile: Profile, today = new Date()): DailyNeeds {
  const age = ageOf(profile, today);
  const basalKcal = basalMetabolicRate(profile, age);
  const goal = allowedGoals(age).includes(profile.goal) ? profile.goal : 'halten';
  // Nie unter den Grundumsatz, auch nicht beim Abnehmen.
  const kcal = roundTo(Math.max(basalKcal, basalKcal * profile.activity + GOAL_KCAL[goal]), 10);

  // Bei höherem Gewicht zählt für Eiweiss das Gewicht bei BMI 25.
  const referenceKg = Math.min(profile.weightKg, MAX_REFERENCE_BMI * (profile.heightCm / 100) ** 2);
  const protein = Math.round(referenceKg * PROTEIN_G_PER_KG);
  const fat = Math.round((kcal * FAT_SHARE) / KCAL_PER_G.fat);
  const carbs = roundTo(
    (kcal - protein * KCAL_PER_G.protein - fat * KCAL_PER_G.fat) / KCAL_PER_G.carbs,
    5,
  );

  return {
    basalKcal,
    targets: { kcal, protein, carbs, fat, fiber: 30, ...micronutrientTargets(profile.sex, age) },
  };
}

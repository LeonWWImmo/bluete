import type { Avoided } from './avoid';
import { rulesFor, type Conditions } from './conditions';
import type { Diet } from './foodGroups';
import type { ThemeId } from './themes';
import { proteinPerKg, type Training } from './training';
import type { BodyKey, NutrientKey, NutrientTotals } from './nutrients';

export type Sex = 'm' | 'w';
export type Goal = 'abnehmen' | 'halten' | 'zunehmen';
/** Bestimmt den Eisenbedarf von Frauen: mit Periode, ohne oder nach den Wechseljahren. */
export type Phase = 'periode' | 'ohne' | 'danach';

export interface Profile extends Avoided {
  sex: Sex;
  birthYear: number;
  /** 1 bis 12. Fehlt bei Profilen aus der Zeit, als die App nur nach dem Alter fragte. */
  birthMonth?: number;
  birthDay?: number;
  heightCm: number;
  weightKg: number;
  /** Faktor auf den Grundumsatz (PAL), etwa 1,2 bis 2,2. */
  activity: number;
  goal: Goal;
  /** Nur bei Frauen. Ohne Angabe entscheidet das Alter. */
  phase?: Phase;
  /** Lenkt die Vorschläge. Ohne Angabe passt alles. */
  diet?: Diet;
  /** Thema aus dem Bereich Körper, das bei Vorschlägen Vorrang hat. */
  focus?: ThemeId;
  /** Vorschläge, die nicht mehr kommen sollen. */
  hiddenIdeas?: string[];
  /** Erkrankungen und Anlagen, die Bedarf und Bewertung verändern. */
  conditions?: Conditions;
  /** Krafttraining: bestimmt das Eiweissziel. */
  training?: Training;
  /** Ausgleich in kcal, wenn der Gewichtsverlauf einen anderen Verbrauch zeigt. */
  kcalAdjust?: number;
}

export interface DailyNeeds {
  /** Kalorien in völliger Ruhe. */
  basalKcal: number;
  targets: NutrientTotals;
}

export const MIN_AGE = 15;
export const ADULT_AGE = 18;
const USUAL_MENOPAUSE_AGE = 51;
const GOAL_KCAL: Record<Goal, number> = { abnehmen: -400, halten: 0, zunehmen: 300 };
const FAT_SHARE = 0.3;
const MAX_REFERENCE_BMI = 25;
/** WHO: höchstens 10 % der Energie aus gesättigten Fetten, höchstens 5 g Salz. */
const SATURATED_FAT_SHARE = 0.1;
const MAX_SALT_G = 5;
/** DGE: 0,5 % der Energie als Alpha-Linolensäure. EFSA: 250 mg EPA und DHA. */
const ALA_SHARE = 0.005;
const OMEGA3_MG = 250;
const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 };

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

type Birthday = Pick<Profile, 'birthYear' | 'birthMonth' | 'birthDay'>;

/** Ohne Geburtstag zählt der letzte Tag des Jahres, sonst würden am Neujahr alle ein Jahr älter. */
export function ageOf(
  { birthYear, birthMonth = 12, birthDay = 31 }: Birthday,
  today = new Date(),
): number {
  const month = today.getMonth() + 1;
  const hadBirthday = month > birthMonth || (month === birthMonth && today.getDate() >= birthDay);
  return today.getFullYear() - birthYear - (hadBirthday ? 0 : 1);
}

export const hasBirthday = ({ birthMonth, birthDay }: Birthday) =>
  birthMonth !== undefined && birthDay !== undefined;

/** Unter 18 Jahren bietet die App bewusst kein Abnehmziel an. */
export const allowedGoals = (age: number): Goal[] =>
  age < ADULT_AGE ? ['halten', 'zunehmen'] : ['abnehmen', 'halten', 'zunehmen'];

export const phaseOf = ({ phase }: Profile, age: number): Phase =>
  phase ?? (age >= USUAL_MENOPAUSE_AGE ? 'danach' : 'periode');

const IRON_MG: Record<Phase, number> = { periode: 16, ohne: 11, danach: 14 };

/** Grundumsatz nach Mifflin-St Jeor. */
export function basalMetabolicRate({ sex, weightKg, heightCm }: Profile, age: number): number {
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'm' ? 5 : -161));
}

function niacinTarget(male: boolean, age: number): number {
  if (age < 19) return male ? 17 : 13;
  if (age < 25) return male ? 16 : 13;
  if (age < 51) return male ? 15 : 12;
  return male && age < 65 ? 15 : male ? 14 : 11;
}

/** Hängen vom Kalorienbedarf ab oder haben gar kein Ziel. */
type EnergyBasedKey = 'ala' | 'satFat' | 'sugar' | 'alcohol';

/**
 * Referenzwerte der DGE/ÖGE (abgerufen Dezember 2026, dge.de/wissenschaft/referenzwerte).
 * Zink: mittlere Phytatzufuhr. Schwangerschaft und Stillzeit sind nicht abgedeckt.
 */
export function micronutrientTargets(
  sex: Sex,
  age: number,
  phase: Phase,
): Record<NutrientKey | Exclude<BodyKey, EnergyBasedKey>, number> {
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
    Fe: pick(11, IRON_MG[phase]),
    Zn: teen ? pick(14, 11) : pick(14, 8),
    K: 4000,
    I: 150,
    E: 8,
    B1: teen ? pick(1.4, 1.1) : age < 25 ? pick(1.3, 1) : age >= 65 ? pick(1.1, 1) : pick(1.2, 1),
    B2: teen ? pick(1.6, 1.2) : age >= 51 ? pick(1.3, 1) : pick(1.4, 1.1),
    B3: niacinTarget(male, age),
    B5: 5,
    Se: pick(70, 60),
    omega3: OMEGA3_MG,
    salt: MAX_SALT_G,
  };
}

/** Berechneter Verbrauch ohne Ziel und ohne Ausgleich. */
export const maintenanceKcal = (profile: Profile) =>
  dailyNeeds(profile).basalKcal * profile.activity;

export function dailyNeeds(profile: Profile, today = new Date()): DailyNeeds {
  const age = ageOf(profile, today);
  const rules = rulesFor(profile.conditions);
  const basalKcal = Math.round(basalMetabolicRate(profile, age) * rules.basalFactor);
  const goal = allowedGoals(age).includes(profile.goal) ? profile.goal : 'halten';
  // Nie unter den Grundumsatz, auch nicht beim Abnehmen.
  const kcal = roundTo(
    Math.max(basalKcal, basalKcal * profile.activity + GOAL_KCAL[goal] + (profile.kcalAdjust ?? 0)),
    10,
  );

  // Bei höherem Gewicht zählt für Eiweiss das Gewicht bei BMI 25.
  const referenceKg = Math.min(profile.weightKg, MAX_REFERENCE_BMI * (profile.heightCm / 100) ** 2);
  const protein = Math.round(referenceKg * proteinPerKg(profile, rules, age));
  const fat = Math.round((kcal * FAT_SHARE) / KCAL_PER_G.fat);
  const carbs = roundTo(
    (kcal - protein * KCAL_PER_G.protein - fat * KCAL_PER_G.fat) / KCAL_PER_G.carbs,
    5,
  );

  const micronutrients = micronutrientTargets(profile.sex, age, phaseOf(profile, age));
  for (const [key, amount] of Object.entries(rules.atLeast)) {
    const target = key as keyof typeof micronutrients;
    micronutrients[target] = Math.max(micronutrients[target], amount);
  }

  return {
    basalKcal,
    targets: {
      kcal,
      protein,
      carbs,
      fat,
      fiber: 30,
      ala: (kcal * ALA_SHARE) / KCAL_PER_G.fat,
      satFat: Math.round((kcal * SATURATED_FAT_SHARE) / KCAL_PER_G.fat),
      // Für Zucker insgesamt und Alkohol gibt es kein Ziel, die App zeigt nur die Menge.
      sugar: 0,
      alcohol: 0,
      ...micronutrients,
    },
  };
}

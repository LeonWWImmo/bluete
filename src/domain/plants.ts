import { shareOf, sumMeals, type Meal } from './meals';
import { groupByDay, type DayShares } from './garden';
import {
  mapValues,
  NUTRIENTS,
  type NutrientKey,
  type NutrientTotals,
  type ValueKey,
} from './nutrients';

/** So ist die Blüte gezeichnet. */
export type FlowerForm = 'mohn' | 'tulpe' | 'margerite' | 'ball' | 'rispe' | 'glocke';

interface Species {
  name: string;
  form: FlowerForm;
}

/** Welche Blume wächst, entscheidet der Nährstoff, von dem es an dem Tag besonders viel gab. */
export const SPECIES: Record<NutrientKey, Species> = {
  C: { name: 'Mohn', form: 'mohn' },
  D: { name: 'Dahlie', form: 'ball' },
  B12: { name: 'Pfingstrose', form: 'ball' },
  A: { name: 'Ringelblume', form: 'margerite' },
  B9: { name: 'Tulpe', form: 'tulpe' },
  B6: { name: 'Cosmea', form: 'margerite' },
  Ca: { name: 'Lavendel', form: 'rispe' },
  Mg: { name: 'Glockenblume', form: 'glocke' },
  Fe: { name: 'Aster', form: 'margerite' },
  Zn: { name: 'Kornblume', form: 'margerite' },
  K: { name: 'Zierlauch', form: 'ball' },
  I: { name: 'Rittersporn', form: 'rispe' },
};

/**
 * Ein guter Tag für den jeweiligen Nährstoff, als Anteil am Bedarf. Ermittelt an Tagen aus den
 * Vorschlägen der App. Fest, damit eine Blume später nie zu einer anderen wird.
 */
const GOOD_DAY: Record<NutrientKey, number> = {
  C: 3.6,
  Ca: 1,
  D: 0.5,
  Mg: 2,
  B12: 2.5,
  Fe: 1.05,
  A: 1.6,
  Zn: 1.8,
  B9: 1.6,
  K: 1,
  B6: 1.45,
  I: 1.3,
};

/** Keimling, Knospe, Blüte, volle Blüte. */
export type Stage = 0 | 1 | 2 | 3;
export const STAGE_NAMES: Record<Stage, string> = {
  0: 'Keimling',
  1: 'Knospe',
  2: 'Blüte',
  3: 'volle Blüte',
};
const STAGE_FROM = [0.25, 0.5, 0.75];

export interface Plant {
  day: string;
  nutrient: NutrientKey;
  stage: Stage;
  /** Was die Blüte am ehesten weiter öffnet, das Wichtigste zuerst. */
  lacking: NutrientKey[];
}

/** Ist ein Nährstoff zu 90 % gedeckt, lohnt sich kein Hinweis mehr. */
const ENOUGH = 0.9;

/**
 * Die Pflanze eines Tages. Kalorien spielen keine Rolle, und Vitamin D kommt vor allem von der
 * Sonne: Es hält darum keine Blüte zurück.
 */
export function plantOf(day: string, shares: DayShares, neutral: readonly ValueKey[] = []): Plant {
  const keys = NUTRIENTS.map(({ key }) => key).filter((key) => !neutral.includes(key));
  const nutrient = keys.reduce((best, key) =>
    shares[key] / GOOD_DAY[key] > shares[best] / GOOD_DAY[best] ? key : best,
  );
  const counted = keys.filter((key) => key !== 'D');
  const score =
    counted.reduce((sum, key) => sum + Math.min(1, shares[key]), 0) / Math.max(1, counted.length);
  return {
    day,
    nutrient,
    stage: STAGE_FROM.filter((from) => score >= from).length as Stage,
    lacking: counted.filter((key) => shares[key] < ENOUGH).sort((a, b) => shares[a] - shares[b]),
  };
}

/** Für jeden Tag mit Einträgen eine Pflanze. Präparate zählen nicht, es geht ums Essen. */
export const plantsOf = (
  meals: readonly Meal[],
  targets: NutrientTotals,
  neutral?: readonly ValueKey[],
): Plant[] =>
  [...groupByDay(meals)].map(([day, dayMeals]) => {
    const totals = sumMeals(dayMeals);
    return plantOf(
      day,
      mapValues((key) => shareOf(totals, targets, key)),
      neutral,
    );
  });

export type Season = 'fruehling' | 'sommer' | 'herbst' | 'winter';
const SEASONS: readonly Season[] = ['winter', 'fruehling', 'sommer', 'herbst'];
/** Dezember bis Februar ist Winter und so weiter. */
export const seasonOf = (month: number): Season => SEASONS[Math.floor(((month + 1) % 12) / 3)];

export type Light = 'tag' | 'abend' | 'nacht';
/** Ab wann es dämmert und dunkel ist. */
const EVENING: Record<Season, readonly [dusk: number, night: number]> = {
  winter: [16, 18],
  fruehling: [19, 21],
  sommer: [20, 22],
  herbst: [18, 20],
};
const MORNING = 6;

export function lightOf(hour: number, season: Season): Light {
  const [dusk, night] = EVENING[season];
  if (hour < MORNING || hour >= night) return 'nacht';
  return hour >= dusk ? 'abend' : 'tag';
}

/** Der Baum wächst mit jedem eingetragenen Tag und schrumpft nie. */
const TREE_DAYS = [1, 3, 7, 14, 30, 60, 100, 180, 365];
export const treeLevel = (days: number) => TREE_DAYS.filter((from) => days >= from).length;

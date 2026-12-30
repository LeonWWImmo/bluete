import { daysBetween, shiftDay } from './days';
import type { ValueKey } from './nutrients';

/** `schmier` ist eine Zwischen- oder Schmierblutung und beginnt keinen neuen Zyklus. */
export type Flow = 'schmier' | 'leicht' | 'mittel' | 'stark';
export const FLOWS: readonly (readonly [Flow, string])[] = [
  ['schmier', 'Schmier'],
  ['leicht', 'Leicht'],
  ['mittel', 'Mittel'],
  ['stark', 'Stark'],
];

export const SYMPTOMS = [
  ['kraempfe', 'Krämpfe'],
  ['muede', 'Müde'],
  ['heisshunger', 'Heisshunger'],
  ['blaehbauch', 'Blähbauch'],
  ['kopfweh', 'Kopfweh'],
  ['stimmung', 'Stimmungstief'],
  ['brust', 'Brustspannen'],
  ['haut', 'Unreine Haut'],
] as const;
export type Symptom = (typeof SYMPTOMS)[number][0];

export interface CycleDay {
  day: string;
  flow?: Flow;
  symptoms: Symptom[];
}

export interface Period {
  start: string;
  end: string;
}

const DEFAULT_CYCLE = 28;
const DEFAULT_PERIOD = 5;
/** Ein vergessener Tag trennt eine Periode noch nicht. */
const MAX_GAP = 2;
/** So kurz nach dem letzten Beginn ist es eine Zwischenblutung und kein neuer Zyklus. */
const MIN_CYCLE = 15;
/** Längere Abstände heissen meist, dass eine Periode nicht eingetragen wurde. */
const MAX_CYCLE = 60;
const CYCLES_FOR_TYPICAL = 6;
const LUTEAL_DAYS = 14;
/** NHS: 21 bis 35 Tage gelten als normal. Schwankungen über einer Woche sind unregelmässig. */
const NORMAL_CYCLE = { min: 21, max: 35 };
const MAX_VARIATION = 7;
const MAX_PERIOD_DAYS = 7;
const MISSING_DAYS = 90;
const HEAVY_DAYS = 3;

const isPeriodDay = ({ flow }: CycleDay) => flow !== undefined && flow !== 'schmier';

/** Zusammenhängende Blutungstage, die älteste Periode zuerst. */
export function periodsOf(days: readonly CycleDay[]): Period[] {
  const periods: Period[] = [];
  const bleeding = days.filter(isPeriodDay).sort((a, b) => a.day.localeCompare(b.day));
  for (const { day } of bleeding) {
    const last = periods.at(-1);
    if (last && daysBetween(last.end, day) <= MAX_GAP) last.end = day;
    else if (!last || daysBetween(last.start, day) >= MIN_CYCLE)
      periods.push({ start: day, end: day });
  }
  return periods;
}

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

export interface Rhythm {
  /** Tage von Beginn zu Beginn. */
  cycleDays: number;
  periodDays: number;
  /** Zahl der gemessenen Zyklen, 0 heisst: Es gilt der übliche Wert von 28 Tagen. */
  measured: number;
  /** Tage, um die der Beginn abweichen kann. */
  spread: number;
}

export function rhythmOf(periods: readonly Period[], today: string): Rhythm {
  const lengths = periods
    .slice(1)
    .map(({ start }, index) => daysBetween(periods[index].start, start))
    .filter((length) => length <= MAX_CYCLE)
    .slice(-CYCLES_FOR_TYPICAL);
  // Die laufende Periode ist noch nicht zu Ende und würde die Dauer verkürzen.
  const finished = periods
    .filter(({ end }) => daysBetween(end, today) > MAX_GAP)
    .slice(-CYCLES_FOR_TYPICAL)
    .map(({ start, end }) => daysBetween(start, end) + 1);
  const variation = lengths.length > 1 ? Math.max(...lengths) - Math.min(...lengths) : 0;
  return {
    cycleDays: lengths.length > 0 ? median(lengths) : DEFAULT_CYCLE,
    periodDays: finished.length > 0 ? median(finished) : DEFAULT_PERIOD,
    measured: lengths.length,
    spread: lengths.length > 1 ? Math.max(1, Math.ceil(variation / 2)) : 3,
  };
}

export type CyclePhase = 'periode' | 'erste' | 'zweite' | 'faellig';

export interface CycleStatus {
  phase: CyclePhase;
  /** Tag 1 ist der erste Tag der Periode. */
  cycleDay: number;
  nextStart: string;
  rhythm: Rhythm;
}

/** Wo der Zyklus steht. `null` ohne Eintrag oder wenn der letzte zu lange her ist. */
export function cycleStatus(days: readonly CycleDay[], today: string): CycleStatus | null {
  const periods = periodsOf(days.filter(({ day }) => day <= today));
  const last = periods.at(-1);
  if (!last) return null;
  const rhythm = rhythmOf(periods, today);
  const cycleDay = daysBetween(last.start, today) + 1;
  if (cycleDay > MAX_CYCLE) return null;
  const nextStart = shiftDay(last.start, rhythm.cycleDays);
  const phase = (): CyclePhase => {
    if (today <= last.end) return 'periode';
    if (today >= nextStart) return 'faellig';
    return daysBetween(today, nextStart) <= LUTEAL_DAYS ? 'zweite' : 'erste';
  };
  return { phase: phase(), cycleDay, nextStart, rhythm };
}

/** Voraussichtliche Blutungstage ab heute, für die Umrisse im Kalender. */
export function expectedDays(days: readonly CycleDay[], today: string, cycles = 6): Set<string> {
  const status = cycleStatus(days, today);
  const expected = new Set<string>();
  if (!status) return expected;
  const { nextStart, rhythm } = status;
  const last = periodsOf(days.filter(({ day }) => day <= today)).at(-1);
  const starts = Array.from({ length: cycles }, (_, index) =>
    shiftDay(nextStart, index * rhythm.cycleDays),
  );
  // Auch der Rest der laufenden Periode wird vorgezeichnet.
  if (last && daysBetween(last.end, today) <= 1) starts.unshift(last.start);
  for (const start of starts) {
    for (let offset = 0; offset < rhythm.periodDays; offset += 1) {
      const day = shiftDay(start, offset);
      if (day >= today) expected.add(day);
    }
  }
  return expected;
}

/** Auffälliges, das in die Praxis gehört. Kein Befund, nur ein Hinweis. */
export function cycleNotes(days: readonly CycleDay[], today: string): string[] {
  const periods = periodsOf(days);
  const last = periods.at(-1);
  if (!last) return [];
  const notes: string[] = [];
  const sinceStart = daysBetween(last.start, today);
  const heavy = days.filter(
    ({ day, flow }) => flow === 'stark' && day >= last.start && day <= last.end,
  );
  if (sinceStart >= MISSING_DAYS) {
    notes.push(
      'Seit über drei Monaten ist keine Periode eingetragen. Bleibt sie wirklich aus, lass es abklären. Zu wenig Essen bei viel Sport ist ein häufiger Grund.',
    );
  }
  if (heavy.length >= HEAVY_DAYS || daysBetween(last.start, last.end) + 1 > MAX_PERIOD_DAYS) {
    notes.push(
      'Deine Periode war stark oder lang. Dabei geht viel Eisen verloren. Lass bei Müdigkeit den Eisenspeicher prüfen.',
    );
  }
  const { measured, cycleDays } = rhythmOf(periods, today);
  const lengths = periods
    .slice(1)
    .map(({ start }, index) => daysBetween(periods[index].start, start))
    .filter((length) => length <= MAX_CYCLE)
    .slice(-CYCLES_FOR_TYPICAL);
  const varies = measured > 2 && Math.max(...lengths) - Math.min(...lengths) > MAX_VARIATION;
  if (measured > 1 && (cycleDays < NORMAL_CYCLE.min || cycleDays > NORMAL_CYCLE.max)) {
    notes.push(
      'Dein Zyklus ist kürzer als 21 oder länger als 35 Tage. Sprich das in der Praxis an.',
    );
  } else if (varies) {
    notes.push('Dein Zyklus schwankt um mehr als eine Woche, die Vorhersage ist deshalb grob.');
  }
  return notes;
}

/** Was in der jeweiligen Zeit auf den Teller soll. */
export const PHASE_FOOD: Record<
  CyclePhase,
  { label: string; text: string; keys: readonly ValueKey[] }
> = {
  periode: {
    label: 'Periode',
    text: 'Mit dem Blut geht Eisen verloren. Iss Eisenreiches zusammen mit Vitamin C.',
    keys: ['Fe', 'C', 'omega3'],
  },
  erste: {
    label: 'Erste Hälfte',
    text: 'Jetzt füllt der Körper die Eisenspeicher wieder auf.',
    keys: ['Fe', 'C', 'B9'],
  },
  zweite: {
    label: 'Zweite Hälfte',
    text: 'Mehr Hunger ist jetzt normal. Calcium und Vitamin B6 halfen in Studien bei Beschwerden vor der Periode.',
    keys: ['Ca', 'B6', 'Mg'],
  },
  faellig: {
    label: 'Periode erwartet',
    text: 'Trag sie ein, sobald sie da ist. Bis dahin helfen Calcium und Vitamin B6 weiter.',
    keys: ['Ca', 'B6', 'Fe'],
  },
};

/** Wer Eisen nicht einfach auffüllen darf, bekommt keinen Rat dazu. */
export const phaseText = (phase: CyclePhase, neutral: readonly ValueKey[]) =>
  neutral.includes('Fe') && PHASE_FOOD[phase].keys[0] === 'Fe'
    ? 'Mit dem Blut geht Eisen verloren. Bei dir wird es nur nach einer Messung aufgefüllt.'
    : PHASE_FOOD[phase].text;

const SYMPTOM_KEYS: Partial<Record<Symptom, readonly ValueKey[]>> = {
  kraempfe: ['omega3'],
  muede: ['Fe'],
  heisshunger: ['protein', 'fiber'],
};

export const focusOfCycle = (
  status: CycleStatus | null,
  today: CycleDay | undefined,
): readonly ValueKey[] => [
  ...(status ? PHASE_FOOD[status.phase].keys : []),
  ...(today?.symptoms.flatMap((symptom) => SYMPTOM_KEYS[symptom] ?? []) ?? []),
];

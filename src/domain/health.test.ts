import { describe, expect, it } from 'vitest';
import {
  findMarker,
  MARKER_GROUPS,
  MARKERS,
  rate,
  type BloodValue,
  type MarkerId,
  type Person,
} from './bloodMarkers';
import { FOODS, toMealItem } from './foods';
import { averageOf, checkValue, fulfilment } from './health';
import type { Meal } from './meals';
import { dailyNeeds } from './needs';
import { mapValues, VALUE_KEYS } from './nutrients';
import { sourcesOf } from './sources';
import { exceedsLimit, supplementTotals, type Supplement } from './supplements';
import { findTheme, THEMES } from './themes';

const { targets } = dailyNeeds(
  { sex: 'm', birthYear: 1997, heightCm: 180, weightKg: 78, activity: 1.5, goal: 'halten' },
  new Date(2026, 11, 29),
);

const mealWith = (
  day: string,
  kcal: number,
  values: Partial<Meal['items'][0]['per100']> = {},
): Meal => ({
  id: day + kcal,
  day,
  eatenAt: 0,
  title: 'Test',
  status: 'ready',
  items: [
    { foodId: 1, name: 'Test', grams: 100, per100: { ...mapValues(() => 0), kcal, ...values } },
  ],
});

const vitaminD: Supplement = {
  id: '1',
  key: 'D',
  amount: 20,
  from: '2026-12-02',
  to: '2026-12-03',
};

describe('averageOf', () => {
  it('zählt nur vollständige, abgeschlossene Tage', () => {
    const meals = [
      mealWith('2026-12-01', 2600, { Fe: 10 }),
      mealWith('2026-12-02', 2600, { Fe: 20 }),
      mealWith('2026-12-03', 300, { Fe: 90 }),
      mealWith('2026-12-04', 2600, { Fe: 90 }),
    ];
    const average = averageOf(meals, [], targets, '2026-12-04');
    expect(average?.days).toBe(2);
    expect(average?.totals.Fe).toBe(15);
  });

  it('nimmt höchstens die letzten sieben Tage', () => {
    const meals = Array.from({ length: 10 }, (_, index) =>
      mealWith(`2026-12-${String(index + 10)}`, 2600, { Fe: index < 3 ? 100 : 5 }),
    );
    expect(averageOf(meals, [], targets, '2026-12-30')).toMatchObject({
      days: 7,
      totals: { Fe: 5 },
    });
  });

  it('rechnet Präparate an den Tagen dazu, an denen sie genommen wurden', () => {
    const meals = ['2026-12-01', '2026-12-02'].map((day) => mealWith(day, 2600));
    expect(averageOf(meals, [vitaminD], targets, '2026-12-05')?.totals.D).toBe(10);
  });

  it('liefert ohne Einträge nichts', () => {
    expect(averageOf([], [vitaminD], targets, '2026-12-05')).toBeNull();
  });
});

describe('checkValue', () => {
  const check = (key: Parameters<typeof checkValue>[0], value: number | null) => {
    const average = averageOf(
      [mealWith('2026-12-01', 2600, { [key]: value })],
      [],
      targets,
      '2026-12-02',
    );
    if (!average) throw new Error('Testdaten fehlen');
    return checkValue(key, average, targets);
  };

  it.each([
    ['Fe', 11, 'gut'],
    ['Fe', 8.8, 'knapp'],
    ['Fe', 5, 'schlecht'],
    ['Se', null, 'unklar'],
    ['salt', 4, 'gut'],
    ['salt', 6, 'knapp'],
    ['salt', 9, 'schlecht'],
    ['salt', null, 'unklar'],
  ] as const)('%s mit %s ist %s', (key, value, state) => {
    expect(check(key, value).state).toBe(state);
  });

  it('lässt das Blatt schrumpfen, wenn eine Obergrenze überschritten ist', () => {
    expect(fulfilment(check('salt', 3))).toBe(1);
    expect(fulfilment(check('salt', 10))).toBeCloseTo(0.25);
  });
});

describe('Präparate', () => {
  it('zählen vom ersten bis zum letzten Tag', () => {
    const on = (day: string) => supplementTotals([vitaminD], day).D;
    expect([on('2026-12-01'), on('2026-12-02'), on('2026-12-03'), on('2026-12-04')]).toEqual([
      0, 20, 20, 0,
    ]);
  });

  it('warnen über der Obergrenze, bei Magnesium ohne das Essen', () => {
    expect(exceedsLimit('D', 95, 10)).toBe(true);
    expect(exceedsLimit('Mg', 200, 400)).toBe(false);
    expect(exceedsLimit('Mg', 300)).toBe(true);
    expect(exceedsLimit('C', 5000)).toBe(false);
  });
});

describe('Umgerechnete Blutwerte', () => {
  const adult: Person = { sex: 'm', age: 40, phase: 'ohne' };
  const textOf = (marker: MarkerId, value: number, unit: string, lab = {}) =>
    rate({ id: 'x', marker, day: '2026-12-01', value, unit, ...lab }, adult)?.band?.text;

  it('liegen auf der richtigen Seite der üblichen Grenzen', () => {
    expect(textOf('glukose', 126, 'mg/dl')).toContain('Im Bereich von Diabetes');
    expect(textOf('glukose', 125, 'mg/dl')).toContain('Vorstufe');
    expect(textOf('glukose', 100, 'mg/dl')).toContain('Vorstufe');
    expect(textOf('glukose', 99, 'mg/dl')).toContain('Normaler');
    expect(textOf('glukose', 70, 'mg/dl')).toContain('Normaler');
    expect(textOf('glukose', 69, 'mg/dl')).toContain('Unterzuckert');
    expect(textOf('vitaminD', 20, 'ng/ml')).toContain('Ausreichend');
    expect(textOf('vitaminD', 10, 'ng/ml')).toContain('Nicht ausreichend');
    expect(textOf('kreatinin', 1.2, 'mg/dl')).toContain('Im normalen Bereich');
  });

  it('gelten beim Bereich vom Befund ungerundet', () => {
    const lab = { labMin: 0.7, labMax: 1.25 };
    expect(textOf('kreatinin', 1.25, 'mg/dl', lab)).toContain('Im Bereich deines Labors');
    expect(textOf('kreatinin', 1.26, 'mg/dl', lab)).toContain('Über dem Bereich');
  });

  it('empfehlen nie, was gerade zu viel ist', () => {
    expect(findMarker('ferritin')?.high?.keys).not.toContain('Fe');
    expect(findMarker('vitaminD')?.high?.keys).not.toContain('D');
    expect(findMarker('tsh')?.low?.keys).not.toContain('I');
    expect(findMarker('ft4')?.high?.keys).not.toContain('I');
  });
});

describe('Blutwerte', () => {
  const man: Person = { sex: 'm', age: 30, phase: 'ohne' };
  const woman: Person = { sex: 'w', age: 30, phase: 'periode' };
  const entry = (
    marker: BloodValue['marker'],
    value: number,
    unit: string,
    lab = {},
  ): BloodValue => ({
    id: 'x',
    marker,
    day: '2026-12-01',
    value,
    unit,
    ...lab,
  });
  const levelOf = (value: BloodValue, person = man) => {
    const band = rate(value, person)?.band;
    return band ? [band.level, band.side].filter(Boolean).join(' ') : null;
  };

  it.each([
    ['ferritin', 14, 'µg/l', 'abklaeren tief'],
    ['ferritin', 40, 'µg/l', 'beobachten tief'],
    ['ferritin', 100, 'µg/l', 'gut'],
    ['ferritin', 301, 'µg/l', 'abklaeren hoch'],
    ['vitaminD', 19, 'ng/ml', 'beobachten tief'],
    ['vitaminD', 21, 'ng/ml', 'gut'],
    ['tsh', 4, 'mU/l', 'gut'],
    ['tsh', 4.1, 'mU/l', 'beobachten hoch'],
    ['ldl', 100, 'mg/dl', 'gut'],
    ['ldl', 101, 'mg/dl', 'beobachten hoch'],
    ['hba1c', 39, 'mmol/mol', 'beobachten hoch'],
    ['hba1c', 38, 'mmol/mol', 'gut'],
    ['hba1c', 6.5, '%', 'abklaeren hoch'],
    ['glukose', 126.2, 'mg/dl', 'abklaeren hoch'],
    ['testosteron', 11.9, 'nmol/l', 'beobachten tief'],
    ['testosteron', 6, 'ng/ml', 'gut'],
    ['haemoglobin', 12.9, 'g/dl', 'abklaeren tief'],
  ] as const)('%s %s %s ist "%s"', (marker, value, unit, expected) => {
    expect(levelOf(entry(marker, value, unit))).toBe(expected);
  });

  it('unterscheidet Frauen und Männer', () => {
    const haemoglobin = entry('haemoglobin', 125, 'g/l');
    expect(levelOf(haemoglobin, man)).toBe('abklaeren tief');
    expect(levelOf(haemoglobin, woman)).toBe('gut');
    expect(levelOf(entry('ferritin', 250, 'µg/l'), woman)).toBe('abklaeren hoch');
  });

  it('nimmt bei Hormonen den Bereich vom Befund, die Grenzen gehören dazu', () => {
    const lab = { labMin: 12, labMax: 22 };
    expect(levelOf(entry('ft4', 12, 'pmol/l', lab))).toBe('gut');
    expect(levelOf(entry('ft4', 22, 'pmol/l', lab))).toBe('gut');
    expect(levelOf(entry('ft4', 22.5, 'pmol/l', lab))).toBe('abklaeren hoch');
    expect(levelOf(entry('ft4', 11.9, 'pmol/l', lab))).toBe('abklaeren tief');
    expect(levelOf(entry('ft4', 15, 'pmol/l'))).toBeNull();
  });

  it('bewertet Minderjährige nur mit dem Bereich vom Befund', () => {
    const teen = { ...man, age: 16 };
    expect(levelOf(entry('ldl', 5, 'mmol/l'), teen)).toBeNull();
    expect(levelOf(entry('tsh', 5, 'mU/l', { labMax: 4.5 }), teen)).toBe('abklaeren hoch');
  });

  it('hat für jeden auffälligen Bereich einen Rat und lückenlose Grenzen', () => {
    for (const marker of MARKERS) {
      for (const person of [man, woman, { ...woman, age: 80, phase: 'danach' as const }]) {
        const bands = marker.bands?.(person) ?? [];
        const limits = bands.map(({ below }) => below);
        expect(limits, marker.id).toEqual([...limits].sort((a, b) => a - b));
        if (bands.length > 0) expect(limits.at(-1)).toBe(Infinity);
      }
      expect(marker.bands ?? marker.dependsOnLab, marker.id).toBeTruthy();
    }
  });

  it('erreicht jeden Blutwert über die Listen', () => {
    expect(MARKER_GROUPS.flatMap(([, ids]) => ids).sort()).toEqual(
      MARKERS.map(({ id }) => id).sort(),
    );
    expect(findTheme('gibt-es-nicht')).toBeUndefined();
  });
});

describe('Datenbank', () => {
  it('enthält die neuen Werte in der richtigen Spalte', () => {
    const brazil = FOODS.find(({ id }) => id === 279);
    const salmon = FOODS.find(({ id }) => id === 13354);
    expect(brazil && toMealItem(brazil).per100.Se).toBe(230);
    expect(salmon?.per100.omega3).toBeGreaterThan(900);
    expect(FOODS.every((food) => VALUE_KEYS.every((key) => food.per100[key] !== undefined))).toBe(
      true,
    );
  });

  it('kennt zu jedem Nährstoff der Themen gute Quellen', () => {
    for (const [key] of THEMES.flatMap(({ roles }) => roles)) {
      if (key === 'satFat' || key === 'salt' || key === 'kcal') continue;
      const sources = sourcesOf(key);
      expect(sources.length, key).toBeGreaterThanOrEqual(3);
      // Eine gute Quelle deckt mit einer Portion mindestens 5 % des Bedarfs.
      for (const { amount, name } of sources) {
        expect(amount / targets[key], `${key} ${name}`).toBeGreaterThan(0.05);
      }
    }
  });
});

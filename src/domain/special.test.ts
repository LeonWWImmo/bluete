import { describe, expect, it } from 'vitest';
import { isSuitable, reasonToAvoid } from './avoid';
import {
  groupsFor,
  haemoglobinDrop,
  rate,
  rateLatest,
  type BloodValue,
  type MarkerId,
  type Person,
} from './bloodMarkers';
import { rulesFor, type Conditions } from './conditions';
import { shiftDay } from './days';
import { drinksInMeals } from './drinks';
import { findFood, toMealItem } from './foods';
import type { Meal, MealItem } from './meals';
import { dailyNeeds, type Profile } from './needs';
import { handPortions } from './portions';
import { itemsForServings, kcalPerServing } from './recipes';
import { reviewWeek } from './review';
import { calibrate, notableLoss, type Weight } from './weight';

const profile: Profile = {
  sex: 'w',
  birthYear: 1996,
  heightCm: 168,
  weightKg: 62,
  activity: 1.6,
  goal: 'halten',
};
const needsWith = (conditions: Conditions) => dailyNeeds({ ...profile, conditions }).targets;
const itemOf = (id: number, grams: number): MealItem => {
  const food = findFood(id);
  if (!food) throw new Error('Testdaten fehlen');
  return toMealItem(food, grams);
};
const TODAY = '2026-12-30';
const mealOn = (day: string, items: MealItem[]): Meal => ({
  id: day,
  day,
  eatenAt: 0,
  title: 'Test',
  items,
  status: 'ready',
});

describe('Sichelzellkrankheit', () => {
  const usual = needsWith({});

  it('braucht mehr Energie und Folat', () => {
    const ss = needsWith({ sickleCell: true });
    expect(ss.kcal).toBeGreaterThan(usual.kcal * 1.08);
    expect(ss.B9).toBe(400);
    expect(ss.D).toBe(40);
  });

  it('meldet Eisen nie als Lücke und verlangt mehr Trinken', () => {
    expect(rulesFor({ sickleCell: true })).toMatchObject({ neutral: ['Fe'], drinkMl: 3000 });
  });

  it('rechnet ohne die Krankheit wie üblich', () => {
    expect(needsWith({ sickleCell: false })).toEqual(usual);
  });

  it('empfiehlt bei kranken Nieren kein Kalium', () => {
    expect(rulesFor({ kidneys: true }).neutral).toEqual(['K']);
    expect(rulesFor({ sickleCell: true, kidneys: true }).neutral).toEqual(['Fe', 'K']);
  });

  it('überlässt die Trinkmenge bei kranken Nieren der Praxis', () => {
    expect(rulesFor({ sickleCell: true, kidneys: true }).drinkMl).toBe(1500);
    expect(rulesFor({ sickleCell: true, kidneys: true, drinkMl: 2200 }).drinkMl).toBe(2200);
  });
});

describe('Blutbild', () => {
  const healthy: Person = { sex: 'w', age: 30, phase: 'periode' };
  const sick: Person = { ...healthy, conditions: { sickleCell: true } };

  it('beruhigt bei Sichelzellkrankheit nicht über sehr auffällige Werte hinweg', () => {
    const levelOf = (marker: MarkerId, value: number, unit: string, lab = {}) =>
      rate({ ...valueOf(marker, value, unit), ...lab }, sick)?.band?.level;
    expect(levelOf('leukozyten', 14, 'G/l')).toBe('beobachten');
    expect(levelOf('leukozyten', 45, 'G/l')).toBe('abklaeren');
    expect(levelOf('leukozyten', 45, 'G/l', { labMin: 4, labMax: 10 })).toBe('abklaeren');
    expect(levelOf('haematokrit', 25, '%')).toBe('beobachten');
    expect(levelOf('haematokrit', 12, '%')).toBe('abklaeren');
    expect(levelOf('haematokrit', 0.12, 'l/l', { labMin: 0.36, labMax: 0.44 })).toBe('abklaeren');
  });
  const valueOf = (marker: MarkerId, value: number, unit: string, day = TODAY): BloodValue => ({
    id: marker + day,
    marker,
    day,
    value,
    unit,
  });
  const levelOf = (entry: BloodValue, person: Person) => rate(entry, person)?.band?.level;

  it('ordnet Hämoglobin 85 g/l nur bei Sichelzellkrankheit als üblich ein', () => {
    expect(levelOf(valueOf('haemoglobin', 85, 'g/l'), healthy)).toBe('abklaeren');
    expect(levelOf(valueOf('haemoglobin', 85, 'g/l'), sick)).toBe('gut');
  });

  it('bewertet HbA1c bei Sichelzellkrankheit nicht', () => {
    expect(levelOf(valueOf('hba1c', 6.8, '%'), healthy)).toBeDefined();
    expect(levelOf(valueOf('hba1c', 6.8, '%'), sick)).toBeUndefined();
  });

  it('warnt, wenn Hämoglobin rasch um 20 g/l fällt', () => {
    const before = [
      valueOf('haemoglobin', 86, 'g/l', '2026-08-01'),
      valueOf('haemoglobin', 8.4, 'g/dl', '2026-10-01'),
    ];
    const fallen = [...before, valueOf('haemoglobin', 62, 'g/l')];
    expect(haemoglobinDrop(fallen, sick)).toEqual({ usual: 86, drop: 24 });
    expect(haemoglobinDrop([...before, valueOf('haemoglobin', 80, 'g/l')], sick)).toBeNull();
    expect(haemoglobinDrop(fallen, healthy)).toBeNull();
    expect(rateLatest(fallen, sick)?.band?.level).toBe('abklaeren');
  });

  it('zeigt die Hämoglobin-Formen nur, wenn sie eine Rolle spielen', () => {
    const idsFor = (person: Person) => groupsFor(person).flatMap(([, ids]) => ids);
    expect(idsFor(sick)).toContain('hbs');
    expect(idsFor(healthy)).not.toContain('hbs');
    expect(new Set(idsFor(sick)).size).toBe(idsFor(sick).length);
  });
});

describe('Unverträglichkeiten', () => {
  it.each([
    ['Vollmilch', 'Laktose'],
    ['Milch, laktosefrei', null],
    ['Kokosmilch', null],
    ['Spaghetti Carbonara', null],
  ])('%s bei Laktose: %s', (name, reason) => {
    expect(reasonToAvoid(name, { avoid: ['laktose'] })).toBe(reason);
  });

  it('kennt eigene Wörter und prüft jeden Namen', () => {
    expect(reasonToAvoid('Rosenkohl, gekocht', { dislikes: ['rosenkohl'] })).toBe('rosenkohl');
    expect(isSuitable(['Salat', 'Crevetten'], { avoid: ['meeresfruechte'] })).toBe(false);
  });
});

describe('Gewicht', () => {
  const targets = needsWith({});
  // 400 g Reis und 200 g Mandeln: genug für einen vollständigen Tag, jeden Tag gleich viel.
  const plate = [itemOf(1066, 400), itemOf(273, 200)];
  const eaten = mealOn(TODAY, plate);
  const meals = Array.from({ length: 28 }, (_, index) =>
    mealOn(shiftDay(TODAY, -index - 1), plate),
  );
  const weightsWith = (kgPerDay: number): Weight[] =>
    [28, 21, 14, 7, 0].map((ago) => ({
      day: shiftDay(TODAY, -ago),
      kg: 62 + (28 - ago) * kgPerDay,
    }));
  const kcal = eaten.items.reduce(
    (sum, { per100, grams }) => sum + ((per100.kcal ?? 0) * grams) / 100,
    0,
  );

  it('schliesst bei stabilem Gewicht vom Essen auf den Verbrauch', () => {
    const result = calibrate(weightsWith(0), meals, targets, kcal, TODAY);
    expect(result?.usedKcal).toBeCloseTo(kcal, -2);
    expect(result?.adjust).toBe(0);
  });

  it('erkennt einen höheren Verbrauch, wenn das Gewicht sinkt, und begrenzt ihn', () => {
    expect(calibrate(weightsWith(-0.03), meals, targets, kcal, TODAY)?.adjust).toBe(230);
    expect(calibrate(weightsWith(-0.2), meals, targets, kcal, TODAY)?.adjust).toBe(400);
  });

  it('rät nicht, solange Angaben fehlen', () => {
    expect(calibrate(weightsWith(0).slice(3), meals, targets, kcal, TODAY)).toBeNull();
    expect(calibrate(weightsWith(0), meals.slice(0, 5), targets, kcal, TODAY)).toBeNull();
  });

  it('fällt bei fünf Prozent Verlust auf', () => {
    const loss = (kg: number) =>
      notableLoss(
        [
          { day: '2026-09-01', kg: 62 },
          { day: TODAY, kg },
        ],
        TODAY,
      );
    expect(loss(58)).toBeCloseTo(0.065, 2);
    expect(loss(61)).toBeNull();
  });
});

describe('Portionen und Rezepte', () => {
  it('bietet passende Handmasse an', () => {
    const labels = (id: number) =>
      handPortions({ foodId: id, name: findFood(id)?.name ?? '' }).map(({ label }) => label);
    expect(labels(273)).toContain('Handvoll');
    expect(labels(13276)).toContain('Handfläche');
    expect(labels(600)).toContain('Esslöffel');
  });

  it('rechnet ein Rezept auf die gegessenen Portionen um', () => {
    const recipe = {
      id: 'a',
      title: 'Reis',
      servings: 4,
      items: [itemOf(1066, 800)],
      createdAt: 0,
    };
    expect(itemsForServings(recipe, 1.5)[0].grams).toBe(300);
    expect(kcalPerServing(recipe)).toBeCloseTo((findFood(1066)?.per100.kcal ?? 0) * 2, 5);
  });

  it('zählt Wasser aus Mahlzeiten, aber keinen Reis', () => {
    expect(drinksInMeals([mealOn(TODAY, [itemOf(1066, 200)])])).toBe(0);
  });
});

describe('Wochenrückblick', () => {
  const targets = needsWith({});
  const days = (from: number, count: number, items: MealItem[]) =>
    Array.from({ length: count }, (_, index) => mealOn(shiftDay(TODAY, -from - index), items));
  const rice = itemOf(1066, 1200);
  const almonds = itemOf(273, 200);

  it('vergleicht nur vollständige Tage mit der Woche davor', () => {
    const review = reviewWeek(
      [...days(1, 7, [rice, almonds]), ...days(8, 7, [rice])],
      [],
      targets,
      TODAY,
    );
    expect(review?.days).toBe(7);
    expect(review?.better.length).toBeGreaterThan(0);
    expect(review?.worse).toEqual([]);
  });

  it('lässt heute weg und vergleicht nicht mit einem einzigen Tag', () => {
    expect(reviewWeek(days(0, 1, [rice]), [], targets, TODAY)).toBeNull();
    const review = reviewWeek(
      [...days(1, 5, [rice, almonds]), ...days(8, 1, [rice])],
      [],
      targets,
      TODAY,
    );
    expect(review?.better).toEqual([]);
  });

  it('nennt neutrale Nährstoffe weder als Lücke noch als Veränderung', () => {
    const review = reviewWeek(days(1, 7, [rice]), [], targets, TODAY, ['Fe', 'C', 'D']);
    const keys = review?.shortages.map(({ key }) => key);
    expect(keys).not.toContain('Fe');
    expect(keys).not.toContain('C');
  });
});

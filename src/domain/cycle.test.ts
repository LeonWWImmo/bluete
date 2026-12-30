import { describe, expect, it } from 'vitest';
import { shiftDay } from './days';
import {
  cycleNotes,
  cycleStatus,
  expectedDays,
  focusOfCycle,
  periodsOf,
  rhythmOf,
  type CycleDay,
  type Flow,
} from './cycle';

const bleed = (start: string, count: number, flow: Flow = 'mittel'): CycleDay[] =>
  Array.from({ length: count }, (_, index) => ({
    day: shiftDay(start, index),
    flow,
    symptoms: [],
  }));

describe('Perioden erkennen', () => {
  it('fasst Tage zusammen und verzeiht einen vergessenen Tag', () => {
    const days = [...bleed('2026-12-01', 2), ...bleed('2026-12-04', 1)];
    expect(periodsOf(days)).toEqual([{ start: '2026-12-01', end: '2026-12-04' }]);
  });

  it('zählt spontane Blutungen nicht als neuen Zyklus', () => {
    const days = [
      ...bleed('2026-12-01', 5),
      ...bleed('2026-12-12', 1, 'leicht'),
      ...bleed('2026-12-20', 2, 'schmier'),
    ];
    expect(periodsOf(days)).toHaveLength(1);
  });

  it('kommt mit Einträgen in beliebiger Reihenfolge zurecht', () => {
    const days = [...bleed('2026-12-01', 3), ...bleed('2026-11-03', 3)].reverse();
    expect(periodsOf(days).map(({ start }) => start)).toEqual(['2026-11-03', '2026-12-01']);
  });
});

describe('Rhythmus', () => {
  it('nimmt ohne Erfahrung 28 Tage an', () => {
    expect(rhythmOf(periodsOf(bleed('2026-12-01', 5)), '2026-12-20')).toMatchObject({
      cycleDays: 28,
      periodDays: 5,
      measured: 0,
    });
  });

  it('lernt aus den letzten Zyklen und überspringt vergessene Monate', () => {
    const days = ['2026-06-01', '2026-07-01', '2026-10-01', '2026-10-31', '2026-11-30'].flatMap(
      (start) => bleed(start, 4),
    );
    expect(rhythmOf(periodsOf(days), '2026-12-20')).toMatchObject({
      cycleDays: 30,
      periodDays: 4,
      measured: 3,
    });
  });
});

describe('Stand im Zyklus', () => {
  const days = bleed('2026-12-01', 5);
  it.each([
    ['2026-12-01', 'periode', 1],
    ['2026-12-05', 'periode', 5],
    ['2026-12-06', 'erste', 6],
    ['2026-12-14', 'erste', 14],
    ['2026-12-15', 'zweite', 15],
    ['2026-12-28', 'zweite', 28],
    ['2026-12-29', 'faellig', 29],
  ])('am %s: %s', (today, phase, cycleDay) => {
    expect(cycleStatus(days, today)).toMatchObject({ phase, cycleDay, nextStart: '2026-12-29' });
  });

  it('rät nicht, wenn der letzte Eintrag lange her ist oder fehlt', () => {
    expect(cycleStatus([], '2026-12-01')).toBeNull();
    expect(cycleStatus(days, '2027-03-15')).toBeNull();
  });

  it('zeichnet den Rest der Periode und die nächsten vor, nie die Vergangenheit', () => {
    const expected = expectedDays(bleed('2026-12-01', 2), '2026-12-02');
    expect(expected.has('2026-12-01')).toBe(false);
    expect(expected.has('2026-12-04')).toBe(true);
    expect(expected.has('2026-12-29')).toBe(true);
    expect(expected.has('2026-12-10')).toBe(false);
  });
});

describe('Hinweise', () => {
  it('meldet starke, lange und ausbleibende Perioden', () => {
    expect(cycleNotes(bleed('2026-12-01', 3, 'stark'), '2026-12-10')[0]).toContain('Eisen');
    expect(cycleNotes(bleed('2026-12-01', 9), '2026-12-10')[0]).toContain('Eisen');
    expect(cycleNotes(bleed('2026-08-01', 5), '2026-12-10')[0]).toContain('drei Monaten');
    expect(cycleNotes(bleed('2026-12-01', 5), '2026-12-10')).toEqual([]);
  });

  it('meldet sehr lange Zyklen', () => {
    const days = ['2026-08-01', '2026-09-15', '2026-10-30'].flatMap((start) => bleed(start, 4));
    expect(cycleNotes(days, '2026-11-10').join()).toContain('35 Tage');
  });
});

it('Beschwerden lenken die Vorschläge mit', () => {
  const today: CycleDay = { day: '2026-12-02', flow: 'stark', symptoms: ['kraempfe'] };
  expect(focusOfCycle(cycleStatus(bleed('2026-12-01', 2), '2026-12-02'), today)).toEqual([
    'Fe',
    'C',
    'omega3',
    'omega3',
  ]);
  expect(focusOfCycle(null, undefined)).toEqual([]);
});

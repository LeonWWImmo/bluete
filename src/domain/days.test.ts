import { expect, it } from 'vitest';
import { dayKey, isDayKey, monthGrid, parseDay, shiftDay, timeOnDay } from './days';

it('dayKey nutzt den lokalen Kalendertag', () => {
  expect(dayKey(new Date(2026, 11, 29, 0, 30))).toBe('2026-12-29');
  expect(dayKey(parseDay('2026-02-01'))).toBe('2026-02-01');
});

it('isDayKey lehnt ungültige Tage ab', () => {
  expect(isDayKey('2026-12-29')).toBe(true);
  expect(isDayKey('2026-02-30')).toBe(false);
  expect(isDayKey('heute')).toBe(false);
});

it('monthGrid beginnt am Montag', () => {
  // 1. Dezember 2026 ist ein Dienstag, 1. Februar 2026 ein Sonntag.
  expect(monthGrid(2026, 11)).toMatchObject({ leadingBlanks: 1 });
  expect(monthGrid(2026, 1).leadingBlanks).toBe(6);
  expect(monthGrid(2028, 1).days).toHaveLength(29);
});

it('timeOnDay trägt vergangene Tage mittags ein, heute jetzt', () => {
  const now = new Date(2026, 11, 30, 9, 15);
  expect(timeOnDay('2026-12-30', now)).toBe(now.getTime());
  expect(new Date(timeOnDay('2026-12-28', now))).toEqual(new Date(2026, 11, 28, 12));
});

it('shiftDay rechnet über Monate und die Zeitumstellung hinweg', () => {
  expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
  expect(shiftDay('2026-03-28', 2)).toBe('2026-03-30');
});

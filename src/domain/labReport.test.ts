import { expect, it } from 'vitest';
import { parseLabReport } from './labReport';
import { linesOf } from './recipeText';

const TODAY = '2026-12-30';
const read = (text: string) => parseLabReport(linesOf(text), TODAY);

it('liest einen Schweizer Befund mit Datum, Einheiten und Referenzbereich', () => {
  const { day, findings } = read(`Labor Muster AG
Geb. 03.04.1990
Entnahme 12.11.2026 08:15
Hämoglobin 84 g/l 120 - 160
Hämatokrit 0.25 l/l 0.36 - 0.46
MCV 92 fl 80-100
MCHC 334 g/l 310-360
Leukozyten 11.8 G/l 4.0 - 10.0
Thrombozyten 412 G/l 150 - 400
Retikulozyten 9.5 % 0.5 - 2.0
Ferritin 640 µg/l 30-300
LDH 420 U/l < 250
eGFR 105 ml/min > 90
CRP 6 mg/l < 5`);
  expect(day).toBe('2026-11-12');
  expect(Object.fromEntries(findings.map(({ marker, value }) => [marker, value]))).toEqual({
    haemoglobin: 84,
    haematokrit: 0.25,
    mcv: 92,
    mchc: 334,
    leukozyten: 11.8,
    thrombozyten: 412,
    retikulozyten: 9.5,
    ferritin: 640,
    ldh: 420,
    egfr: 105,
    crp: 6,
  });
  expect(findings.find(({ marker }) => marker === 'haematokrit')).toMatchObject({
    unit: 'l/l',
    labMin: 0.36,
    labMax: 0.46,
  });
  expect(findings.find(({ marker }) => marker === 'ldh')).toMatchObject({ labMax: 250 });
});

it('verwechselt HbS, HbF, HbA1c und Hämoglobin nicht', () => {
  const { findings } = read('Hb 8,4 g/dl\nHbS 78 %\nHb F 12.5 %\nHbA1c 4.1 %');
  expect(findings.map(({ marker, value, unit }) => [marker, value, unit])).toEqual([
    ['haemoglobin', 8.4, 'g/dl'],
    ['hbs', 78, '%'],
    ['hbf', 12.5, '%'],
    ['hba1c', 4.1, '%'],
  ]);
});

it('kommt mit Zehnerpotenzen als Einheit zurecht', () => {
  const { findings } = read('Erythrozyten 2.9 10^12/l 4.0-5.0\nLeukozyten 9,8 10^9/l 4-10');
  expect(findings.map(({ marker, value, unit }) => [marker, value, unit])).toEqual([
    ['erythrozyten', 2.9, 'T/l'],
    ['leukozyten', 9.8, 'G/l'],
  ]);
});

it('lässt Unmögliches und Anteile weg und kein Datum aus der Zukunft zu', () => {
  const { day, findings } = read('Druck 01.02.2027\nHämoglobin 9999 g/l\nNeutrophile 55 %');
  expect(day).toBeNull();
  expect(findings).toEqual([]);
});

it('findet die Entnahme neben dem Geburtsdatum und verlorene Dezimalpunkte', () => {
  const report = parseLabReport(
    linesOf('Geburtsdatum: 03.04.1996 Entnahme: 14.12.2026\nRetikulozyten 1.4 % 05-20'),
    '2026-12-30',
  );
  expect(report.day).toBe('2026-12-14');
  expect(report.findings[0]).toMatchObject({ value: 1.4, labMin: 0.5, labMax: 2 });
  expect(parseLabReport(linesOf('geb. 03.04.1996'), '2026-12-30').day).toBeNull();
});

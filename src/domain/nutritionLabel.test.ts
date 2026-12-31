import { describe, expect, it } from 'vitest';
import { parseNutritionLabel } from './nutritionLabel';

const read = (...lines: string[]) => parseNutritionLabel(lines.map((text) => ({ text })));

describe('parseNutritionLabel', () => {
  it('liest eine deutsche Tabelle', () => {
    expect(
      read(
        'Nährwerte pro 100 ml',
        'Energie 180 kJ / 42 kcal',
        'Fett 0 g',
        'davon gesättigte Fettsäuren 0 g',
        'Kohlenhydrate 10,6 g',
        'davon Zucker 10,6 g',
        'Eiweiss 0 g',
        'Salz < 0,01 g',
      ),
    ).toEqual({ kcal: 42, fat: 0, satFat: 0, carbs: 10.6, sugar: 10.6, protein: 0, salt: 0 });
  });

  it('kommt mit drei Sprachen in einer Zeile zurecht', () => {
    expect(
      read(
        'Energie / Énergie / Energia 1590 kJ (380 kcal)',
        'Fett / Matières grasses / Grassi 12 g',
        'davon gesättigte Fettsäuren / dont acides gras saturés / di cui acidi grassi saturi 2,4 g',
        'Kohlenhydrate / Glucides / Carboidrati 55 g',
        'davon Zucker / dont sucres / di cui zuccheri 21 g',
        'Ballaststoffe / Fibres alimentaires / Fibre 7,1 g',
        'Eiweiss / Protéines / Proteine 9,5 g',
        'Salz / Sel / Sale 0,35 g',
      ),
    ).toEqual({
      kcal: 380,
      fat: 12,
      satFat: 2.4,
      carbs: 55,
      sugar: 21,
      fiber: 7.1,
      protein: 9.5,
      salt: 0.35,
    });
  });

  it('nimmt die Spalte für 100 g, auch wenn die Portion zuerst steht', () => {
    const values = read(
      'pro Portion 30 g   pro 100 g',
      'Energie 478 kJ / 114 kcal 1593 kJ / 380 kcal',
      'Fett 3,6 g 12 g',
      'Eiweiss 2,9 g 9,5 g',
    );
    expect(values).toMatchObject({ kcal: 380, fat: 12, protein: 9.5 });
  });

  it('übergeht die Prozente des Tagesbedarfs', () => {
    expect(read('Fett 12 g 17 %', 'Zucker 8 g 9%')).toEqual({ fat: 12, sugar: 8 });
  });

  it('verzeiht typische Lesefehler', () => {
    expect(read('Eiweiß O,5 g', 'Kohlenhydrate 10,69', 'Salz 0, 02 g')).toEqual({
      protein: 0.5,
      carbs: 10.6,
      salt: 0.02,
    });
  });

  it('rechnet Kilojoule um und lässt Unsinn weg', () => {
    expect(read('Energie 1 590 kJ').kcal).toBe(380);
    expect(read('Kohlenhydrate 5 g', 'davon Zucker 50 g')).toEqual({ carbs: 5 });
    expect(read('Zutaten: Wasser, Zucker, Aroma')).toEqual({});
  });
});

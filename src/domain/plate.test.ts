import { expect, it } from 'vitest';
import { itemsFromIds } from './foods';
import { togglePart, type PlatePart } from './plate';

const part = (name: string, foodId: number, more: Partial<PlatePart> = {}): PlatePart => ({
  name,
  items: itemsFromIds([{ foodId, grams: 100 }]),
  ...more,
});
const rice = part('Reis', 1066, { family: 1 });
const brownRice = part('Vollreis', 1067, { family: 1 });
const broccoli = part('Broccoli', 1005);
const bowl = part('Bowl', 1535, { covers: ['Reis', 'Vollreis'] });
const parts = [rice, brownRice, broccoli, bowl];
const idsAfter = (plate: PlatePart[], tapped: PlatePart) =>
  togglePart(
    plate.flatMap(({ items }) => items),
    tapped,
    parts,
  ).map(({ foodId }) => foodId);

it('tauscht eine ähnliche Sorte aus', () => {
  expect(idsAfter([rice, broccoli], brownRice)).toEqual([1005, 1067]);
});

it('ersetzt beim Antippen eines Gerichts, was darin schon steckt', () => {
  expect(idsAfter([rice, broccoli], bowl)).toEqual([1005, 1535]);
});

it('lässt eine zusätzliche Beilage zum Gericht zu', () => {
  expect(idsAfter([bowl], rice)).toEqual([1535, 1066]);
});

it('nimmt einen Begriff beim zweiten Antippen wieder weg', () => {
  expect(idsAfter([rice, broccoli], rice)).toEqual([1005]);
});

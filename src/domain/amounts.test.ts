import { expect, it } from 'vitest';
import { formatAmount, formatMl } from './amounts';
import { itemsFromIds } from './foods';
import { describeDrinking } from './drinks';

const amountOf = (foodId: number, grams: number) =>
  formatAmount(itemsFromIds([{ foodId, grams }])[0]);

it('Getränke stehen in ml oder l, Essen in g', () => {
  expect(amountOf(64, 300)).toBe('300 ml');
  expect(amountOf(64, 1500)).toBe('1.5 l');
  expect(amountOf(52, 180)).toBe('180 g');
  expect(amountOf(1005, 1200)).toBe('1200 g');
  expect(formatAmount({ foodId: 'ean:1', name: 'Cola', grams: 330, drink: true })).toBe('330 ml');
  expect(formatMl(1000)).toBe('1 l');
});

it('sagt beim Trinken, wie viele Gläser noch fehlen', () => {
  expect(describeDrinking(0, 1500, 200)).toContain('noch 8 Gläser');
  expect(describeDrinking(1400, 1500, 200)).toContain('noch 1 Glas.');
  expect(describeDrinking(1500, 1500, 200)).toContain('Ziel ist erreicht');
});

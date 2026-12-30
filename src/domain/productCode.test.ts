import { describe, expect, it } from 'vitest';
import { extractProductCode, isProductCode } from './productCode';

describe('Produktnummern', () => {
  it.each([
    ['7610000000004', '7610000000004'],
    ['07610000000004', '7610000000004'],
    ['7610000000005', null],
    ['https://id.gs1.org/01/07610000000004/10/ABC', '7610000000004'],
    ['https://marke.ch/p?gtin=7610000000004&x=1', '7610000000004'],
    ['(01)07610000000004(17)270101', '7610000000004'],
    ['\u001d010761000000000417270101', '7610000000004'],
    ['https://marke.ch/produkt/7610000000004/rezepte', '7610000000004'],
    ['https://example.com/menu', null],
    ['https://example.com/?t=1767052800000', null],
  ])('%s', (text, expected) => {
    expect(extractProductCode(text)).toBe(expected);
  });

  it('kennt kurze Nummern und lehnt Vertipper ab', () => {
    expect(isProductCode('96385074')).toBe(true);
    expect(isProductCode('96385075')).toBe(false);
    expect(isProductCode('123')).toBe(false);
  });
});

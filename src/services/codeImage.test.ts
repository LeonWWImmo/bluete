import { expect, it } from 'vitest';
import { sharpenRows } from './codeImage';

const imageOf = (row: number[]) =>
  ({
    data: Uint8ClampedArray.from(row.flatMap((value) => [value, value, value, 255])),
    width: row.length,
    height: 1,
  }) as unknown as ImageData;
const rowOf = ({ data }: ImageData) => Array.from(data).filter((_, i) => i % 4 === 0);

it('sharpenRows macht verschwommene Striche wieder kräftig', () => {
  const image = imageOf([200, 200, 140, 120, 140, 200, 200, 140, 120, 140, 200, 200]);
  sharpenRows(image, 3, 2);
  const row = rowOf(image);
  expect(row[3]).toBeLessThan(80);
  expect(row[5]).toBeGreaterThan(220);
});

it('sharpenRows lässt eine leere Fläche unverändert', () => {
  const image = imageOf([90, 90, 90, 90, 90]);
  sharpenRows(image, 2, 3);
  expect(rowOf(image)).toEqual([90, 90, 90, 90, 90]);
});

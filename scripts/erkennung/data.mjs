/** Lädt Bildvektoren und ordnet jedem Foto die Begriffe aus dem Katalog zu. */
import { existsSync, readFileSync } from 'node:fs';
import { CATALOG } from './catalog.mjs';

const FOLDER = 'data/source/fotos';
/** Zusammenhängender Block, damit fast gleiche Fotos derselben Person nicht in beiden Teilen sind. */
const FR_CHECK = { part: 'fr-train3', rows: 4000 };
const F101_EVERY = 10;

const entryOf = new Map(
  CATALOG.flatMap(({ labels }, index) => labels.map((label) => [label, index])),
);
/** Begriffe mit Fotos aus Food-101. Für alle anderen sagt ein Foto von dort nichts aus. */
export const HAS_101 = CATALOG.map(({ labels }) =>
  labels.some((label) => label.startsWith('101:')),
);

const parquetNames = JSON.parse(readFileSync('scripts/erkennung/food101.json', 'utf8'));

function loadPart(part, model) {
  const base = `${FOLDER}/${part}.${model}`;
  if (!existsSync(`${base}.json`)) return null;
  const rows = JSON.parse(readFileSync(`${base}.json`, 'utf8'));
  const bytes = readFileSync(`${base}.bin`);
  const vectors = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const dim = vectors.length / rows.length;
  for (let row = 0; row < rows.length; row += 1) {
    const vector = vectors.subarray(row * dim, (row + 1) * dim);
    const length = Math.hypot(...vector) || 1;
    for (let i = 0; i < dim; i += 1) vector[i] /= length;
  }
  return { rows, vectors, dim };
}

/** @returns {{train: Sample[], check: Sample[], check101: Sample[], dim: number}} */
export function loadData(model) {
  const sets = { train: [], check: [], check101: [], dim: 0 };
  for (const part of [
    'fr-train0',
    'fr-train1',
    'fr-train2',
    'fr-train3',
    'f101-val0',
    'f101-val1',
    'f101-val2',
  ]) {
    const loaded = loadPart(part, model);
    if (!loaded) continue;
    const { rows, vectors, dim } = loaded;
    sets.dim = dim;
    const is101 = part.startsWith('f101');
    rows.forEach((row, index) => {
      const names = is101
        ? [`101:${parquetNames[row.label]}`]
        : row.name_label.split(';').map((name) => name.trim());
      const labels = [...new Set(names.flatMap((name) => entryOf.get(name) ?? []))];
      if (labels.length === 0) return;
      const sample = { vector: vectors.subarray(index * dim, (index + 1) * dim), labels, is101 };
      if (is101) (index % F101_EVERY === 0 ? sets.check101 : sets.train).push(sample);
      else if (part === FR_CHECK.part && index < FR_CHECK.rows) sets.check.push(sample);
      else sets.train.push(sample);
    });
  }
  return sets;
}

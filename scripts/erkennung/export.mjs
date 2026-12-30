/** Schreibt die trainierten Gewichte so, wie die App sie lädt: gerundet auf ganze Zahlen (Int8). */
import { readFileSync, writeFileSync } from 'node:fs';
import { CATALOG, COVERS, FAMILY } from './catalog.mjs';

/** Kürzt jede Zeile auf 255 Stufen, kleine Gewichte fallen weg. Das misst sich etwas besser.
 * `scale` macht daraus wieder die ursprüngliche Grösse. */
export function quantize(weights) {
  return weights.map((row) => {
    const dim = row.length - 1;
    let largest = 0;
    for (let i = 0; i < dim; i += 1) largest = Math.max(largest, Math.abs(row[i]));
    const scale = largest / 127;
    return { scale, bias: row[dim], values: Int8Array.from(row.slice(0, dim), (w) => w / scale) };
  });
}

/** Liest die Gewichte aus der App-Datei zurück, damit die Messung genau das prüft, was die App nutzt. */
export function importHead(source = 'src/data/recognition.json') {
  const { dimensions: dim, entries, weights } = JSON.parse(readFileSync(source, 'utf8'));
  const values = new Int8Array(Buffer.from(weights, 'base64'));
  return entries.map(({ scale, bias }, row) => {
    const out = new Float32Array(dim + 1);
    for (let i = 0; i < dim; i += 1) out[i] = values[row * dim + i] * scale;
    out[dim] = bias;
    return out;
  });
}

export function exportHead(weights, threshold, target = 'src/data/recognition.json') {
  const rows = quantize(weights);
  const bytes = Buffer.concat(rows.map(({ values }) => Buffer.from(values.buffer)));
  const entries = CATALOG.map(({ name, items, labels }, index) => ({
    name,
    items,
    scale: Number(rows[index].scale.toPrecision(6)),
    bias: Number(rows[index].bias.toFixed(4)),
    ...(FAMILY[index] >= 0 && { family: FAMILY[index] }),
    ...(labels.length === 0 && { onlySuggest: true }),
    ...(COVERS.has(name) && { covers: COVERS.get(name) }),
  }));
  const head = {
    dimensions: rows[0].values.length,
    threshold,
    entries,
    weights: bytes.toString('base64'),
  };
  writeFileSync(target, JSON.stringify(head));
  return readFileSync(target).length;
}

import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { CATALOG } from './catalog.mjs';
import { HAS_101 } from './data.mjs';

const WORKERS = Math.max(1, availableParallelism() - 3);

/** Streckung der Merkmale: Normierte Vektoren haben Werte um 0,03, damit lernt Adam zu langsam. */
export function scalerOf(samples, dim) {
  const mean = new Float64Array(dim);
  const square = new Float64Array(dim);
  for (const { vector } of samples) {
    for (let i = 0; i < dim; i += 1) {
      mean[i] += vector[i] / samples.length;
      square[i] += vector[i] ** 2 / samples.length;
    }
  }
  return { mean, std: square.map((value, i) => Math.sqrt(value - mean[i] ** 2) + 1e-6) };
}

/** Ergebnis: pro Begriff `dim` Gewichte und ein Versatz, direkt für normierte Bildvektoren. */
export async function train(samples, dim, options = {}) {
  const { epochs = 8, rate = 0.002, decay = 0.02, weight101 = 0.5, unsure101 = 0.15 } = options;
  const { mean, std } = scalerOf(samples, dim);
  const x = new Float32Array(new SharedArrayBuffer(samples.length * dim * 4));
  samples.forEach(({ vector }, row) => {
    for (let i = 0; i < dim; i += 1) x[row * dim + i] = (vector[i] - mean[i]) / std[i];
  });
  const shared = {
    x,
    dim,
    epochs,
    rate,
    decay,
    weight101,
    unsure101,
    labels: samples.map(({ labels }) => labels),
    is101: samples.map(({ is101 }) => is101),
    has101: HAS_101,
  };
  const groups = Array.from({ length: WORKERS }, () => []);
  CATALOG.map(({ labels }, index) => ({ labels, index }))
    .filter(({ labels }) => labels.length > 0)
    .forEach(({ index }, place) => groups[place % WORKERS].push(index));
  const weights = [];
  await Promise.all(
    groups.map(
      (classes) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
            workerData: { ...shared, classes },
          });
          worker.once('error', reject);
          worker.once('message', (result) => {
            result.forEach((w, i) => {
              const out = new Float32Array(dim + 1);
              out[dim] = w[dim];
              for (let k = 0; k < dim; k += 1) {
                out[k] = w[k] / std[k];
                out[dim] -= (w[k] * mean[k]) / std[k];
              }
              weights[classes[i]] = out;
            });
            resolve();
          });
        }),
    ),
  );
  return weights;
}

export function predict(weights, vector) {
  const dim = vector.length;
  return weights.map((w) => {
    let z = w[dim];
    for (let i = 0; i < dim; i += 1) z += w[i] * vector[i];
    return 1 / (1 + Math.exp(-z));
  });
}

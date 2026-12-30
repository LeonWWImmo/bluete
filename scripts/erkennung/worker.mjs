/** Trainiert für einen Teil der Begriffe je eine logistische Regression (Adam, L2). */
import { parentPort, workerData } from 'node:worker_threads';

const { classes, x, labels, is101, has101, dim, epochs, rate, decay, weight101, unsure101 } =
  workerData;
const count = is101.length;
const BATCH = 256;
const weights = classes.map(() => new Float32Array(dim + 1));
const m = classes.map(() => new Float32Array(dim + 1));
const v = classes.map(() => new Float32Array(dim + 1));
const slot = new Map(classes.map((entry, index) => [entry, index]));
const targets = labels.map((entries) => entries.flatMap((entry) => slot.get(entry) ?? []));
weights.forEach((w) => (w[dim] = -5));

/** Alle Arbeiter mischen gleich, damit sich Läufe vergleichen lassen. */
let seed = 7;
const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const order = Uint32Array.from({ length: count }, (_, i) => i);

/** Vier Summen nebeneinander: So wartet der Prozessor nicht auf das letzte Zwischenergebnis. */
function dot(w, offset) {
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  for (let i = 0; i < dim; i += 4) {
    const at = offset + i;
    a += w[i] * x[at];
    b += w[i + 1] * x[at + 1];
    c += w[i + 2] * x[at + 2];
    d += w[i + 3] * x[at + 3];
  }
  return a + b + c + d;
}

let step = 0;
const steps = Math.ceil(count / BATCH) * epochs;
const gradient = new Float32Array(dim + 1);
const isTarget = new Uint8Array(BATCH);

for (let epoch = 0; epoch < epochs; epoch += 1) {
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let start = 0; start < count; start += BATCH) {
    const size = Math.min(BATCH, count - start);
    step += 1;
    const lr = rate * 0.5 * (1 + Math.cos((Math.PI * step) / steps));
    const c1 = 1 - 0.9 ** step;
    const c2 = 1 - 0.999 ** step;
    for (let c = 0; c < classes.length; c += 1) {
      const w = weights[c];
      gradient.fill(0);
      for (let b = 0; b < size; b += 1) isTarget[b] = targets[order[start + b]].includes(c) ? 1 : 0;
      for (let b = 0; b < size; b += 1) {
        const row = order[start + b];
        const y = isTarget[b];
        // Auf einem Foto aus Food-101 ist nur das Hauptgericht benannt. Dass etwas anderes fehlt,
        // ist wahrscheinlich, aber nicht sicher.
        const trust = !is101[row] ? 1 : y || has101[classes[c]] ? weight101 : unsure101;
        const offset = row * dim;
        const z = w[dim] + dot(w, offset);
        const error = (1 / (1 + Math.exp(-z)) - y) * trust;
        // Längst Gelerntes ändert nichts mehr und kostet nur Zeit.
        if (error > -1e-3 && error < 1e-3) continue;
        for (let i = 0; i < dim; i += 1) gradient[i] += error * x[offset + i];
        gradient[dim] += error;
      }
      const mc = m[c];
      const vc = v[c];
      for (let i = 0; i <= dim; i += 1) {
        const g = gradient[i] / size;
        mc[i] = 0.9 * mc[i] + 0.1 * g;
        vc[i] = 0.999 * vc[i] + 0.001 * g * g;
        w[i] -= lr * (mc[i] / c1 / (Math.sqrt(vc[i] / c2) + 1e-8) + (i < dim ? decay * w[i] : 0));
      }
    }
  }
}
parentPort.postMessage(weights);

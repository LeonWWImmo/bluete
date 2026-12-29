export type Vector = Float32Array | Int8Array;

export function normalizeVector(vector: Vector): Float32Array {
  const length = Math.hypot(...vector) || 1;
  return Float32Array.from(vector, (value) => value / length);
}

/** Für normierte Vektoren entspricht das der Kosinus-Ähnlichkeit. */
export const similarity = (a: Float32Array, b: Float32Array) =>
  a.reduce((sum, value, index) => sum + value * b[index], 0);

export interface Ranked<T> {
  entry: T;
  score: number;
}

export function rankBySimilarity<T>(
  target: Float32Array,
  entries: readonly T[],
  vectorOf: (entry: T) => Float32Array,
): Ranked<T>[] {
  return entries
    .map((entry) => ({ entry, score: similarity(target, vectorOf(entry)) }))
    .sort((a, b) => b.score - a.score);
}

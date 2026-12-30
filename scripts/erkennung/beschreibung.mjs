/** Gewichte für Gerichte ohne Fotos, aus dem Textvektor ihrer Beschreibung. */

/** Streckung aus SigLIP 2: So wird aus der Ähnlichkeit eine Wahrscheinlichkeit. */
const SCALE = 112;
/** Bei dieser Ähnlichkeit zeigt die App den Begriff mit `PROBABILITY` an. */
const QUANTILE = 0.995;
const PROBABILITY = 0.05;

/**
 * Wie nahe Fotos einem Text im Allgemeinen kommen, ist je nach Text verschieden. Darum zählt nicht
 * der Wert selbst, sondern ob ein Foto näher liegt als fast alle Trainingsfotos.
 */
export function weightsFromText(text, samples, options = {}) {
  const { quantile = QUANTILE, probability = PROBABILITY, scale = SCALE } = options;
  const dim = text.length;
  const near = Float64Array.from(samples, ({ vector }) => {
    let sum = 0;
    for (let i = 0; i < dim; i += 1) sum += vector[i] * text[i];
    return sum;
  }).sort();
  const border = near[Math.floor(quantile * (near.length - 1))];
  const weights = new Float32Array(dim + 1);
  for (let i = 0; i < dim; i += 1) weights[i] = text[i] * scale;
  weights[dim] = Math.log(probability / (1 - probability)) - border * scale;
  return weights;
}

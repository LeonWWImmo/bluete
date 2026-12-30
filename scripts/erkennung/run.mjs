/**
 * Trainiert die Fotoerkennung, misst sie an nie gesehenen Fotos und schreibt sie in die App.
 * Vorher einmal scripts/erkennung/alle.sh laufen lassen.
 */
import { loadData } from './data.mjs';
import { evaluate } from './evaluate.mjs';
import { exportHead } from './export.mjs';
import { predict, train } from './train.mjs';

const MODEL = 'siglip2-b16-q4';
/** Ab dieser Sicherheit trägt die App einen Begriff von selbst ein. */
const THRESHOLD = 0.45;

const { train: samples, check, check101, dim } = loadData(MODEL);
console.log(`Training mit ${samples.length} Fotos …`);
const weights = await train(samples, dim, { epochs: 6 });
const scores = (vector) => predict(weights, vector);
console.log(`Schweizer Alltagsfotos (${check.length})`, evaluate(check, scores, THRESHOLD));
console.log(`Food-101 (${check101.length})`, evaluate(check101, scores, THRESHOLD));
console.log(`Geschrieben: ${(exportHead(weights, THRESHOLD) / 1000).toFixed(0)} kB`);

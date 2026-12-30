/**
 * Trainiert die Fotoerkennung, misst sie an nie gesehenen Fotos und schreibt sie in die App.
 * Vorher einmal scripts/erkennung/alle.sh und texte.mjs laufen lassen. Mit --nur-messen bleibt das Training aus.
 */
import { readFileSync } from 'node:fs';
import { weightsFromText } from './beschreibung.mjs';
import { CATALOG } from './catalog.mjs';
import { loadData } from './data.mjs';
import { evaluate } from './evaluate.mjs';
import { exportHead, importHead } from './export.mjs';
import { predict, train } from './train.mjs';

const MODEL = 'siglip2-b16-q4';
/** Ab dieser Sicherheit trägt die App einen Begriff von selbst ein. */
const THRESHOLD = 0.45;

const { train: samples, check, check101, dim } = loadData(MODEL);
const isOnlyCheck = process.argv.includes('--nur-messen');
if (!isOnlyCheck) {
  console.log(`Training mit ${samples.length} Fotos …`);
  const weights = await train(samples, dim, { epochs: 6 });
  const texts = JSON.parse(readFileSync('data/source/modelle/texte.json', 'utf8'));
  CATALOG.forEach(({ name, labels }, index) => {
    if (labels.length === 0) weights[index] = weightsFromText(texts[name], samples);
  });
  console.log(`Geschrieben: ${(exportHead(weights, THRESHOLD) / 1000).toFixed(0)} kB`);
}

const shipped = importHead();
const scores = (vector) => predict(shipped, vector);
console.log(`Schweizer Alltagsfotos (${check.length})`, evaluate(check, scores, THRESHOLD));
console.log(`Food-101 (${check101.length})`, evaluate(check101, scores, THRESHOLD));

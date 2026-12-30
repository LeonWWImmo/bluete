/**
 * Gerichte ohne Trainingsfotos: SigLIP versteht auch Text. Der Vektor von "a photo of borscht" liegt
 * nahe bei Fotos von Borschtsch und dient als Gewicht.
 * Aufruf: node scripts/erkennung/texte.mjs
 */
import { writeFileSync } from 'node:fs';
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';
import { CATALOG } from './catalog.mjs';
import { MODELS } from './models.mjs';

export const TEXTS_FILE = 'data/source/modelle/texte.json';
const FRAMES = ['a photo of X.', 'a plate of X.', 'a close-up photo of X, food.', 'X'];

/** Zum Messen auch Gerichte, für die es Fotos gibt: So zeigt sich, wie gut Text allein ist. */
const nameOf = ({ labels, description }) =>
  description ??
  labels
    .find((label) => label.startsWith('101:'))
    ?.slice(4)
    .replaceAll('_', ' ');

const { id } = MODELS['siglip2-b16'];
const tokenizer = await AutoTokenizer.from_pretrained(id);
const model = await SiglipTextModel.from_pretrained(id, { dtype: 'fp16' });
const normalized = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
};

const texts = {};
for (const entry of CATALOG) {
  const name = nameOf(entry);
  if (!name) continue;
  const { pooler_output: output } = await model(
    tokenizer(
      // SigLIP wurde mit kleingeschriebenen Texten trainiert.
      FRAMES.map((frame) => frame.replace('X', name).toLowerCase()),
      { padding: 'max_length', max_length: 64, truncation: true },
    ),
  );
  const vectors = output.tolist().map(normalized);
  const sum = vectors[0].map((_, i) => vectors.reduce((total, vector) => total + vector[i], 0));
  texts[entry.name] = normalized(sum).map((value) => Number(value.toFixed(5)));
}
writeFileSync(TEXTS_FILE, JSON.stringify(texts));
console.log(`${Object.keys(texts).length} Beschreibungen übersetzt.`);

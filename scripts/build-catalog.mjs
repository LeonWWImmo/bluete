/**
 * Berechnet für jeden Eintrag aus data/catalog.mjs den CLIP-Textvektor.
 * Auf dem Handy läuft dadurch nur noch der Bildteil des Modells.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import { CATALOG } from '../data/catalog.mjs';

const MODEL = 'Xenova/clip-vit-base-patch32';
const TEMPLATES = [
  (dish) => `a photo of ${dish}.`,
  (dish) => `a photo of ${dish}, a type of food.`,
  (dish) => `a close-up photo of ${dish} on a table.`,
];

const foods = JSON.parse(await readFile('src/data/foods.json', 'utf8'));
const knownIds = new Set(foods.map(([id]) => id));
for (const [name, , items] of CATALOG) {
  for (const [id] of items) if (!knownIds.has(id)) throw new Error(`${name}: unbekannte ID ${id}`);
}

const normalize = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
};

const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'fp32' });

const sums = CATALOG.map(() => new Array(512).fill(0));
for (const template of TEMPLATES) {
  const inputs = tokenizer(
    CATALOG.map(([, prompt]) => template(prompt)),
    { padding: true, truncation: true },
  );
  const { text_embeds: embeds } = await model(inputs);
  embeds.tolist().forEach((vector, row) => {
    normalize(vector).forEach((value, column) => (sums[row][column] += value));
  });
}

/** Int8 statt Float32: ein Viertel der Grösse bei praktisch gleicher Rangfolge. */
const quantized = Int8Array.from(
  sums.flatMap((sum) => {
    const vector = normalize(sum);
    const scale = 127 / Math.max(...vector.map(Math.abs));
    return vector.map((value) => Math.round(value * scale));
  }),
);

const dishes = CATALOG.map(([name, , items]) => ({ name, items }));
await writeFile('src/data/catalog.json', `${JSON.stringify(dishes)}\n`);
await writeFile(
  'src/data/catalog-embeddings.json',
  `${JSON.stringify({ dimensions: 512, int8: Buffer.from(quantized.buffer).toString('base64') })}\n`,
);
console.log(`${dishes.length} Gerichte berechnet.`);

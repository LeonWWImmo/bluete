/**
 * Nimmt die Bilder für README und Installationsdialog mit erfundenen Beispieldaten auf.
 * Braucht die laufende Entwicklungsansicht (`npm run dev`).
 */
import { readFile, mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

const APP = 'http://localhost:5180';
const LIVE = 'https://leonwwimmo.github.io/bluete/';
const FOLDER = 'public/bilder';
await mkdir(FOLDER, { recursive: true });

const { buffer } = await readFile('node_modules/zxing-wasm/dist/writer/zxing_writer.wasm');
await prepareZXingModule({ overrides: { wasmBinary: buffer }, fireImmediately: true });
const { svg } = await writeBarcode(LIVE, { format: 'QRCode', addQuietZones: true });
await sharp(Buffer.from(svg), { density: 600 })
  .resize({ width: 360 })
  .flatten({ background: '#fff' })
  .png()
  .toFile(`${FOLDER}/qr.png`);

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'de-CH',
  timezoneId: 'Europe/Zurich',
});
await page.clock.setFixedTime(new Date(2026, 5, 17, 18, 20));
await page.goto(APP);
await page.waitForSelector('.welcome');
const photo = (await readFile('testfotos/bowl.jpg')).toString('base64');
const mealId = await page.evaluate(async (base64) => {
  const data = await import('/src/data/repository.ts');
  const { itemsFromIds } = await import('/src/domain/foods.ts');
  const { addTime } = { addTime: (days, hour) => new Date(2026, 5, 17 - days, hour, 15).getTime() };
  const { saveProfile } = await import('/src/data/profileStore.ts');
  await saveProfile({
    ...{ sex: 'w', birthYear: 1996, heightCm: 168, weightKg: 62 },
    ...{ activity: 1.6, goal: 'halten' },
  });
  const toItems = (list) => itemsFromIds(list.map(([foodId, grams]) => ({ foodId, grams })));
  const muesli = ['Birchermüesli', [[198, 60], [52, 180], [378, 120], [271, 20]], 8]; // prettier-ignore
  const bowl = ['Poulet-Bowl', [[13276, 150], [1066, 180], [1005, 150], [355, 80], [600, 10]], 12]; // prettier-ignore
  const salmon = [
    'Lachs mit Kartoffeln',
    [
      [13354, 160],
      [14259, 300],
      [1025, 150],
    ],
    19,
  ];
  const lentils = [
    'Linsensalat',
    [
      [1060, 220],
      [355, 100],
      [600, 15],
      [1070, 55],
    ],
    12,
  ];
  for (let days = 12; days > 0; days--) {
    for (const [title, list, hour] of [muesli, days % 2 ? lentils : bowl, salmon]) {
      const eatenAt = addTime(days, hour);
      await data.createMeal({ title, items: toItems(list), status: 'ready', eatenAt });
    }
  }
  await data.createMeal({
    ...{ title: muesli[0], items: toItems(muesli[1]), status: 'ready', eatenAt: addTime(0, 8) },
  });
  const jpeg = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)).buffer;
  const meal = await data.createMeal(
    { title: bowl[0], items: toItems(bowl[1]), status: 'ready', eatenAt: addTime(0, 12) },
    { jpeg },
  );
  for (const label of ['Äpfel', 'Tomaten', 'Broccoli', 'Brot', 'Milch', 'Eier', 'Lachs']) {
    await data.addToShopping([{ label }]);
  }
  const [, , , bread, milk] = await data.allShopping();
  for (const { id } of [bread, milk]) await data.tickShopping(id, true);
  await data.toggleSavedBake('shakshuka');
  await data.addDrink('2026-06-17', 900);
  for (const day of [1, 2, 3, 4]) {
    await data.changeCycleDay(`2026-06-0${day}`, () => ({ flow: 'mittel' }));
  }
  return meal.id;
}, photo);

const SHOTS = [
  ['heute', 'heute'],
  ['mahlzeit', `mahlzeit/${mealId}`],
  ['hormone', 'koerper'],
  ['essen', 'essen'],
  ['garten', 'garten'],
  ['zyklus', 'garten/zyklus'],
  ['backen', 'backen'],
  ['einkauf', 'einkauf'],
];
for (const [name, route] of SHOTS) {
  await page.goto(`${APP}/#/${route}`);
  await page.waitForTimeout(1600);
  const image = await page.screenshot();
  await sharp(image).png({ palette: true, quality: 90 }).toFile(`${FOLDER}/${name}.png`);
}
await browser.close();
console.log(`${SHOTS.length} Bilder und ein QR-Code nach ${FOLDER} geschrieben.`);

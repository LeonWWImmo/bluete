/** Zeichnet die App-Symbole aus derselben Blüte, die auch die App zeigt. */
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { NUTRIENTS, type NutrientKey } from '../src/domain/nutrients';
import { buildPetals, petalPath } from '../src/ui/bloomGeometry';

const TARGET_DIR = 'public/icons';
/** Android schneidet "maskable" rund zu, deshalb bleibt dort mehr Rand. */
const ICONS = [
  { file: 'icon-192.png', size: 192, radius: 44 },
  { file: 'icon-512.png', size: 512, radius: 44 },
  { file: 'icon-maskable-512.png', size: 512, radius: 36 },
  { file: 'apple-touch-icon.png', size: 180, radius: 42 },
];

const shares = Object.fromEntries(NUTRIENTS.map(({ key }) => [key, 1])) as Record<
  NutrientKey,
  number
>;

function iconSvg(radius: number): string {
  const petals = buildPetals(shares, { radius })
    .sort((a, b) => Number(b.isMineral) - Number(a.isMineral))
    .map(
      ({ key, angle, length, width, tip, base }) =>
        `<linearGradient id="${key}" gradientUnits="userSpaceOnUse" x1="0" y1="${-length * 0.2}" x2="0" y2="${-length}">` +
        `<stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${tip}"/></linearGradient>` +
        `<path transform="rotate(${angle})" d="${petalPath(length, width)}" fill="url(#${key})"/>`,
    )
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="100%" height="100%">` +
    `<rect x="-50" y="-50" width="100" height="100" fill="#12382c"/>${petals}` +
    `<circle r="${radius * 0.27}" fill="#f5d98b"/></svg>`
  );
}

await mkdir(TARGET_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const { file, size, radius } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${iconSvg(radius)}`);
  await page.screenshot({ path: `${TARGET_DIR}/${file}` });
  await page.close();
}
await browser.close();
console.log(`${ICONS.length} Symbole erstellt.`);

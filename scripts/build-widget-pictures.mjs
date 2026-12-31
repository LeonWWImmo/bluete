/**
 * Zeichnet Symbol und Vorschau der Android-Widget-App mit derselben Blüte wie auf dem iPhone.
 * Aufruf: node scripts/build-widget-pictures.mjs
 */
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const script = readFileSync('src/widget/bluete.js', 'utf8');
const drawing = script.slice(0, script.indexOf('/** Jede Website'));
const bloomSvg = new Function(`${drawing}; return bloomSvg;`)();
const OUT = 'android/app/src/main/res/drawable-nodpi';

const svg = bloomSvg([100, 82, 90, 96, 100, 74, 88, 92, 100, 80, 94, 86], 84);
await sharp(Buffer.from(svg.replace('-apple-system', 'Arial')))
  .png({ palette: true })
  .toFile(`${OUT}/preview.png`);

// Android schneidet das Symbol rund aus. Nur die mittleren 61 Prozent sind immer zu sehen.
const SIZE = 432;
const bloom = Math.round(SIZE * 0.6);
const full = bloomSvg(Array(12).fill(100), 100).replace(/<text.*<\/text>/, '');
await sharp(Buffer.from(full))
  .resize(bloom)
  .extend({
    top: (SIZE - bloom) >> 1,
    bottom: SIZE - bloom - ((SIZE - bloom) >> 1),
    left: (SIZE - bloom) >> 1,
    right: SIZE - bloom - ((SIZE - bloom) >> 1),
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png({ palette: true })
  .toFile(`${OUT}/icon_bloom.png`);

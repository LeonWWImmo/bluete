/**
 * Zeichnet die Testbilder für den Scanner nach testfotos/codes: gerade, schief, klein und unscharf.
 * Die Nummern gehören zu echten Produkten, damit auch die Suche danach etwas findet.
 */
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

const FOLDER = 'testfotos/codes';
const SIZE = 900;
const CODES = [
  { name: '1-rivella', text: '7610097111188', width: 520 },
  { name: '2-nutella-schief', text: '3017620422003', width: 480, turn: 14 },
  { name: '3-cola-unscharf', text: '5449000000996', width: 480, blur: 2.2 },
  { name: '4-spaghetti-klein', text: '8076800195057', width: 230 },
  { name: '5-kekse-dunkel', text: '7622210449283', width: 460, turn: -6, light: 0.45 },
  { name: '6-qr-gs1', text: 'https://id.gs1.org/01/07610097111188', width: 380, qr: true },
  { name: '7-qr-webseite', text: 'https://example.com/rezepte', width: 380, qr: true },
];

const { buffer } = await readFile('node_modules/zxing-wasm/dist/writer/zxing_writer.wasm');
await prepareZXingModule({ overrides: { wasmBinary: buffer }, fireImmediately: true });
await mkdir(FOLDER, { recursive: true });

for (const { name, text, width, qr, turn = 0, blur, light = 1 } of CODES) {
  const { svg, error } = await writeBarcode(text, {
    format: qr ? 'QRCode' : 'EAN-13',
    addHRT: !qr,
    addQuietZones: true,
  });
  if (!svg) throw new Error(`${name}: ${error}`);
  const label = await sharp(Buffer.from(svg), { density: 600 })
    .resize({ width })
    .flatten({ background: '#fff' })
    .extend({ top: 24, bottom: 24, left: 24, right: 24, background: '#fff' })
    .png()
    .toBuffer();
  const turned = await sharp(label).rotate(turn, { background: '#b7a58c' }).png().toBuffer();
  const scene = await sharp({
    create: { width: SIZE, height: SIZE, channels: 3, background: '#b7a58c' },
  })
    .composite([{ input: turned, gravity: 'centre' }])
    .png()
    .toBuffer();
  const photo = sharp(scene).modulate({ brightness: light });
  await (blur ? photo.blur(blur) : photo).jpeg({ quality: 85 }).toFile(`${FOLDER}/${name}.jpg`);
}
console.log(`${CODES.length} Testbilder nach ${FOLDER} gezeichnet.`);

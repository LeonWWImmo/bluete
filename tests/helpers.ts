import { expect, type Page } from '@playwright/test';

export async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Loslegen' }).click();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible();
}

export const mealName = (page: Page) => page.getByRole('textbox', { name: 'Name der Mahlzeit' });

export const pickPhoto = async (page: Page, file: string | { name: string; buffer: Buffer }) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Galerie' }).click();
  await (
    await chooser
  ).setFiles(typeof file === 'string' ? file : { ...file, mimeType: 'image/png' });
};

/** Zeichnet Zeilen wie auf einem Screenshot, zweite Spalte nach dem Tabulator. */
export const drawText = async (
  page: Page,
  lines: readonly (readonly [size: number, text: string])[],
) => {
  const data = await page.evaluate((rows) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1170;
    canvas.height = 120 + rows.reduce((sum, [size]) => sum + size * 1.7, 0);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas fehlt');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#111';
    let y = 60;
    for (const [size, text] of rows) {
      y += size * 1.7;
      context.font = `${size}px Arial, sans-serif`;
      text.split('\t').forEach((cell, index) => context.fillText(cell, 60 + index * 300, y));
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, lines);
  return { name: 'bild.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
};

export const chooseImage = async (
  page: Page,
  button: string,
  image: Awaited<ReturnType<typeof drawText>>,
) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).click();
  await (await chooser).setFiles(image);
};

/** EAN-13 als Bild, im Browser gezeichnet. */
export const drawBarcode = (page: Page, code: string) =>
  page.evaluate((digits) => {
    const left = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011';
    const parity = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL';
    const codes = left.split(' ');
    const invert = (bits: string) => bits.replace(/./g, (bit) => (bit === '1' ? '0' : '1'));
    const reverse = (bits: string) => [...bits].reverse().join('');
    const pattern = parity.split(' ')[Number(digits[0])];
    const encode = (digit: string, index: number) => {
      const bits = codes[Number(digit)];
      return pattern[index] === 'L' ? bits : reverse(invert(bits));
    };
    const bits =
      '101' +
      [...digits.slice(1, 7)].map(encode).join('') +
      '01010' +
      [...digits.slice(7)].map((digit) => invert(codes[Number(digit)])).join('') +
      '101';
    const canvas = document.createElement('canvas');
    canvas.width = 500;
    canvas.height = 260;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas fehlt');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 500, 260);
    context.fillStyle = '#000';
    [...bits].forEach((bit, index) => {
      if (bit === '1') context.fillRect(60 + index * 4, 40, 4, 180);
    });
    return canvas.toDataURL('image/png').split(',')[1];
  }, code);

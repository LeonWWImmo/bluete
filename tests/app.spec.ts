import { expect, test, type Page } from '@playwright/test';

const PHOTO = 'testfotos/bowl.jpg';

async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Loslegen' }).click();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible();
}

const mealName = (page: Page) => page.getByRole('textbox', { name: 'Name der Mahlzeit' });

const pickPhoto = async (page: Page, file: string | { name: string; buffer: Buffer }) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Galerie' }).click();
  await (
    await chooser
  ).setFiles(typeof file === 'string' ? file : { ...file, mimeType: 'image/png' });
};

const mockRecognition = (page: Page) =>
  Promise.all([
    page.route('**/api/status', (route) => route.fulfill({ json: { recognition: true } })),
    page.route('**/api/recognize', (route) =>
      route.fulfill({
        json: {
          title: 'Lachs mit Reis',
          items: [
            { foodId: 13354, grams: 150 },
            { foodId: 1066, grams: 180 },
          ],
        },
      }),
    ),
  ]);

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('Bedarf folgt den Körperdaten', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('slider', { name: 'Gewicht' }).fill('100');
  await expect(page.getByText('Dein Grundumsatz')).toContainText('949');
  await page.getByRole('slider', { name: 'Alter' }).fill('16');
  await expect(page.getByRole('button', { name: 'Abnehmen' })).toHaveCount(0);
});

test('Lebensmittel suchen, Menge anpassen, in der Blüte sehen', async ({ page }) => {
  await start(page);
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('mandel');
  await page.getByRole('button', { name: /^Mandel \d+/ }).click();
  await page.getByRole('spinbutton').fill('100');
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await expect(mealName(page)).toHaveValue('Mandel');
  await page.goto('/#/heute');
  await page.getByRole('button', { name: /Magnesium, 69/ }).click();
  await expect(page.getByRole('heading', { name: /Magnesium, 69/ })).toBeVisible();
});

test('Ohne Netz: App startet, Foto bleibt und wird später ausgewertet', async ({
  page,
  context,
}) => {
  await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible();

  await page.getByRole('link', { name: 'Essen aufnehmen' }).click();
  await pickPhoto(page, PHOTO);
  await expect(page.getByText('Wartet auf Netz')).toBeVisible();

  await context.setOffline(false);
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (input, init) => {
      if (input === '/api/status') return Promise.resolve(Response.json({ recognition: true }));
      if (input === '/api/recognize') {
        const items = [{ foodId: 378, grams: 150 }];
        return Promise.resolve(Response.json({ title: 'Apfel', items }));
      }
      return original(input, init);
    };
    window.dispatchEvent(new Event('online'));
  });
  await expect(page.getByText('Stimmt das so?')).toBeVisible();
});

test('Mahlzeit löschen und nochmals eintragen', async ({ page }) => {
  await start(page);
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('banane roh');
  await page.getByRole('button', { name: /^Banane, roh/ }).click();
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await expect(mealName(page)).toHaveValue('Banane');
  await page.goto('/#/essen');
  await page.getByRole('button', { name: 'Banane nochmals eintragen' }).click();
  const rows = page.locator('.meal-row');
  await expect(rows).toHaveCount(2);
  await rows.first().click();
  await page.getByRole('button', { name: 'Mahlzeit löschen' }).click();
  await page.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(rows).toHaveCount(1);
});

const mealsFor = async (page: Page, day: string, query: string, grams: string) => {
  await page.goto(`/#/suchen/${day}`);
  await page.getByRole('searchbox').fill(query);
  await page.locator('.results button').first().click();
  await page.getByRole('spinbutton').fill(grams);
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await expect(mealName(page)).toBeVisible();
};

test('Körper: gestriges Essen, Präparat und Hormone', async ({ page }) => {
  await start(page);
  await page.goto('/#/koerper');
  await expect(page.getByText('Sobald ein ganzer Tag eingetragen ist')).toBeVisible();

  const yesterday = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  await mealsFor(page, yesterday, 'mandel', '400');
  await page.goto('/#/koerper');
  await expect(page.getByText('Schnitt aus einem vollständigen Tag')).toBeVisible();
  await page.getByRole('link', { name: /^Schilddrüse/ }).click();
  await expect(page.locator('.checks li').filter({ hasText: 'Jod' })).toContainText('zu wenig');
  await page.getByRole('button', { name: 'Zurück' }).click();

  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await page.getByLabel('Menge pro Tag').fill('120');
  await expect(page.getByText('Über der Obergrenze von 100 µg')).toBeVisible();
  await page.getByLabel('Menge pro Tag').fill('20');
  await page.locator('dialog').getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('button', { name: 'Vitamin D absetzen' })).toBeVisible();
  await page.goto('/#/heute');
  await expect(page.getByRole('button', { name: /Vitamin D, 100/ })).toBeVisible();
});

test('Blutwert eintragen, falsche Einheit bemerken, korrigieren, löschen', async ({ page }) => {
  await start(page);
  await page.goto('/#/blutwerte');
  await page.getByRole('link', { name: /^TSH/ }).click();
  const value = page.getByRole('textbox', { name: /^Wert/ });
  const save = page.getByRole('button', { name: 'Speichern' });
  await value.fill('5000');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Stimmt die Einheit?');
  await value.fill('5,2');
  await save.click();
  await expect(page.getByText('Leicht erhöht')).toBeVisible();

  await page.locator('.entries button').first().click();
  await value.fill('2.1');
  await save.click();
  await expect(page.getByText('Die Schilddrüse arbeitet normal')).toBeVisible();
  await page.getByRole('button', { name: /^Wert vom/ }).click();
  await page.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(value).toBeVisible();
});

test('Kaputte Adresse hält die App nicht an', async ({ page }) => {
  await start(page);
  await page.goto('/#/koerper/%E0%A4%A');
  await expect(page.getByRole('heading', { name: 'Körper' })).toBeVisible();
});

test('Mengenfeld lässt sich leeren und neu tippen', async ({ page }) => {
  await start(page);
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('mandel');
  await page.locator('.results button').first().click();
  const grams = page.getByRole('spinbutton');
  await grams.click();
  await page.keyboard.press('Backspace');
  await page.keyboard.type('250');
  await expect(grams).toHaveValue('250');
});

test('Kein Bildschirm lässt sich seitlich verschieben', async ({ page }) => {
  await start(page);
  for (const screen of [
    'heute',
    'essen',
    'aufnehmen',
    'suchen',
    'garten',
    'bedarf',
    'koerper',
    'koerper/sexualhormone',
    'blutwerte',
    'blutwert/tsh',
  ]) {
    await page.goto(`/#/${screen}`);
    const overflow = await page
      .locator('.screen')
      .evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow, screen).toBe(0);
  }
});

/** EAN-13 als Bild, im Browser gezeichnet. */
const drawBarcode = (page: Page, code: string) =>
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

test.describe('mit nachgestellten Antworten', () => {
  // In WebKit gehen Anfragen über den Service Worker sonst an page.route vorbei.
  test.use({ serviceWorkers: 'block' });

  test('Foto wird von der KI ausgewertet und lässt sich korrigieren', async ({ page }) => {
    await mockRecognition(page);
    await start(page);
    await page.goto('/#/aufnehmen');
    await pickPhoto(page, PHOTO);
    await expect(page.getByText('Stimmt das so?')).toBeVisible();
    await page.getByRole('button', { name: /^Lachs, .*150 g/ }).click();
    await page.getByRole('spinbutton').fill('200');
    await page.getByRole('button', { name: 'Fertig' }).click();
    await expect(page.getByRole('button', { name: /^Lachs, .*200 g/ })).toBeVisible();
    await page.getByRole('button', { name: 'Passt' }).click();
    await expect(page.getByText('Stimmt das so?')).toHaveCount(0);
  });

  test('Strichcode aus einem Bild lesen und Produkt eintragen', async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({
        json: {
          product: {
            product_name: 'Testriegel',
            serving_quantity: 40,
            nutriments: { 'energy-kcal_100g': 400, proteins_100g: 10 },
          },
        },
      }),
    );
    await start(page);
    await page.goto('/#/aufnehmen');
    await page.getByRole('button', { name: 'Code' }).click();
    const image = Buffer.from(await drawBarcode(page, '7610000000004'), 'base64');
    await pickPhoto(page, { name: 'code.png', buffer: image });
    await expect(page.getByRole('heading', { name: 'Testriegel' })).toBeVisible();
    await expect(page.getByText('160 kcal')).toBeVisible();
    await page.getByRole('button', { name: 'Eintragen' }).click();
    await expect(mealName(page)).toHaveValue('Testriegel');
  });
});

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

test('Ohne Netz: App startet, Foto bleibt und lässt sich von Hand ausfüllen', async ({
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
  await expect(page.getByText('Was ist drauf?')).toBeVisible();
  await page.getByRole('button', { name: /^Fotoerkennung laden/ }).click();
  await expect(page.getByRole('alert')).toContainText('nicht geklappt');

  await page.getByRole('link', { name: 'Zutat ergänzen' }).click();
  await page.getByRole('searchbox').fill('apfel roh');
  await page.locator('.results button').first().click();
  await page.getByRole('button', { name: 'Ergänzen' }).click();
  await expect(mealName(page)).toHaveValue('Apfel');
  await expect(page.locator('.meal-plate img')).toBeVisible();
});

test('Foto wird auf dem Gerät erkannt und lässt sich korrigieren', async ({ page }) => {
  test.slow();
  await start(page);
  await page.goto('/#/aufnehmen');
  await pickPhoto(page, PHOTO);
  await page.getByRole('button', { name: /^Fotoerkennung laden/ }).click();
  const guesses = page.getByRole('group', { name: 'Erkannt' }).getByRole('button');
  await expect(guesses.first()).toBeVisible({ timeout: 60_000 });
  const off = page.getByRole('group', { name: 'Erkannt' }).locator('[aria-pressed="false"]');
  const name = await off.first().innerText();
  const toggled = page.getByRole('button', { name, exact: true });
  const before = await page.locator('.ingredients li').count();
  await toggled.click();
  await expect(toggled).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('.ingredients li').count()).toBeGreaterThan(before);
  await page.getByRole('button', { name: 'Passt' }).click();
  await expect(page.getByText('Stimmt das so?')).toHaveCount(0);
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

const dayBefore = (page: Page, offset: number) =>
  page.evaluate((days) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }, offset);

test('Körper: gestriges Essen, passende Lebensmittel und Fokus', async ({ page }) => {
  await start(page);
  await page.goto('/#/koerper');
  await expect(page.getByText('Tippe auf ein Blatt')).toBeVisible();
  await mealsFor(page, await dayBefore(page, 1), 'mandel', '400');
  await page.goto('/#/koerper');
  await expect(page.getByText('Aus einem vollständigen Tag')).toBeVisible();

  await page.getByRole('button', { name: /^Schilddrüse/ }).click();
  await expect(page.getByText('Jod zu wenig')).toBeVisible();
  await page.getByRole('button', { name: /^Dorsch, .* eintragen/ }).click();
  await expect(page.getByText('Dorsch eingetragen')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.getByRole('button', { name: 'Bei Vorschlägen bevorzugen' }).click();
  await expect(page.getByRole('button', { name: 'Im Fokus deiner Vorschläge' })).toBeVisible();
  await page.getByRole('link', { name: 'Nährstoffe und Hintergrund' }).click();
  await expect(page.locator('.checks li').filter({ hasText: 'Jod' })).toContainText('zu wenig');
  await page.goto('/#/essen');
  await expect(page.getByText('Heute ist noch nichts eingetragen.')).toBeVisible();
});

test('Ergänzungsmittel zählt mit und warnt über der Obergrenze', async ({ page }) => {
  await start(page);
  await page.goto('/#/bedarf');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await page.getByLabel('Menge pro Tag').fill('120');
  await expect(page.getByText('Über der Obergrenze von 100 µg')).toBeVisible();
  await page.getByLabel('Menge pro Tag').fill('20');
  await page.locator('dialog').getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('button', { name: 'Vitamin D absetzen' })).toBeVisible();
  await page.goto('/#/heute');
  await expect(page.getByRole('button', { name: /Vitamin D, 100/ })).toBeVisible();
});

test('Vorschlag eintragen, zurücknehmen und ausblenden', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 30, 18, 0));
  await start(page);
  await expect(page.getByRole('heading', { name: 'Zum Znacht' })).toBeVisible();
  await page.locator('.suggestions .round-button').first().click();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible();

  const first = page.locator('.suggestion-open b').first();
  const title = await first.innerText();
  await first.click();
  await page.getByRole('button', { name: 'Nicht mehr vorschlagen' }).click();
  await expect(first).not.toHaveText(title);
  await page.goto('/#/bedarf');
  await page.getByRole('button', { name: 'Wieder zeigen' }).click();
  await page.goto('/#/heute');
  await expect(first).toHaveText(title);
});

test('Zyklus: Periode und spontanen Tag eintragen, Vorhersage sehen', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 30, 12, 0));
  await page.goto('/');
  await page.getByRole('button', { name: 'Frau' }).click();
  await page.getByRole('button', { name: 'Loslegen' }).click();
  await page.goto('/#/garten');
  await page.getByRole('button', { name: 'Zyklus', exact: true }).click();
  const editor = page.locator('.cycle-editor');
  for (const day of ['19. Dezember', '20. Dezember', '21. Dezember']) {
    await page.getByRole('button', { name: new RegExp(`^${day}`) }).click();
    await editor.getByRole('button', { name: 'Mittel' }).click();
    await editor.getByRole('button', { name: 'Krämpfe' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Tag 12: Erste Hälfte' })).toBeVisible();
  await page.getByRole('button', { name: /^30\. Dezember/ }).click();
  await editor.getByRole('button', { name: 'Schmier' }).click();
  await expect(page.getByRole('heading', { name: 'Tag 12: Erste Hälfte' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: '21. Dezember, Blutung Mittel, Krämpfe' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Monat danach' }).click();
  await expect(page.getByRole('button', { name: '16. Januar, Periode erwartet' })).toBeVisible();
  await page.goto('/#/koerper');
  await expect(page.getByRole('link', { name: /Zyklustag 12/ })).toBeVisible();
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
    'garten/zyklus',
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
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    const image = Buffer.from(await drawBarcode(page, '7610000000004'), 'base64');
    await pickPhoto(page, { name: 'code.png', buffer: image });
    await expect(page.getByRole('heading', { name: 'Testriegel' })).toBeVisible();
    await expect(page.getByText('160 kcal')).toBeVisible();
    await page.getByRole('button', { name: 'Eintragen' }).click();
    await expect(mealName(page)).toHaveValue('Testriegel');
  });

  test('Markenprodukt suchen, eintragen und bei «Zuletzt gegessen» finden', async ({ page }) => {
    const asked: string[] = [];
    await page.route('https://search.openfoodfacts.org/**', (route) => {
      asked.push(new URL(route.request().url()).searchParams.get('q') ?? '');
      return route.fulfill({
        json: {
          hits: [
            {
              code: '7610000000004',
              product_name: 'Testlimonade',
              brands: ['Muster'],
              nutriments: { 'energy-kcal_100g': 37, sugars_100g: 9 },
            },
          ],
        },
      });
    });
    await start(page);
    await page.goto('/#/suchen');
    await page.getByRole('searchbox').fill('testlimo');
    await expect(page.getByText('Dein Suchwort geht dafür an Open Food Facts')).toBeVisible();
    expect(asked).toEqual([]);
    await page.getByRole('button', { name: 'Markenprodukte suchen' }).click();
    await page.getByRole('button', { name: /Testlimonade/ }).click();
    expect(asked).toEqual(['testlimo']);
    await page.getByRole('button', { name: 'Eintragen' }).click();
    await expect(mealName(page)).toHaveValue(/Testlimonade/);
    await page.goto('/#/suchen');
    await expect(page.getByRole('heading', { name: 'Zuletzt gegessen' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Testlimonade/ })).toBeVisible();
  });
});

const readCode = async (page: Page, file: string) => {
  await start(page);
  await page.goto('/#/aufnehmen');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await pickPhoto(page, file);
};

test('Unscharfer Strichcode wird gelesen und ohne Netz gemerkt', async ({ page, context }) => {
  await start(page);
  await page.goto('/#/aufnehmen');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  // Der Leser wird beim ersten Gebrauch geladen, danach geht es ohne Netz.
  await pickPhoto(page, 'testfotos/codes/7-qr-webseite.jpg');
  await page.getByRole('button', { name: 'Nochmals scannen' }).click();
  await context.setOffline(true);
  await pickPhoto(page, 'testfotos/codes/3-cola-unscharf.jpg');
  await page.getByRole('button', { name: 'Code merken' }).click();
  await expect(page.getByText('5449000000996')).toBeVisible();
});

test('QR-Code ohne Produktnummer wird erklärt', async ({ page }) => {
  await readCode(page, 'testfotos/codes/7-qr-webseite.jpg');
  await expect(page.getByRole('heading', { name: 'Keine Produktnummer' })).toBeVisible();
});

test('Stöbern und Suchen in der grossen Liste ohne Netz', async ({ page, context }) => {
  await start(page);
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active !== null);
  await context.setOffline(true);
  await page.goto('/#/suchen');
  await expect(page.getByText(/7.?400 Lebensmittel/)).toBeVisible();
  await page.getByRole('button', { name: 'Salate' }).click();
  await expect(page.locator('.results button').first()).toBeVisible();
  await page.getByRole('searchbox').fill('poke bowl');
  await page
    .getByRole('button', { name: /Poke Bowl mit Lachs/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await expect(mealName(page)).toHaveValue('Poke Bowl mit Lachs');
});

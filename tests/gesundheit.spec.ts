import { expect, test, type Page } from '@playwright/test';
import { mealName, start } from './helpers';

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

/** Zeichnet Zeilen wie auf einem Screenshot, zweite Spalte nach dem Tabulator. */
const drawText = async (page: Page, lines: readonly (readonly [size: number, text: string])[]) => {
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

const chooseImage = async (
  page: Page,
  button: string,
  image: Awaited<ReturnType<typeof drawText>>,
) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).click();
  await (await chooser).setFiles(image);
};

const setSickleCell = async (page: Page) => {
  await page.goto('/#/besonderheiten');
  await page.getByRole('switch', { name: /^Sichelzellkrankheit/ }).check();
};

test('Screenshot wird zum Rezept, essen und einkaufen', async ({ page }) => {
  test.slow();
  await start(page);
  await page.goto('/#/rezepte');
  await page.getByRole('link', { name: 'Neues Rezept' }).click();
  const image = await drawText(page, [
    [72, 'Rotes Linsencurry'],
    [40, 'Für 4 Personen'],
    [52, 'Zutaten'],
    [44, '250 g rote Linsen'],
    [44, '1 Dose Kokosmilch (400 ml)'],
    [44, '200 g Spinat'],
    [44, 'Salz und Pfeffer'],
    [52, 'Zubereitung'],
    [40, 'Alles 20 Minuten kochen.'],
  ]);
  await chooseImage(page, 'Screenshot wählen', image);
  await expect(page.getByRole('heading', { name: 'Stimmt alles?' })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Rotes Linsencurry');
  await expect(page.getByText('Reicht für 4 Portionen')).toBeVisible();
  await expect(page.locator('.draft-ingredients')).toContainText('250 g rote Linsen');

  // Eine Zutat korrigieren und eine ergänzen.
  await page.getByRole('button', { name: /200 g Spinat/ }).click();
  await page.getByRole('spinbutton').fill('300');
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.getByRole('button', { name: 'Zutat ergänzen' }).click();
  await page.getByRole('searchbox').fill('karotte roh');
  await page.locator('dialog .results button').first().click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.getByRole('button', { name: 'Rezept speichern' }).click();

  await expect(page.getByRole('heading', { name: 'Rotes Linsencurry' })).toBeVisible();
  await expect(page.locator('.sheet-items')).toContainText('300 g');
  await page.getByRole('button', { name: 'Auf die Einkaufsliste' }).click();
  await page.getByRole('button', { name: 'Gegessen, eintragen' }).click();
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible();
  await page.goto('/#/essen');
  await expect(page.locator('.meal-row')).toContainText('Rotes Linsencurry');
  await page.goto('/#/einkauf');
  await expect(page.locator('.shopping-list li').first()).toContainText('Linse');
  // Erledigtes rutscht ans Ende, darum über den Namen statt über die Stelle.
  const lentils = page.getByRole('checkbox', { name: /^Linse/ });
  await lentils.click();
  await expect(lentils).toBeChecked();
  await page.getByRole('button', { name: 'Erledigte entfernen' }).click();
  await expect(page.getByRole('button', { name: 'Erledigte entfernen' })).toHaveCount(0);
});

test('Texterkennung geht nach dem ersten Mal ohne Netz', async ({ page, context }) => {
  test.slow();
  await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const image = await drawText(page, [
    [52, 'Ingredients'],
    [44, '1 cup rolled oats'],
    [44, '1 banana'],
  ]);
  const read = async () => {
    await page.goto('/#/heute');
    // Erst wenn "Heute" steht, beginnt das neue Rezept wirklich leer.
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible();
    await page.goto('/#/rezept/neu');
    await chooseImage(page, 'Screenshot wählen', image);
    await expect(page.locator('.draft-ingredients')).toContainText('Haferflocken', {
      timeout: 60_000,
    });
  };
  await read();
  await context.setOffline(true);
  await read();
});

test('Rezept aus Text und mit unbekannter Zutat', async ({ page }) => {
  await start(page);
  await page.goto('/#/rezept/neu');
  await page
    .getByLabel('Oder Text einfügen')
    .fill('Frühstück\nZutaten\n60 g Haferflocken\n40 g Zauberpulver');
  await page.getByRole('button', { name: 'Zutaten lesen' }).click();
  await expect(page.getByText('Eine Zutat ist noch nicht zugeordnet')).toBeVisible();
  await page.getByRole('button', { name: /Zauberpulver.*wählen/ }).click();
  await page.getByRole('searchbox').fill('mandel');
  await page.locator('dialog .results button').first().click();
  await expect(page.getByRole('spinbutton')).toHaveValue('40');
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByText('noch nicht zugeordnet')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rezept speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Frühstück' })).toBeVisible();
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('frühst');
  await expect(page.getByRole('link', { name: /Frühstück/ })).toBeVisible();
});

test('Sichelzellkrankheit ändert Bedarf, Trinkziel und Eisen', async ({ page }) => {
  await start(page);
  await expect(page.getByText('von 1.5 l')).toBeVisible();
  await setSickleCell(page);
  await expect(page.getByText('Sofort Hilfe holen')).toBeVisible();
  await page.getByText('Mehr Infos').click();
  await expect(page.getByText('Eisen nicht auffüllen')).toBeVisible();
  await page.goto('/#/heute');
  await expect(page.getByText('von 3 l')).toBeVisible();
  await page.getByRole('button', { name: /Glas/ }).click();
  await expect(page.locator('.drinks h2')).toContainText('0.2 l');
  await page.goto('/#/bedarf');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Eisen' }).click();
  await expect(page.getByText('wenn ein Eisenmangel gemessen ist')).toBeVisible();
});

test('Befund aus einem Bild lesen, prüfen, speichern und Abfall melden', async ({ page }) => {
  test.slow();
  await start(page);
  await setSickleCell(page);
  await page.goto('/#/blutwert/haemoglobin');
  await page.getByRole('textbox', { name: /^Wert/ }).fill('88');
  await page.locator('input[type="date"]').fill('2026-10-01');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Für Sichelzellkrankheit im üblichen Bereich')).toBeVisible();

  await page.goto('/#/befund');
  const image = await drawText(page, [
    [48, 'Laborbefund'],
    [40, 'Entnahme: 14.12.2026'],
    [44, 'Hämoglobin\t61\tg/l'],
    [44, 'Leukozyten\t13.6\tG/l'],
    [44, 'Ferritin\t612\tµg/l'],
  ]);
  await chooseImage(page, 'Foto oder Screenshot lesen', image);
  await expect(page.getByText(/^3 Werte gelesen/)).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('input[type="date"]')).toHaveValue('2026-12-14');
  await expect(page.getByRole('textbox', { name: 'Leukozyten' })).toHaveValue('13.6');
  await page.getByRole('textbox', { name: 'Thrombozyten' }).fill('99999');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Kaum möglich: Thrombozyten')).toBeVisible();
  await page.getByRole('textbox', { name: 'Thrombozyten' }).fill('');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('3 Werte gespeichert')).toBeVisible();

  await page.goto('/#/blutwerte');
  await expect(page.getByRole('alert')).toContainText('27 g/l unter deinem üblichen Wert');
  await expect(page.getByRole('link', { name: /^Ferritin/ })).toContainText('612');
});

test('Gewicht festhalten, löschen und zurückholen', async ({ page }) => {
  await start(page);
  await page.goto('/#/gewicht');
  await page.getByRole('textbox', { name: /^Gewicht/ }).fill('500');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('alert')).toContainText('Gib dein Gewicht');
  await page.getByRole('textbox', { name: /^Gewicht/ }).fill('68,4');
  await page.getByRole('button', { name: 'Speichern' }).click();
  const entries = page.locator('.entries li');
  await expect(entries).toContainText('68.4 kg');
  await page.getByRole('button', { name: /^Gewicht vom/ }).click();
  await expect(entries).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(entries).toHaveCount(1);
  await page.goto('/#/bedarf');
  await expect(page.getByRole('slider', { name: 'Gewicht' })).toHaveValue(/^68/);
});

test('Unverträglichkeit wird in der Suche markiert, Handmass setzt die Menge', async ({ page }) => {
  await start(page);
  await page.goto('/#/besonderheiten');
  await page.getByRole('button', { name: 'Laktose' }).click();
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('vollmilch');
  await expect(page.locator('.results').getByText('Passt nicht: Laktose').first()).toBeVisible();
  await page.getByRole('searchbox').fill('mandel');
  await page.getByRole('button', { name: /^Mandel \d+/ }).click();
  await page.getByRole('button', { name: /^Handvoll/ }).click();
  await expect(page.getByRole('spinbutton')).toHaveValue('35');
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await expect(mealName(page)).toHaveValue('Mandel');
});

test('Wochenrückblick steht unter dem Kalender', async ({ page }) => {
  await start(page);
  await page.goto('/#/garten');
  const calendar = await page
    .locator('.garden')
    .getByText('Mo', { exact: true })
    .first()
    .boundingBox();
  const review = await page.getByRole('heading', { name: 'Deine Woche' }).boundingBox();
  expect(review?.y).toBeGreaterThan(calendar?.y ?? Infinity);
});

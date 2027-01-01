import { expect, test, type Page } from '@playwright/test';
import { chooseImage, drawBarcode, drawText, mealName, pickPhoto, start } from './helpers';

const UNKNOWN = '7610000000004';

const openScanner = async (page: Page) => {
  await page.goto('/#/aufnehmen');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
};
const scanUnknown = async (page: Page) => {
  await openScanner(page);
  const buffer = Buffer.from(await drawBarcode(page, UNKNOWN), 'base64');
  await pickPhoto(page, { name: 'code.png', buffer });
};

test('Das Produktpaket lädt von selbst, danach geht Scannen und Suchen ohne Netz', async ({
  page,
  context,
}) => {
  test.slow();
  await start(page);
  // Der Leser für Strichcodes lädt beim ersten Gebrauch.
  await openScanner(page);
  await pickPhoto(page, 'testfotos/codes/7-qr-webseite.jpg');
  await page.getByRole('button', { name: 'Nochmals scannen' }).click();
  await page.goto('/#/bedarf');
  await expect(page.getByText(/396.517 Produkte sind auf dem Handy/)).toBeVisible({
    timeout: 80_000,
  });
  await context.setOffline(true);
  await page.reload();
  await openScanner(page);
  await pickPhoto(page, 'testfotos/codes/1-rivella.jpg');
  await expect(page.getByRole('heading', { name: /Rivella/i })).toBeVisible();
  await page.getByRole('button', { name: '5 dl' }).click();
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await expect(mealName(page)).toHaveValue(/Rivella/i);
  await page.goto('/#/heute');
  await expect(page.locator('.drinks h2')).toContainText('0.5 l');
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('red bull');
  await expect(page.locator('.brand-results').getByRole('button').first()).toContainText(
    /Red Bull/i,
  );
});

test.describe('mit nachgestellten Antworten', () => {
  // In WebKit gehen Anfragen über den Service Worker sonst an page.route vorbei.
  test.use({ serviceWorkers: 'block' });

  test('Fällt beim Laden des Pakets eine Datei aus, kommt sie später nach', async ({ page }) => {
    test.slow();
    let failures = 0;
    await page.route('**/produkte/7.txt*', (route) => {
      failures += 1;
      return failures === 1 ? route.fulfill({ status: 503, body: '' }) : route.continue();
    });
    await page.clock.install();
    await start(page);
    await page.goto('/#/bedarf');
    await page.clock.fastForward(8_000);
    const saved = () =>
      page.evaluate(async () => {
        const names = (await caches.keys()).filter((name) => name.startsWith('produkte-'));
        return names.length === 0 ? 0 : (await (await caches.open(names[0])).keys()).length;
      });
    await expect.poll(saved, { timeout: 60_000 }).toBe(128);
    // Der nächste Versuch ist erst geplant, wenn der erste ganz fertig ist.
    const retry = async () => {
      await page.clock.fastForward(61_000);
      return saved();
    };
    await expect.poll(retry, { timeout: 20_000 }).toBe(129);
    await expect(page.getByText(/396.517 Produkte sind auf dem Handy/)).toBeVisible();
    expect(failures).toBe(2);
  });

  test('Fällt die Datenbank aus, hilft das Paket', async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) => route.abort());
    await start(page);
    await openScanner(page);
    await pickPhoto(page, 'testfotos/codes/1-rivella.jpg');
    await expect(page.getByRole('heading', { name: /Rivella/i })).toBeVisible();
  });

  test('Abgebrochene Antwort: Code lässt sich merken oder selbst erfassen', async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({ contentType: 'application/json', body: '{"product":{"product_na' }),
    );
    await start(page);
    await scanUnknown(page);
    await expect(page.getByRole('button', { name: 'Code merken' })).toBeVisible();
    await page.getByRole('button', { name: 'Selbst erfassen' }).click();
    await expect(page.getByRole('heading', { name: 'Das kenne ich noch nicht' })).toBeVisible();
  });

  test('Fehlendes Produkt mit Foto der Nährwerttabelle erfassen, danach klappt der Scan', async ({
    page,
  }) => {
    test.slow();
    await page.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({ status: 404, json: { status: 0 } }),
    );
    await start(page);
    await scanUnknown(page);
    await page.getByLabel('Name', { exact: true }).fill('Dorfbrause');
    const image = await drawText(page, [
      [48, 'Nährwerte pro 100 ml'],
      [44, 'Energie 180 kJ / 42 kcal'],
      [44, 'Fett 0 g'],
      [44, 'Kohlenhydrate 10.6 g'],
      [44, 'davon Zucker 10.4 g'],
      [44, 'Eiweiss 0 g'],
      [44, 'Salz 0.02 g'],
    ]);
    await chooseImage(page, 'Nährwerttabelle fotografieren', image);
    await expect(page.getByLabel(/^Energie/)).toHaveValue('42', { timeout: 60_000 });
    await expect(page.getByLabel(/^Kohlenhydrate/)).toHaveValue('10.6');
    await expect(page.getByLabel(/^davon Zucker/)).toHaveValue('10.4');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Dorfbrause' })).toBeVisible();
    await page.getByRole('button', { name: '33 cl' }).click();
    await expect(page.getByText(/^139 kcal/)).toBeVisible();

    await page.reload();
    await scanUnknown(page);
    await expect(page.getByRole('heading', { name: 'Dorfbrause' })).toBeVisible();
  });

  test('Getränk ohne Tabelle: Die Sorte genügt', async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({ status: 404, json: { status: 0 } }),
    );
    await start(page);
    await scanUnknown(page);
    await page.getByLabel('Name', { exact: true }).fill('Brunnen');
    await expect(page.getByRole('button', { name: 'Speichern' })).toBeDisabled();
    await page.getByRole('button', { name: 'Eistee', exact: true }).click();
    await page.getByRole('button', { name: 'Speichern' }).click();
    await page.getByRole('button', { name: 'Eintragen' }).click();
    await expect(mealName(page)).toHaveValue('Brunnen');
  });
});

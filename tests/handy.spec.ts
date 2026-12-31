import { expect, test } from '@playwright/test';
import { start } from './helpers';

test('Fehlt nach einem Update eine Datei, bleibt der Bildschirm nicht leer', async ({ page }) => {
  await page.route('**/assets/index-*.js', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Gleich geht es weiter' })).toBeVisible();
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Nochmals versuchen' }).click();
  await expect(page.getByRole('button', { name: 'Loslegen' })).toBeVisible();
});

test('Die Leisten des Handys haben die Farbe der Seite', async ({ page }) => {
  await start(page);
  for (const screen of ['heute', 'essen', 'koerper', 'bedarf', 'einkauf']) {
    await page.goto(`/#/${screen}`);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const color = (element: Element | null) =>
            element && getComputedStyle(element).backgroundColor;
          const probe = document.createElement('i');
          probe.style.backgroundColor =
            document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content ?? '';
          document.head.append(probe);
          const bar = color(probe);
          probe.remove();
          const own = color(document.querySelector('.screen'));
          const shown = own === 'rgba(0, 0, 0, 0)' ? color(document.querySelector('.device')) : own;
          return bar === shown && color(document.body) === shown;
        }),
      )
      .toBe(true);
  }
});

test('Unverträglichkeiten: schnelles Tippen verliert nichts', async ({ page }) => {
  await start(page);
  await page.goto('/#/besonderheiten');
  const group = page.getByRole('group', { name: 'Unverträglichkeiten' });
  await expect(group).toBeVisible();
  for (const name of ['Laktose', 'Gluten', 'Nüsse', 'Ei', 'Fisch']) {
    await group.getByRole('button', { name, exact: true }).tap();
  }
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(5);
  await page.waitForTimeout(500);
  await page.reload();
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(5);
});

test('Werte bleiben, auch wenn die App sofort danach zugeht', async ({ page, context }) => {
  await start(page);
  await page.goto('/#/bedarf');
  const height = page.getByRole('slider', { name: 'Grösse' });
  await height.focus();
  for (let step = 0; step < 15; step += 1) await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Vegetarisch' }).click();
  await page.goto('/#/besonderheiten');
  await page.getByRole('button', { name: 'Laktose' }).click();
  await page.getByRole('switch', { name: /Nierenkrankheit/ }).click();
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto('/#/besonderheiten');
  await expect(reopened.getByRole('button', { name: 'Laktose' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(reopened.getByRole('switch', { name: /Nierenkrankheit/ })).toBeChecked();
  await reopened.goto('/#/bedarf');
  await expect(reopened.getByRole('slider', { name: 'Grösse' })).toHaveValue('190');
  await expect(reopened.getByRole('button', { name: 'Vegetarisch' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('Antwortet die Datenbank nicht mehr, fängt sich die App von selbst', async ({ page }) => {
  // So verhält sich Safari manchmal, wenn die App aus dem Hintergrund zurückkommt.
  await page.addInitScript(() => {
    const isBroken = sessionStorage.getItem('stumm') === 'ja';
    sessionStorage.removeItem('stumm');
    if (!isBroken) return;
    const silent = () => new EventTarget() as never;
    for (const method of ['get', 'getAll', 'count', 'openCursor'] as const) {
      IDBObjectStore.prototype[method] = silent;
      IDBIndex.prototype[method] = silent;
    }
  });
  await start(page);
  await page.evaluate(() => sessionStorage.setItem('stumm', 'ja'));
  await page.reload();
  await expect(page.getByText('Einträge werden geladen')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible({
    timeout: 20_000,
  });
});

test('Beim Einrichten bleiben die Werte, wenn die App dazwischen zugeht', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('slider', { name: 'Grösse' }).fill('162');
  await page.reload();
  await expect(page.getByRole('slider', { name: 'Grösse' })).toHaveValue('162');
});

test('Mahlzeit: Name und schnelles Tippen auf Plus gehen nicht verloren', async ({
  page,
  context,
}) => {
  await start(page);
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill('mandel');
  await page.getByRole('button', { name: /^Mandel \d+/ }).click();
  await page.getByRole('spinbutton').fill('100');
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await page.locator('.ingredients button').click();
  for (let tap = 0; tap < 6; tap += 1) await page.getByRole('button', { name: 'Mehr' }).tap();
  await expect(page.getByRole('spinbutton')).toHaveValue('130');
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.ingredients')).toContainText('130 g');
  // Mitten im Tippen, ohne das Feld zu verlassen
  await page.getByRole('textbox', { name: 'Name der Mahlzeit' }).fill('Mein Znüni');
  await page.waitForTimeout(500);
  const address = page.url();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto(address);
  await expect(reopened.getByRole('textbox', { name: 'Name der Mahlzeit' })).toHaveValue(
    'Mein Znüni',
  );
});

test.describe('Ohne eigenes Zutun', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Die Fotoerkennung lädt von selbst und macht nach einem Unterbruch weiter', async ({
    page,
    context,
  }) => {
    test.slow();
    await start(page);
    await page.goto('/#/bedarf');
    await expect(page.getByText(/Fotoerkennung lädt, \d+/)).toBeVisible({ timeout: 40_000 });
    await context.setOffline(true);
    await page.waitForTimeout(1000);
    await context.setOffline(false);
    await page.reload();
    await expect(page.getByText('Eingerichtet.')).toBeVisible({ timeout: 60_000 });
  });
});

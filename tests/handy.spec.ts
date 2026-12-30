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

test.describe('Ohne eigenes Zutun', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Die Fotoerkennung lädt von selbst und macht nach einem Unterbruch weiter', async ({
    page,
    context,
  }) => {
    test.slow();
    await start(page);
    await page.goto('/#/bedarf');
    await expect(page.getByText(/Fotoerkennung lädt, \d+/)).toBeVisible({ timeout: 15_000 });
    await context.setOffline(true);
    await page.waitForTimeout(1000);
    await context.setOffline(false);
    await page.reload();
    await expect(page.getByText('Eingerichtet.')).toBeVisible({ timeout: 60_000 });
  });
});

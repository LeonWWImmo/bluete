import { expect, test } from '@playwright/test';
import { start } from './helpers';

const SAVED = 'bluete-widget';

test('Widget einrichten: Anleitung passt zum Handy und lässt sich trennen', async ({
  page,
}, info) => {
  await start(page);
  await page.goto('/#/bedarf');
  await page.getByRole('link', { name: 'Widget einrichten' }).click();
  await expect(page.getByRole('heading', { name: 'Widget', exact: true })).toBeVisible();
  if (info.project.name === 'android') {
    await expect(page.getByRole('link', { name: 'Widget-App laden' })).toHaveAttribute(
      'href',
      /releases\/download\/.*\.apk$/,
    );
  } else {
    await expect(page.getByRole('button', { name: 'Skript kopieren' })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Verbinden' }).click();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), SAVED))
    .toMatch(/^v=1&d=\d{4}-\d\d-\d\d&s=(\d+,){11}\d+&e=\d+&o=-?\d+&p=\d+&z=\d+$/);
  await page.getByRole('button', { name: 'Verbindung trennen' }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVED)).toBeNull();
});

test('Ohne Widget-App erklärt die Seite, was fehlt', async ({ page }) => {
  await start(page);
  await page.goto('/#/widget/fehlt');
  await expect(page.getByRole('alert')).toContainText('nicht installiert');
});

test('Nach neuen Einträgen wird das Widget erneuert', async ({ page }, info) => {
  await start(page);
  await page.evaluate((key) => localStorage.setItem(key, 'v=1&alt'), SAVED);
  await page.reload();
  const saved = () => page.evaluate((key) => localStorage.getItem(key), SAVED);
  const button = page.getByRole('button', { name: /Widget erneuern/ });
  if (info.project.name === 'iphone') {
    await button.click();
  } else {
    // Android übergibt von selbst, spätestens beim nächsten Tipp.
    await page.waitForTimeout(1600);
    await page.getByRole('heading').first().click();
  }
  await expect.poll(saved).toMatch(/^v=1&d=/);
  await expect(button).toHaveCount(0);
});

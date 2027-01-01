import { expect, test, type Page } from '@playwright/test';
import { mealName, start } from './helpers';

const eat = async (page: Page, food: string) => {
  await page.goto('/#/suchen');
  await page.getByRole('searchbox').fill(food);
  await page
    .getByRole('button', { name: new RegExp(`^${food}`) })
    .first()
    .click();
  await page.getByRole('button', { name: /eintragen$/i }).click();
  await expect(mealName(page)).toBeVisible();
};

test('Trinken: Die Vase füllt sich, Rückgängig nimmt es zurück', async ({ page }) => {
  await start(page);
  const amount = page.locator('.drinks h2');
  await expect(page.locator('.drinks')).toContainText('Sie hat Durst');
  await page.getByRole('button', { name: /^Blume giessen/ }).click();
  await expect(amount).toContainText('0.2 l');
  await page.getByRole('button', { name: /^Schluck/ }).click();
  await expect(amount).toContainText('0.3 l');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(amount).toContainText('0.2 l');
  for (const expected of ['0.7 l', '1.2 l', '1.7 l']) {
    await page.getByRole('button', { name: /^Flasche/ }).click();
    await expect(amount).toContainText(expected);
  }
  await expect(page.locator('.vase')).toHaveAttribute('data-full');
  await expect(page.locator('.drinks')).toContainText('dein Ziel ist erreicht');
});

test('Garten: Heute wächst etwas, das erste Tier zieht ein und bleibt', async ({ page }) => {
  await start(page);
  await page.goto('/#/garten');
  await expect(page.locator('.garden-note')).toContainText('Dein Platz für heute');
  await expect(page.locator('.garden-scene .plant')).toHaveCount(0);

  await eat(page, 'Broccoli');
  await page.goto('/#/heute');
  const news = page.getByRole('link', { name: /Neu im Garten: Schnecke/ });
  await expect(news).toBeVisible();
  await news.click();
  await expect(page.locator('.garden-note')).toContainText('Neu im Garten: Schnecke');
  await expect(page.locator('.garden-scene .plant')).toHaveCount(1);

  await page.locator('.garden-scene .plant').click();
  await expect(page.locator('.garden-note')).toContainText('besonders viel');
  await page.getByRole('link', { name: 'Ansehen' }).click();
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Neu im Garten/ })).toHaveCount(0);

  await page.goto('/#/garten');
  await page.getByRole('button', { name: /Wer kommt als Nächstes/ }).click();
  const list = page.getByRole('dialog', { name: 'Tiere im Garten' });
  await expect(list.getByRole('heading')).toBeInViewport();
  await expect(list.getByRole('listitem')).toHaveCount(12);
  await expect(list.getByText('ist da')).toHaveCount(1);
});

test('Vorrat: vom Korb nach Hause, aufbrauchen, Rezept daraus', async ({ page }) => {
  await start(page);
  await page.goto('/#/einkauf');
  await page.getByRole('textbox').fill('Spinat, Linsen, Feta, Karotten, Seife');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  for (const name of ['Spinat', 'Linsen', 'Feta', 'Karotten', 'Seife']) {
    await page.getByRole('checkbox', { name }).click();
  }
  await page.getByRole('button', { name: 'Zu Hause, in den Vorrat' }).click();
  await expect(page.locator('.basket')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('.basket')).toContainText('Spinat');
  await expect(page.getByRole('link', { name: 'Vorrat', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zu Hause, in den Vorrat' }).click();

  await page.getByRole('link', { name: 'Vorrat (4)' }).click();
  // Seife isst niemand.
  const status = page.locator('.pantry > p[role="status"]');
  await expect(status).toHaveText('4 Sachen, 1 bald aufbrauchen');
  await expect(page.locator('.tile[data-soon]')).toContainText('Spinat');
  await page.locator('.dish').filter({ hasText: 'Linsen mit Spinat und Feta' }).click();
  const dish = page.getByRole('dialog', { name: 'Linsen mit Spinat und Feta' });
  await expect(dish.getByRole('checkbox', { name: /Spinat/ })).toBeChecked();
  await dish.getByRole('button', { name: 'Rest auf die Einkaufsliste' }).click();

  await page.getByRole('button', { name: /^Spinat/ }).click();
  await page.getByRole('dialog').getByLabel('Haltbar bis').fill('2099-01-01');
  await page.keyboard.press('Escape');
  await expect(page.locator('.tile[data-soon]')).toHaveCount(0);
  await page.getByRole('button', { name: /^Karotten/ }).click();
  await page.getByRole('button', { name: 'Aufgebraucht', exact: true }).click();
  await expect(status).toHaveText('3 Sachen');
  await page.reload();
  await expect(status).toHaveText('3 Sachen');
});

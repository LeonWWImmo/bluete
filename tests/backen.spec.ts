import { expect, test } from '@playwright/test';
import { start } from './helpers';

test('Backideen: ansehen, auf die Einkaufsliste, zu Pinterest und eintragen', async ({ page }) => {
  await start(page);
  await page.goto('/#/essen');
  await page.getByRole('link', { name: /Backideen/ }).click();
  await expect(page.getByRole('heading', { name: 'Backideen' })).toBeVisible();
  const all = await page.locator('.bakes li').count();
  await page.getByRole('button', { name: 'Süss' }).click();
  await expect.poll(() => page.locator('.bakes li').count()).toBeLessThan(all);

  await page.getByRole('link', { name: /Bananenbrot/ }).click();
  await expect(page.getByRole('heading', { name: 'Bananenbrot mit Baumnüssen' })).toBeVisible();
  await expect
    .poll(() =>
      page.locator('.bake-picture img').evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBe(640);
  await expect(page.getByRole('link', { name: 'Mehr davon auf Pinterest' })).toHaveAttribute(
    'href',
    /^https:\/\/www\.pinterest\.com\/search\/pins\/\?q=Bananenbrot/,
  );
  await page.getByRole('button', { name: 'Auf die Einkaufsliste' }).click();
  await page.getByRole('button', { name: 'Ansehen' }).click();
  await expect(page.getByRole('checkbox', { name: /^Banane / })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Hühnerei 2 Stück/ })).toBeVisible();

  await page.goBack();
  await page.getByRole('button', { name: 'Mehr', exact: true }).click();
  await expect(page.getByText(/^2 Scheiben, /)).toBeVisible();
  await page.getByRole('button', { name: 'Gegessen, eintragen' }).click();
  await expect(page.getByText('Bananenbrot mit Baumnüssen eingetragen')).toBeVisible();
});

test('Backideen lassen weg, was jemand nicht verträgt', async ({ page }) => {
  await start(page);
  await page.goto('/#/besonderheiten');
  await page.getByRole('button', { name: 'Gluten' }).click();
  await page.goto('/#/backen');
  await expect(page.getByRole('link', { name: /Linsen/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Bananenbrot/ })).toHaveCount(0);
});

test('Training: Eiweissziel steigt, bleibt gespeichert und steht auf Heute', async ({ page }) => {
  await start(page);
  await page.goto('/#/koerper');
  await page.getByRole('link', { name: /Training und Eiweiss/ }).click();
  const isOn = page.getByRole('switch', { name: /Krafttraining/ });
  await isOn.click();
  const total = page.locator('.bars .bar-row').first();
  const before = await total.textContent();
  await page.getByRole('button', { name: 'Abnehmen' }).click();
  await expect(total).not.toHaveText(before ?? '');
  await page.getByRole('button', { name: 'Montag' }).click();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(isOn).toBeChecked();
  await expect(page.getByRole('button', { name: 'Montag' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goto('/#/heute');
  await expect(page.getByRole('link', { name: /g Eiweiss/ })).toBeVisible();
});

test('Training: Bei einer Nierenkrankheit steigt das Eiweissziel nicht', async ({ page }) => {
  await start(page);
  await page.goto('/#/besonderheiten');
  await page.getByRole('switch', { name: /Nierenkrankheit/ }).click();
  await page.goto('/#/training');
  await page.getByRole('switch', { name: /Krafttraining/ }).click();
  await expect(page.getByText(/kann viel Eiweiss schaden/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aufbauen' })).toHaveCount(0);
});

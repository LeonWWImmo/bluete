import { expect, test } from '@playwright/test';
import { start } from './helpers';

test('Backideen: ansehen, auf die Einkaufsliste, zu Pinterest und eintragen', async ({ page }) => {
  await start(page);
  await page.goto('/#/essen');
  await page.getByRole('link', { name: /Backideen/ }).click();
  await expect(page.getByRole('heading', { name: 'Backideen' })).toBeVisible();
  const cards = page.locator('.board li');
  await expect.poll(() => cards.count()).toBeGreaterThan(30);
  const all = await cards.count();
  await page.getByRole('button', { name: 'Süss', exact: true }).click();
  await expect.poll(() => cards.count()).toBeLessThan(all);

  await page.getByRole('link', { name: /Bananenbrot/ }).click();
  await expect(page.getByRole('heading', { name: 'Bananenbrot mit Baumnüssen' })).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('.bake-picture img')
        .first()
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBe(640);
  await expect(page.getByRole('link', { name: 'Mehr davon auf Pinterest' })).toHaveAttribute(
    'href',
    /^https:\/\/www\.pinterest\.com\/search\/pins\/\?q=Bananenbrot/,
  );
  await page
    .getByRole('checkbox', { name: /^Käsereibutter|^Butter|^Rapsöl/ })
    .first()
    .check();
  await page.getByRole('button', { name: 'Rest auf die Einkaufsliste' }).click();
  await page.getByRole('button', { name: 'Ansehen' }).click();
  await expect(page.getByRole('checkbox', { name: /^Banane / })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Hühnerei 2 Stück/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Rapsöl|^Käsereibutter/ })).toHaveCount(0);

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
  await expect(page.locator('.today').getByRole('link', { name: /g Eiweiss/ })).toBeVisible();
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

test('Pinnwand: Herz bleibt, Auswahl und Stelle sind nach einem Rezept noch da', async ({
  page,
}) => {
  await start(page);
  await page.goto('/#/backen');
  const heart = page.getByRole('button', { name: 'Shakshuka merken' });
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  const scrollTop = () => page.locator('main.screen').evaluate((screen) => screen.scrollTop);
  await page.locator('main.screen').evaluate((screen) => screen.scrollTo(0, 1500));
  await expect.poll(scrollTop).toBeGreaterThan(1400);
  await page
    .locator('.pin a')
    .nth(12)
    .evaluate((link: HTMLElement) => link.click());
  await expect(page.getByRole('heading', { name: 'Zutaten' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Backideen' })).toBeAttached();
  await expect.poll(scrollTop).toBeGreaterThan(1400);

  await page.waitForTimeout(300);
  await page.reload();
  await page.getByRole('button', { name: 'Gemerkt' }).click();
  await expect(page.locator('.board li')).toHaveCount(1);
  await page.goto('/#/rezepte');
  await expect(page.getByRole('link', { name: /Shakshuka/ })).toBeVisible();
});

test('Kochen Schritt für Schritt mit Wecker', async ({ page }) => {
  await page.clock.install();
  await start(page);
  await page.goto('/#/backen/zimtschnecken');
  await page.getByRole('button', { name: 'Los geht’s' }).click();
  const cook = page.getByRole('dialog', { name: /zubereiten/ });
  await expect(cook.getByText('Schritt 1 von 5')).toBeVisible();
  await cook.getByRole('button', { name: 'Weiter' }).click();
  await cook.getByRole('button', { name: 'Wecker auf 60 Minuten' }).click();
  await cook.getByRole('button', { name: 'Weiter' }).click();
  await expect(cook.getByText(/^59:\d\d$|^1:00:00$/)).toBeVisible();
  await page.clock.fastForward('01:00:05');
  await cook.getByRole('button', { name: 'Zeit ist um, ausschalten' }).click();
  for (let step = 0; step < 2; step += 1)
    await cook.getByRole('button', { name: 'Weiter' }).click();
  await cook.getByRole('button', { name: 'Fertig' }).click();
  await expect(cook.getByRole('heading', { name: 'E Guete!' })).toBeVisible();
  await cook.getByRole('button', { name: 'Eintragen' }).click();
  await expect(page.getByText('Zimtschnecken eingetragen')).toBeVisible();
});

test('Einkaufsliste: nach Abteilung, in den Korb legen, leeren und zurückholen', async ({
  page,
}) => {
  await start(page);
  await page.goto('/#/einkauf');
  await page.getByRole('textbox').fill('Cola, Äpfel, Waschmittel');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await page.getByRole('button', { name: 'Milch auf die Liste' }).click();
  await expect(page.locator('.shopping-list b')).toHaveText([
    'Äpfel',
    'Milch',
    'Cola',
    'Waschmittel',
  ]);
  await page.getByRole('checkbox', { name: 'Cola' }).click();
  await expect(page.getByRole('status')).toHaveText('1 von 4 im Korb');
  await expect(page.locator('.basket')).toContainText('Cola');
  // Eine lange Liste ist nach Abteilungen getrennt.
  await page.getByRole('textbox').fill('Brot, Reis, Lachs, Nüsse, Käse, Tomaten, Seife, Mehl');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.locator('.shopping-list')).toHaveCount(7);
  await expect(page.locator('.aisle h2').first()).toHaveText('Früchte und Gemüse');
  await page.getByRole('button', { name: 'Nur leeren' }).click();
  await expect(page.locator('.basket')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('.basket')).toContainText('Cola');
});

test('Training: Mit Sichelzellkrankheit ist das Eiweissziel frei wählbar', async ({ page }) => {
  await start(page);
  await page.goto('/#/besonderheiten');
  await page.getByRole('switch', { name: /^Sichelzellkrankheit/ }).click();
  await page.goto('/#/training');
  const total = page.locator('.bars .bar-row').first();
  await page.getByRole('switch', { name: /Krafttraining/ }).click();
  const before = await total.textContent();
  await page.getByRole('button', { name: 'Abnehmen' }).click();
  await expect(total).not.toHaveText(before ?? '');
  await expect(page.locator('.training-limit')).toHaveCount(0);
});

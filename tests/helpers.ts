import { expect, type Page } from '@playwright/test';

export async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Loslegen' }).click();
  await expect(page.getByRole('heading', { name: 'Noch nichts eingetragen' })).toBeVisible();
}

export const mealName = (page: Page) => page.getByRole('textbox', { name: 'Name der Mahlzeit' });

export const pickPhoto = async (page: Page, file: string | { name: string; buffer: Buffer }) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Galerie' }).click();
  await (
    await chooser
  ).setFiles(typeof file === 'string' ? file : { ...file, mimeType: 'image/png' });
};

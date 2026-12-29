import { expect, test } from '@playwright/test';

test('each local start and reset hides auxiliary HUD even after H was used', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(page.locator('header')).toBeHidden();
  await page.keyboard.press('KeyH');
  await expect(page.locator('header')).toBeVisible();
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.locator('header')).toBeHidden();
  await page.keyboard.press('KeyH');
  await page.getByRole('button', { name: 'Men\u00fa', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(page.locator('header')).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Mear', exact: true }),
  ).toBeVisible();
});

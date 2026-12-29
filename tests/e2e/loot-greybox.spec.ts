import { expect, test } from '@playwright/test';

test('local factory greybox keeps the original selectable and exposes inspection views', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(
    page.getByRole('radio', { name: 'Arena abierta', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('radio', { name: 'El Botin - greybox', exact: true })
    .click();
  await expect(
    page.getByRole('radio', { name: '3 bots', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(
    page.getByRole('spinbutton', { name: 'Tiempo por ronda', exact: true }),
  ).toHaveValue('90');
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  const canvas = page.locator('#scene canvas');
  await expect(canvas).toHaveAttribute('data-map', 'loot');
  await page.waitForTimeout(600);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('F6');
  await expect(canvas).toHaveAttribute('data-inspection', 'isometric');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeHidden();
  await page.waitForTimeout(700);
  await page.screenshot({ path: testInfo.outputPath('factory-isometric.png') });
  await page.keyboard.press('F6');
  await expect(canvas).toHaveAttribute('data-inspection', 'top');
  await page.screenshot({ path: testInfo.outputPath('factory-top.png') });
  await page.keyboard.press('F6');
  await expect(canvas).toHaveAttribute('data-inspection', 'free');
  await page.screenshot({ path: testInfo.outputPath('factory-free.png') });
  await page.keyboard.press('F6');
  await expect(canvas).toHaveAttribute('data-inspection', 'gameplay');
  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'Arena abierta', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(page.locator('#scene canvas')).toHaveAttribute(
    'data-map',
    'vertical',
  );
  expect(errors).toEqual([]);
});

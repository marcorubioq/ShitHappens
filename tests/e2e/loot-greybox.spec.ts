import { menuStep, selectArena, selectBots, startMatch } from './menu-controls';
import { expect, test } from '@playwright/test';

test('local factory greybox keeps the original selectable and exposes inspection views', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await menuStep(page, 'Partida');
  await expect(
    page.getByRole('radio', { name: 'Combate libre', exact: true }),
  ).toBeVisible();
  await selectArena(page, 'loot');
  await menuStep(page, 'Jugadores');
  await expect(
    page.getByLabel('Bots disponibles', { exact: true }),
  ).toHaveValue('3');
  await menuStep(page, 'Partida');
  await expect(
    page.getByRole('spinbutton', { name: 'Tiempo por ronda', exact: true }),
  ).toHaveValue('90');
  await selectBots(page, 0);
  await startMatch(page);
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
  await selectArena(page, 'vertical');
  await startMatch(page);
  await expect(page.locator('#scene canvas')).toHaveAttribute(
    'data-map',
    'vertical',
  );
  expect(errors).toEqual([]);
});

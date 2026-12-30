import { selectArena, selectBots, startMatch } from './menu-controls';
import { expect, test } from '@playwright/test';

test('each local start and reset hides auxiliary HUD even after H was used', async ({
  page,
}) => {
  await page.goto('/');
  await selectBots(page, 0);
  await selectArena(page, 'flat');
  await startMatch(page);
  await expect(page.locator('header')).toBeHidden();
  await page.keyboard.press('KeyH');
  await expect(page.locator('header')).toBeVisible();
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.locator('header')).toBeHidden();
  await page.keyboard.press('KeyH');
  await page.getByRole('button', { name: 'Men\u00fa', exact: true }).click();
  await startMatch(page);
  await expect(page.locator('header')).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Mear', exact: true }),
  ).toBeVisible();
});

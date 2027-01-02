import { selectArena, selectBots, startMatch } from './menu-controls';
import { expect, test } from '@playwright/test';
import { captureMouse } from './camera-controls';

test('a key fires its ability without a click, and a click repeats the last one', async ({
  page,
}) => {
  await page.goto('/');
  await selectBots(page, 0);
  await selectArena(page, 'flat');
  await startMatch(page);
  await captureMouse(page);
  const status = page.locator('.combat-status');
  const cooldown = async (id: string) =>
    Number(
      await page.getByTestId(`ability-${id}`).getAttribute('data-cooldown'),
    );
  await page.keyboard.press('KeyQ');
  await expect(status).toContainText('Chorro');
  // One press gives the whole stream: still running after a second.
  await page.waitForTimeout(1000);
  await expect(status).toContainText('Chorro');
  await expect.poll(() => cooldown('pee')).toBeGreaterThan(1);
  await page.keyboard.press('KeyE');
  await expect.poll(() => cooldown('vomit')).toBeGreaterThan(3);
  await expect.poll(() => cooldown('vomit'), { timeout: 15000 }).toBe(0);
  await page.mouse.click(720, 450);
  await expect.poll(() => cooldown('vomit')).toBeGreaterThan(3);
});

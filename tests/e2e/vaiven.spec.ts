import { expect, test } from '@playwright/test';
import { menuStep, selectArena, selectBots, startMatch } from './menu-controls';

test('El vaivén: se elige en el menú, carga su modelo y avisa qué baño está abierto', async ({
  page,
}, testInfo) => {
  // The change of end alone may take 25 s of game time, slower on a CPU.
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const model = page.waitForResponse((r) => r.url().endsWith('vaiven.glb'));
  await page.goto('/');
  await selectArena(page, 'loot');
  await menuStep(page, 'Partida');
  await page.getByRole('button', { name: 'El vaivén', exact: true }).click();
  await selectBots(page, 1);
  await startMatch(page);
  expect((await model).ok()).toBe(true);
  const delivery = page.locator('.loot-hud .delivery');
  await expect(delivery).toHaveAttribute('data-active', 'west');
  await expect(delivery).toContainText('ENTREGA EN A');
  await page.screenshot({ path: testInfo.outputPath('vaiven.png') });
  // After a delivery or 25 s, whichever comes first, the other end opens.
  await expect(page.locator('.delivery-banner')).toContainText('Ahora en B', {
    timeout: 90_000,
  });
  await expect(delivery).toHaveAttribute('data-active', 'east');
  await page.screenshot({ path: testInfo.outputPath('vaiven-cambio.png') });
  expect(errors).toEqual([]);
});

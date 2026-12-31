import {
  readyPlayers,
  selectArena,
  selectBots,
  startMatch,
} from './menu-controls';
import { test, expect } from '@playwright/test';
import type { Page, BrowserContext } from '@playwright/test';

test('ten real WebRTC clients play El Botin L2, reject late joins and replace a disconnected guest with a bot', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const contexts: BrowserContext[] = [];
  const pages: Page[] = [];
  const errors: string[] = [];
  try {
    for (let i = 0; i < 10; i++) {
      const context = await browser.newContext({
        viewport: { width: 1000, height: 760 },
      });
      contexts.push(context);
      const page = await context.newPage();
      pages.push(page);
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/');
      await readyPlayers(page);
      if (i === 0) {
        await selectArena(page, 'loot');
        await selectBots(page, 9);
        await page
          .getByRole('button', { name: 'CREAR SALA', exact: true })
          .click();
        await expect(page.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
      } else {
        await page
          .getByLabel('Código de sala', { exact: true })
          .fill(await pages[0]!.getByTestId('room-code').innerText());
        await page.getByRole('button', { name: 'UNIRSE', exact: true }).click();
        await expect(page.getByTestId('peer-status')).toContainText(
          'Sala lista',
          { timeout: 20000 },
        );
      }
    }
    const host = pages[0]!;
    await expect(
      host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(10);
    await expect(host.getByTestId('peer-status')).toContainText('Sala lista');
    await host.screenshot({ path: 'test-results/p2p10-lobby.png' });
    const roomCode = await host.getByTestId('room-code').innerText();
    await startMatch(host);
    for (const page of pages) {
      await expect(
        page.getByLabel('Estado de partida', { exact: true }),
      ).toBeVisible({ timeout: 20000 });
      await expect(page.getByTestId('state')).toBeHidden();
      await page.keyboard.press('KeyH');
      await expect(page.getByTestId('participant')).toHaveCount(10);
      await expect(
        page.locator('[data-testid="participant"][data-bot="true"]'),
      ).toHaveCount(0);
    }
    await expect
      .poll(
        async () => Number(await pages[8]!.getByTestId('tick').innerText()),
        { timeout: 20000 },
      )
      .toBeGreaterThan(30);
    await pages[9]!.close();
    await expect(
      host.locator('[data-testid="participant"][data-bot="true"]'),
    ).toHaveCount(1, { timeout: 15000 });
    await expect(
      pages[8]!.locator('[data-testid="participant"][data-bot="true"]'),
    ).toHaveCount(1);
    await expect(host.getByTestId('participant')).toHaveCount(10);
    const lateContext = await browser.newContext();
    contexts.push(lateContext);
    const late = await lateContext.newPage();
    await late.goto('/');
    // Nine running games share the CPU with this page, so it can take longer to load.
    await expect(
      late.getByRole('dialog', { name: 'Lobby de partida' }),
    ).toBeVisible({ timeout: 20000 });
    await readyPlayers(late);
    await late.getByLabel('Código de sala', { exact: true }).fill(roomCode);
    await late.getByRole('button', { name: 'UNIRSE', exact: true }).click();
    await expect(late.getByLabel('Sala P2P')).toContainText('comenzo', {
      timeout: 10000,
    });
    await host.screenshot({ path: 'test-results/p2p10-bot-replacement.png' });
    expect(errors).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});

import { test, expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import {
  menuStep,
  readyPlayers,
  selectBots,
  startMatch,
} from './menu-controls';
test('four real peers keep capacity and stable slots after guests leave; guests cannot configure and can resume', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const contexts: BrowserContext[] = [],
    pages: Page[] = [],
    errors: string[] = [];
  try {
    for (let i = 0; i < 4; i++) {
      const context = await browser.newContext();
      contexts.push(context);
      const page = await context.newPage();
      pages.push(page);
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/');
      await readyPlayers(page);
      if (i === 0) {
        await selectBots(page, 3);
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
    const host = pages[0]!,
      guest = pages[3]!;
    await expect(host.getByTestId('lobby-slot')).toHaveCount(4);
    await expect(host.getByTestId('participant-summary')).toContainText(
      '4 humano(s) + 0 bots',
    );
    await pages[1]!.close();
    await pages[2]!.close();
    await expect(host.getByTestId('participant-summary')).toContainText(
      '2 humano(s) + 2 bots',
    );
    await expect(
      host.getByLabel('Bots disponibles', { exact: true }),
    ).toHaveAttribute('min', '2');
    await expect(
      host.getByRole('button', {
        name: 'Reducir Bots disponibles',
        exact: true,
      }),
    ).toBeDisabled();
    await menuStep(guest, 'Partida');
    for (const control of await guest.getByRole('radio').all())
      await expect(control).toBeDisabled();
    await readyPlayers(guest);
    await expect(
      guest.getByLabel('Bots disponibles', { exact: true }),
    ).toBeDisabled();
    await startMatch(host);
    await expect(
      guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible({ timeout: 20000 });
    await guest.keyboard.press('KeyH');
    await expect(guest.getByTestId('participant')).toHaveCount(4);
    await expect(guest.getByTestId('participant').first()).toContainText('Tú');
    await guest.keyboard.press('Escape');
    await expect(
      guest.getByRole('button', { name: 'VOLVER A LA PARTIDA', exact: true }),
    ).toBeVisible();
    await guest
      .getByRole('button', { name: 'VOLVER A LA PARTIDA', exact: true })
      .click();
    await expect(
      guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});

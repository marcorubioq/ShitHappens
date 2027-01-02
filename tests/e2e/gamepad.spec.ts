import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  selectArena,
  selectBots,
  startMatch,
  readyPlayers,
} from './menu-controls';
async function virtualPad(page: Page) {
  await page.addInitScript(() => {
    const pad = {
      id: 'Virtual standard controller',
      index: 0,
      mapping: 'standard',
      connected: true,
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({
        pressed: false,
        touched: false,
        value: 0,
      })),
    };
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [pad],
      configurable: true,
    });
    Object.defineProperty(window, 'virtualPad', { value: pad });
  });
}
async function setPad(
  page: Page,
  axes: number[] = [0, 0, 0, 0],
  held: number[] = [],
) {
  await page.evaluate(
    ({ axes, held }) => {
      const pad = (
        window as unknown as {
          virtualPad: {
            axes: number[];
            buttons: { pressed: boolean; value: number }[];
          };
        }
      ).virtualPad;
      pad.axes = axes;
      pad.buttons.forEach((b, i) => {
        b.pressed = held.includes(i);
        b.value = b.pressed ? 1 : 0;
      });
    },
    { axes, held },
  );
}
async function tap(page: Page, index: number) {
  await setPad(page, undefined, [index]);
  await page.waitForTimeout(200);
  await setPad(page);
  await page.waitForTimeout(200);
}

test('gamepad navigates V3 without mouse and confirms a mode', async ({
  page,
}) => {
  await virtualPad(page);
  await page.goto('/');
  await expect(page.getByLabel('Estado del mando')).toContainText(
    'Mando conectado',
  );
  await tap(page, 0);
  await expect(
    page.getByRole('radiogroup', { name: 'Modo de juego' }),
  ).toBeVisible();
  await expect(page.locator(':focus')).toBeVisible();
  await tap(page, 13);
  await expect(page.locator(':focus')).toBeVisible();
  await tap(page, 2);
  await expect(
    page.getByRole('button', { name: 'JUGAR', exact: true }),
  ).toBeVisible();
});

test('gamepad picks a map before continuing and never starts from a card', async ({
  page,
}) => {
  await virtualPad(page);
  await page.goto('/');
  await selectArena(page, 'loot');
  const tower = page.getByRole('button', {
    name: 'La torre central',
    exact: true,
  });
  await tap(page, 13); // The first press only wakes the pad up.
  await tower.focus();
  await tap(page, 0);
  await expect(tower).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 0);
  await expect(page.getByLabel('Tu personaje')).toBeVisible();
  const play = page.getByRole('button', { name: '¡A JUGAR!', exact: true });
  await page.getByRole('button', { name: 'Gato', exact: true }).focus();
  await tap(page, 0);
  await expect(play).toBeFocused();
  await tap(page, 0);
  await expect(
    page.getByLabel('Estado de partida', { exact: true }),
  ).toBeVisible();
});

test('gamepad moves, aims, jumps, charges/releases, disconnects safely and leaves keyboard usable', async ({
  page,
}) => {
  await virtualPad(page);
  await page.goto('/');
  await selectArena(page, 'flat');
  await selectBots(page, 0);
  await startMatch(page);
  await page.waitForTimeout(600);
  const canvas = page.locator('#scene canvas');
  const yaw = Number(await canvas.getAttribute('data-camera-yaw'));
  await page.keyboard.press('KeyH');
  const x = Number(await page.getByTestId('position-x').innerText());
  const z = Number(await page.getByTestId('position-z').innerText());
  await setPad(page, [0, -0.65, 0.7, 0]);
  await expect
    .poll(async () =>
      Math.abs(Number(await canvas.getAttribute('data-camera-yaw')) - yaw),
    )
    .toBeGreaterThan(0.2);
  await expect
    .poll(async () =>
      Math.hypot(
        Number(await page.getByTestId('position-x').innerText()) - x,
        Number(await page.getByTestId('position-z').innerText()) - z,
      ),
    )
    .toBeGreaterThan(0.3);
  await setPad(page);
  await page.waitForTimeout(250);
  await expect(page.locator('.mouse-camera-hint')).toContainText('Mando');
  await tap(page, 0);
  await tap(page, 12); // Pee selected directly.
  await expect(page.getByTestId('jumps')).toHaveText('1');
  const zoom = Number(await canvas.getAttribute('data-camera-zoom-target'));
  await setPad(page, [0, 0, 0, 1], [6]);
  await expect
    .poll(async () =>
      Number(await canvas.getAttribute('data-camera-zoom-target')),
    )
    .toBeGreaterThan(zoom + 0.2);
  await setPad(page);
  await expect(page.getByTestId('ability-pee')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await setPad(page, undefined, [7]);
  await expect(page.getByTestId('ability-pee')).toHaveClass(/active/);
  await page.evaluate(() => {
    (
      window as unknown as { virtualPad: { connected: boolean } }
    ).virtualPad.connected = false;
  });
  await expect(page.getByTestId('ability-pee')).not.toHaveClass(/active/);
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await page.evaluate(() => {
    (
      window as unknown as { virtualPad: { connected: boolean } }
    ).virtualPad.connected = true;
  });
  await page.waitForTimeout(250);
  // Reconnecting while holding RT does not fire until neutral.
  await expect(
    page.getByRole('progressbar', { name: 'Carga de vómito' }),
  ).toHaveAttribute('aria-valuenow', '0');
  await setPad(page);
  await page.waitForTimeout(250);
  await setPad(page, undefined, [7]);
  await expect
    .poll(async () =>
      Number(
        await page
          .getByRole('progressbar', { name: 'Carga de vómito' })
          .getAttribute('aria-valuenow'),
      ),
    )
    .toBeGreaterThan(25);
  await setPad(page);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(0);
  await tap(page, 8);
  await tap(page, 9);
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
});

test('P2P guest sends gamepad jump and dash through the existing input protocol', async ({
  browser,
}) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  try {
    const host = await hostContext.newPage(),
      guest = await guestContext.newPage();
    await virtualPad(guest);
    await host.goto('/');
    await selectArena(host, 'flat');
    await selectBots(host, 3);
    await readyPlayers(host);
    await host.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
    await guest.goto('/');
    await readyPlayers(guest);
    await guest
      .getByLabel('Código de sala', { exact: true })
      .fill(await host.getByTestId('room-code').innerText());
    await guest.getByRole('button', { name: 'UNIRSE', exact: true }).click();
    await expect(guest.getByTestId('peer-status')).toContainText('Sala lista');
    await expect(
      host.locator('[data-testid=lobby-slot][data-human=true]'),
    ).toHaveCount(2);
    await startMatch(host);
    await expect(
      guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible();
    await guest.keyboard.press('KeyH');
    await guest.waitForTimeout(700);
    await tap(guest, 0);
    await expect(guest.getByTestId('jumps')).toHaveText('1');
    await tap(guest, 1);
    await expect
      .poll(async () =>
        Number(
          await guest.getByTestId('ability-dash').getAttribute('data-cooldown'),
        ),
      )
      .toBeGreaterThan(0);
  } finally {
    await guestContext.close();
    await hostContext.close();
  }
});

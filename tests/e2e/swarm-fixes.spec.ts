import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { WebSocket as SignalSocket } from 'ws';
import {
  menuStep,
  readyPlayers,
  selectArena,
  selectBots,
  startMatch,
} from './menu-controls';
async function openPair(browser: Browser, slow = false) {
  const a = await browser.newContext(),
    b = await browser.newContext();
  if (slow)
    await a.addInitScript(() => {
      const original = RTCPeerConnection.prototype.setRemoteDescription as (
        this: RTCPeerConnection,
        description?: RTCSessionDescriptionInit,
      ) => Promise<void>;
      let first = true;
      RTCPeerConnection.prototype.setRemoteDescription = async function (
        description,
      ) {
        if (first) {
          first = false;
          await new Promise((resolve) => setTimeout(resolve, 11000));
        }
        return original.call(this, description);
      };
    });
  const host = await a.newPage(),
    guest = await b.newPage();
  for (const page of [host, guest]) {
    await page.goto('/');
    await readyPlayers(page);
  }
  await selectArena(host, 'flat');
  await selectBots(host, 3);
  await host.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
  await expect(host.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
  const code = await host.getByTestId('room-code').innerText();
  await guest.getByLabel('Código de sala', { exact: true }).fill(code);
  await guest.getByRole('button', { name: 'UNIRSE', exact: true }).click();
  await expect(guest.getByTestId('peer-status')).toContainText('Sala lista', {
    timeout: 25000,
  });
  await expect(
    host.locator('[data-testid="lobby-slot"][data-human="true"]'),
  ).toHaveCount(2);
  await expect(host.getByTestId('peer-status')).toContainText('Sala lista');
  return { a, b, host, guest, code };
}
async function reveal(page: Page) {
  const restore = page.getByRole('button', {
    name: 'Mostrar interfaz',
    exact: true,
  });
  await expect(restore).toBeVisible();
  await restore.click();
}
test('swarm: Space/arrows operate the menu, reselecting a mode preserves settings and bots remain bounded', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'JUGAR', exact: true }).focus();
  await page.keyboard.press('Space');
  const combat = page.getByRole('radio', {
    name: 'Combate libre',
    exact: true,
  });
  await expect(combat).toBeVisible();
  await combat.focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    page.getByRole('radio', { name: 'El Botín', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await selectBots(page, 8);
  await menuStep(page, 'Rondas');
  await page.getByLabel('Tiempo por ronda', { exact: true }).fill('150');
  await menuStep(page, 'Revisión');
  await page.getByRole('button', { name: 'Editar Modo', exact: true }).click();
  await page.getByRole('radio', { name: 'El Botín', exact: true }).click();
  await page.getByRole('button', { name: 'GUARDAR ›', exact: true }).click();
  await expect(page.locator('.summary')).toContainText('1 humano(s) + 8 bots');
  await expect(page.locator('.summary')).toContainText('150 s');
  await menuStep(page, 'Jugadores');
  await page.getByLabel('Bots disponibles', { exact: true }).fill('14');
  await expect(
    page.getByLabel('Bots disponibles', { exact: true }),
  ).toHaveValue('12');
  await expect(page.getByTestId('participant-summary')).toHaveText(
    '1 humano(s) + 12 bots · 13 participantes.',
  );
  await page.getByLabel('Bots disponibles', { exact: true }).fill('-2');
  await expect(page.getByTestId('participant-summary')).toHaveText(
    '1 humano(s) + 0 bots · 1 participantes.',
  );
});
test('swarm: one rejected SDP drops only that peer and the healthy pair can still play', async ({
  browser,
}) => {
  test.setTimeout(45000);
  const room = await openPair(browser);
  let third: SignalSocket | undefined;
  try {
    third = new SignalSocket('ws://127.0.0.1:8787/signal', {
      origin: 'http://127.0.0.1:4173',
    });
    third.on('error', () => undefined);
    await new Promise<void>((resolve) => third!.once('open', resolve));
    const joined = new Promise<void>((resolve) =>
      third!.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'joined') resolve();
      }),
    );
    third.send(JSON.stringify({ version: 2, type: 'join', code: room.code }));
    await joined;
    await expect(
      room.host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(3);
    third.send(
      JSON.stringify({
        version: 2,
        type: 'description',
        description: { type: 'answer', sdp: 'invalid-test-description' },
      }),
    );
    await expect(
      room.host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(2);
    await expect(room.host.getByTestId('room-code')).toHaveText(room.code);
    await expect(room.guest.getByTestId('peer-status')).toContainText(
      'Sala lista',
    );
    await startMatch(room.host);
    await expect(
      room.guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible();
    await expect(room.guest.getByTestId('state')).toHaveAttribute(
      'data-state',
      'grounded',
    );
    await room.guest.keyboard.press('Space');
    await expect(room.guest.getByTestId('jumps')).toHaveText('1');
  } finally {
    third?.close();
    await room.a.close();
    await room.b.close();
  }
});
test('swarm: an eleven-second negotiation survives readiness and subsequent heartbeats', async ({
  browser,
}) => {
  test.setTimeout(45000);
  const room = await openPair(browser, true);
  try {
    await room.guest.waitForTimeout(2500);
    await expect(room.host.getByTestId('peer-status')).toContainText(
      'Sala lista',
    );
    await expect(room.guest.getByTestId('peer-status')).toContainText(
      'Sala lista',
    );
    await expect(room.guest.getByTestId('room-code')).toHaveText(room.code);
  } finally {
    await room.a.close();
    await room.b.close();
  }
});
for (const kind of ['physics', 'combat'] as const)
  test(`swarm: ${kind} preset keeps disconnected slots controlled by bots`, async ({
    browser,
  }) => {
    test.setTimeout(45000);
    const room = await openPair(browser);
    try {
      await startMatch(room.host);
      await expect(
        room.guest.getByLabel('Estado de partida', { exact: true }),
      ).toBeVisible();
      await room.b.close();
      await room.host.keyboard.press('KeyH');
      await expect(
        room.host.locator('[data-testid="participant"][data-bot="true"]'),
      ).toHaveCount(3);
      await room.host.keyboard.press('F2');
      if (kind === 'combat') {
        await room.host
          .getByText('Combate · parámetros y cooldowns', { exact: true })
          .click();
        await room.host
          .getByRole('button', {
            name: 'Aplicar combate y reiniciar',
            exact: true,
          })
          .click();
      } else
        await room.host
          .getByRole('button', { name: 'Aplicar y reiniciar', exact: true })
          .click();
      await reveal(room.host);
      await expect(
        room.host.locator('[data-testid="participant"][data-bot="false"]'),
      ).toHaveCount(1);
      await expect(
        room.host.locator('[data-testid="participant"][data-bot="true"]'),
      ).toHaveCount(3);
      await expect(room.host.getByTestId('bot-count')).toHaveText('3');
    } finally {
      await room.a.close();
      await room.b.close();
    }
  });

import {
  menuStep,
  readyPlayers,
  selectArena,
  selectBots,
  startMatch,
} from './menu-controls';
import { captureMouse } from './camera-controls';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test('two WebRTC peers share authority, controls, rounds, rematch and host disconnect', async ({
  browser,
}) => {
  test.setTimeout(125000);
  const a = await browser.newContext(),
    b = await browser.newContext();
  const host = await a.newPage(),
    guest = await b.newPage(),
    errors: string[] = [];
  for (const p of [host, guest])
    p.on('pageerror', (e) => errors.push(e.message));
  try {
    await Promise.all([host.goto('/'), guest.goto('/')]);
    await readyPlayers(host);
    await readyPlayers(guest);
    await host.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
    const code = await host.getByTestId('room-code').innerText();
    await guest.getByLabel('Código de sala', { exact: true }).fill(code);
    await guest.getByRole('button', { name: 'UNIRSE', exact: true }).click();
    await expect(host.getByTestId('peer-status')).toContainText('Sala lista', {
      timeout: 25000,
    });
    await expect(guest.getByTestId('peer-status')).toContainText('Sala lista', {
      timeout: 25000,
    });
    // The menu polls the roster; choosing bots before it sees the guest changes the capacity.
    await expect(
      host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(2);
    await selectBots(host, 0);
    await selectArena(host, 'flat');
    await menuStep(host, 'Partida');
    await host.getByLabel('Cantidad de rondas', { exact: true }).fill('1');
    await host.getByLabel('Tiempo por ronda', { exact: true }).fill('30');
    await expect(guest.getByLabel('Sala P2P')).toContainText('1 rondas');
    await host.screenshot({ path: 'test-results/p2p-host-lobby.png' });
    await startMatch(host);
    await expect(
      guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await guest.keyboard.press('F2');
    const diagnostics = guest.getByRole('region', { name: 'Diagnóstico P2P' });
    await expect(diagnostics).toContainText(/FPS de esta ventana: [1-9]\d*/);
    await expect(diagnostics).toContainText(
      /Estados del anfitrión: [1-9]\d*\.\d\/s/,
    );
    await guest.keyboard.press('F2');
    await host.keyboard.press('KeyH');
    await guest.keyboard.press('KeyH');
    await expect(guest.getByTestId('participant')).toHaveCount(2);
    await expect(guest.getByTestId('state')).toHaveAttribute(
      'data-state',
      'grounded',
    );
    const before = Number(await guest.getByTestId('position-z').innerText());
    const settled = () =>
      expect(guest.getByTestId('state')).toHaveAttribute(
        'data-state',
        'grounded',
      );
    // Stop as soon as the guest has moved; a timed walk can reach the edge.
    await guest.keyboard.down('KeyW');
    await expect
      .poll(
        async () =>
          Math.abs(
            Number(await guest.getByTestId('position-z').innerText()) - before,
          ),
        { intervals: [50] },
      )
      .toBeGreaterThan(0.5);
    await guest.keyboard.up('KeyW');
    await settled();
    await guest.keyboard.press('Space');
    await expect(guest.getByTestId('jumps')).toHaveText('1');
    // Abilities are ignored while the character is off balance.
    await settled();
    await guest.keyboard.press('KeyE');
    await captureMouse(guest);
    await guest.mouse.click(800, 400);
    await expect
      .poll(async () =>
        Number(
          await guest
            .getByTestId('ability-vomit')
            .getAttribute('data-cooldown'),
        ),
      )
      .toBeGreaterThan(2);
    // A dash is ignored during the first 0.25 s of the vomit.
    await expect
      .poll(async () =>
        Number(
          await guest
            .getByTestId('ability-vomit')
            .getAttribute('data-cooldown'),
        ),
      )
      .toBeLessThan(3.7);
    await guest.keyboard.press('Shift');
    await expect
      .poll(async () =>
        Number(
          await guest.getByTestId('ability-dash').getAttribute('data-cooldown'),
        ),
      )
      .toBeGreaterThan(1);
    await guest.screenshot({ path: 'test-results/p2p-guest-play.png' });
    await host.getByRole('button', { name: 'Pausar', exact: true }).click();
    await guest.waitForTimeout(250);
    const tick = await guest.getByTestId('tick').innerText();
    await guest.waitForTimeout(250);
    await expect(guest.getByTestId('tick')).toHaveText(tick);
    await host.getByRole('button', { name: 'Reanudar', exact: true }).click();
    await expect(
      host.getByRole('dialog', { name: 'Resultado de partida' }),
    ).toBeVisible({ timeout: 45000 });
    await expect(
      guest.getByRole('dialog', { name: 'Resultado de partida' }),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      guest.getByRole('button', { name: 'Esperando al anfitrión' }),
    ).toBeDisabled();
    await host.getByRole('button', { name: 'Revancha' }).click();
    await expect(
      guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible();
    // A slow browser may only render the restarted timer a few seconds in.
    await expect(guest.getByTestId('round-timer')).toHaveText(/^0:(30|2\d)$/);
    await host.close();
    await expect(
      guest.getByRole('dialog', { name: 'Lobby de partida' }),
    ).toBeVisible({ timeout: 15000 });
    await readyPlayers(guest);
    await expect(guest.getByLabel('Sala P2P')).toContainText(
      /salió|desconect|conexión|responder/,
    );
    expect(errors).toEqual([]);
  } finally {
    await a.close();
    await b.close();
  }
});

test('two peers tolerate delayed state packets with bots and return cleanly to the room lobby', async ({
  browser,
}) => {
  test.setTimeout(55000);
  const a = await browser.newContext(),
    b = await browser.newContext();
  for (const context of [a, b])
    await context.addInitScript(() => {
      const send = RTCDataChannel.prototype.send;
      let packets = 0;
      RTCDataChannel.prototype.send = function (
        data: string | Blob | ArrayBuffer | ArrayBufferView,
      ) {
        if (this.label === 'state' && ++packets % 9 === 0) return;
        setTimeout(() => {
          if (this.readyState === 'open')
            (
              send as (
                this: RTCDataChannel,
                value: string | Blob | ArrayBuffer | ArrayBufferView,
              ) => void
            ).call(this, data);
        }, 75);
      };
    });
  const host = await a.newPage(),
    guest = await b.newPage(),
    errors: string[] = [];
  for (const p of [host, guest])
    p.on('pageerror', (e) => errors.push(e.message));
  try {
    await Promise.all([host.goto('/'), guest.goto('/')]);
    await readyPlayers(host);
    await readyPlayers(guest);
    await host.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
    await guest
      .getByLabel('Código de sala', { exact: true })
      .fill(await host.getByTestId('room-code').innerText());
    await guest.getByRole('button', { name: 'UNIRSE', exact: true }).click();
    await expect(host.getByTestId('peer-status')).toContainText('Sala lista', {
      timeout: 25000,
    });
    // The menu polls the roster; choosing bots before it sees the guest changes the capacity.
    await expect(
      host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(2);
    await selectBots(host, 2);
    await startMatch(host);
    await expect(
      guest.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await guest.keyboard.press('KeyH');
    await host.keyboard.press('KeyH');
    await expect(guest.getByTestId('participant')).toHaveCount(4);
    const tick = Number(await guest.getByTestId('tick').innerText());
    await guest.waitForTimeout(1500);
    expect(Number(await guest.getByTestId('tick').innerText())).toBeGreaterThan(
      tick + 40,
    );
    await guest.keyboard.down('KeyA');
    await guest.waitForTimeout(250);
    await guest.keyboard.up('KeyA');
    await guest.keyboard.down('Tab');
    await expect(
      guest.getByRole('dialog', { name: 'Marcador', exact: true }),
    ).toBeVisible();
    await guest.keyboard.up('Tab');
    await host.getByRole('button', { name: 'Menú', exact: true }).click();
    await expect(
      guest.getByRole('dialog', { name: 'Lobby de partida' }),
    ).toBeVisible();
    await readyPlayers(guest);
    await readyPlayers(host);
    await guest.screenshot({ path: 'test-results/p2p-delayed-lobby.png' });
    await guest
      .getByRole('button', { name: 'SALIR DE SALA', exact: true })
      .click();
    await expect(
      host.getByRole('dialog', { name: 'Lobby de partida' }),
    ).toBeVisible();
    await expect(
      host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(1);
    expect(errors).toEqual([]);
  } finally {
    await a.close();
    await b.close();
  }
});

test('a match goes on when the room server disappears', async ({ browser }) => {
  test.setTimeout(90000);
  const contexts = [await browser.newContext(), await browser.newContext()];
  const errors: string[] = [];
  const cut: (() => Promise<void>)[] = [];
  try {
    const pages = [];
    for (const context of contexts) {
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      await page.routeWebSocket('**/signal', (socket) => {
        socket.connectToServer();
        cut.push(() => socket.close({ code: 1001, reason: 'Restart' }));
      });
      await page.goto('/');
      await readyPlayers(page);
      pages.push(page);
    }
    const [host, guest] = pages as [Page, Page];
    await host.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
    await guest
      .getByLabel('Código de sala', { exact: true })
      .fill(await host.getByTestId('room-code').innerText());
    await guest.getByRole('button', { name: 'UNIRSE', exact: true }).click();
    await expect(
      host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(2, { timeout: 25000 });
    await expect(host.getByTestId('peer-status')).toContainText('Sala lista', {
      timeout: 25000,
    });
    await selectBots(host, 0);
    await selectArena(host, 'flat');
    await startMatch(host);
    await guest.getByLabel('Estado de partida', { exact: true }).waitFor();
    await guest.keyboard.press('KeyH');
    for (const close of cut) await close();
    const tick = async () =>
      Number(await guest.getByTestId('tick').innerText());
    const before = await tick();
    await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(before + 60);
    await guest.keyboard.press('Space');
    await expect(guest.getByTestId('jumps')).toHaveText('1');
    // The guest leaving is still noticed, without the server telling.
    await contexts[1]!.close();
    await host.keyboard.press('KeyH');
    await expect(
      host.locator('[data-testid="participant"][data-bot="true"]'),
    ).toHaveCount(1, { timeout: 20000 });
    expect(errors).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});

test('two players without a direct route play through the room server', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const contexts = [
    await browser.newContext(),
    await browser.newContext({
      viewport: { width: 1138, height: 712 },
      hasTouch: true,
      isMobile: true,
    }),
  ];
  const errors: string[] = [];
  try {
    const pages: Page[] = [];
    for (const context of contexts) {
      // Neither side ever learns where the other one is.
      await context.addInitScript(() => {
        RTCPeerConnection.prototype.addIceCandidate = async () => undefined;
      });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/');
      await readyPlayers(page);
      pages.push(page);
    }
    const [host, guest] = pages as [Page, Page];
    await host.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
    await guest
      .getByLabel('Código de sala', { exact: true })
      .fill(await host.getByTestId('room-code').innerText());
    await guest.getByRole('button', { name: 'UNIRSE', exact: true }).tap();
    for (const page of pages)
      await expect(page.getByTestId('peer-status')).toContainText(
        'Sala lista',
        { timeout: 20000 },
      );
    await expect(
      host.locator('[data-testid="lobby-slot"][data-human="true"]'),
    ).toHaveCount(2);
    await selectArena(host, 'loot');
    await selectBots(host, 11);
    await startMatch(host);
    await expect(guest.getByLabel('Controles táctiles')).toBeVisible({
      timeout: 20000,
    });
    const tick = async () =>
      Number(await guest.getByTestId('tick').textContent());
    await expect.poll(tick, { timeout: 20000 }).toBeGreaterThan(60);
    await guest.getByTestId('touch-jump').tap();
    await expect(guest.getByTestId('jumps')).toHaveText('1');
    // The host leaving is told, and the reason is on screen.
    await host.close();
    const reason = guest.getByRole('alert');
    await expect(reason).toBeInViewport({ timeout: 20000 });
    await expect(reason).toContainText('salió');
    await guest.screenshot({ path: 'test-results/p2p-relay-closed.png' });
    expect(errors).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});

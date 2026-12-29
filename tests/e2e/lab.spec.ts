import { captureMouse, freeMouse } from './camera-controls';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function grounded(page: Page) {
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
    { timeout: 12000 },
  );
}
async function reset(page: Page) {
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await grounded(page);
}

test('character moves relative to orbit camera, jumps once per press, pauses and resets', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).not.toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Un poco de peso. Mucho caos.' }),
  ).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await grounded(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');
  await expect
    .poll(async () =>
      Math.abs(Number(await page.getByTestId('position-x').textContent())),
    )
    .toBeLessThan(0.3);
  await expect
    .poll(async () =>
      Number(await page.getByTestId('position-z').textContent()),
    )
    .toBeGreaterThan(0.4);
  await reset(page);
  await page.mouse.move(700, 430);
  await captureMouse(page);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(1000, 430, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');
  await expect
    .poll(async () =>
      Number(await page.getByTestId('position-x').textContent()),
    )
    .toBeLessThan(-0.2);
  await reset(page);
  await page.keyboard.down('Space');
  await expect
    .poll(async () => Number(await page.getByTestId('height').textContent()))
    .toBeGreaterThan(1.4);
  await page.waitForTimeout(1800);
  await expect(page.getByTestId('jumps')).toHaveText('1');
  await grounded(page);
  await page.keyboard.up('Space');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('jumps')).toHaveText('2');
  await grounded(page);
  await freeMouse(page);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible();
  await page.waitForTimeout(150);
  const tick = await page.getByTestId('tick').textContent();
  await page.waitForTimeout(200);
  await expect(page.getByTestId('tick')).toHaveText(tick!);
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reanudar' }).click();
  await reset(page);
  await page.screenshot({ path: 'test-results/h1-lab.png' });
  expect(errors).toEqual([]);
});

test('impact recovers, F2 edits local physics, validates presets and releases held inputs', async ({
  page,
}) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).not.toBeVisible();
  await grounded(page);
  await page.getByRole('button', { name: 'Probar impacto' }).click();
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'downed',
  );
  await grounded(page);
  await page.keyboard.press('F2');
  const panel = page.getByRole('region', { name: 'Panel de física' });
  await expect(panel).toBeVisible();
  await panel.getByRole('checkbox', { name: 'Mostrar colliders' }).check();
  await expect
    .poll(async () => Number(await page.getByTestId('fps').textContent()))
    .toBeGreaterThan(0);
  await panel.getByLabel('Velocidad objetivo', { exact: true }).fill('3');
  await panel.getByLabel('Modo ragdoll').selectOption('passive');
  await panel
    .getByRole('button', { name: 'Aplicar y reiniciar', exact: true })
    .click();
  await expect(panel.getByRole('status')).toContainText(
    'Configuración aplicada',
  );
  await grounded(page);
  await expect(page.locator('.tick')).toContainText('PASSIVE');
  await expect(page.locator('canvas')).toHaveCount(1);
  await panel.getByText('Preset JSON · versión 1', { exact: true }).click();
  await panel.getByRole('button', { name: 'Exportar JSON' }).click();
  const preset = panel.getByRole('textbox', { name: 'Preset JSON' });
  await expect(preset).toHaveValue(/"speed": 3/);
  const beforeTick = Number(await page.getByTestId('tick').textContent());
  await preset.focus();
  await page.keyboard.press('r');
  await page.keyboard.press('i');
  await page.keyboard.press('w');
  await page.waitForTimeout(200);
  expect(Number(await page.getByTestId('tick').textContent())).toBeGreaterThan(
    beforeTick,
  );
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
  );
  await preset.fill('{"version":2}');
  await panel.getByRole('button', { name: 'Importar y reiniciar' }).click();
  await expect(panel.getByRole('status')).toContainText('version 1');
  await panel.getByLabel('Modo ragdoll').selectOption('active');
  await panel
    .getByRole('button', { name: 'Aplicar y reiniciar', exact: true })
    .click();
  await expect(page.locator('.tick')).toContainText('ACTIVE');
  await grounded(page);
  await panel.getByRole('button', { name: 'Restaurar valores' }).click();
  await expect(page.locator('.tick')).toContainText('HYBRID');
  await grounded(page);
  await page.keyboard.press('F2');
  await expect(panel).not.toBeVisible();
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(1200);
  const stopped = Number(await page.getByTestId('position-z').textContent());
  await page.waitForTimeout(400);
  expect(
    Math.abs(
      Number(await page.getByTestId('position-z').textContent()) - stopped,
    ),
  ).toBeLessThan(0.12);
  await page.keyboard.press('F2');
  await expect(panel).toBeVisible();
  console.log(
    'Observed H1 Chromium metrics:',
    await panel.locator('.metrics').innerText(),
  );
  await page.screenshot({ path: 'test-results/h1-debug.png' });
  expect(errors).toEqual([]);
});

test('training menu starts 0–12 bots, defaults to twelve, returns to menu and restarts locally', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  const sockets: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('websocket', (socket) => sockets.push(socket.url()));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  const menu = page.getByRole('dialog', { name: 'Lobby de partida' });
  await expect(menu).toBeVisible();
  await page.screenshot({ path: 'test-results/h2-menu.png' });
  await expect(
    page.getByRole('radio', { name: '12 bots', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  for (const bots of [0, 1, 2, 3, 12]) {
    await menu
      .getByRole('radio', {
        name: `${bots} ${bots === 1 ? 'bot' : 'bots'}`,
        exact: true,
      })
      .click();
    await menu.getByRole('button', { name: 'Empezar partida' }).click();
    await expect(menu).not.toBeVisible();
    await expect(page.getByTestId('bot-count')).toHaveText(String(bots));
    await expect(page.getByTestId('participant')).toHaveCount(bots + 1);
    await expect(
      page.locator('[data-testid="participant"][data-bot="true"]'),
    ).toHaveCount(bots);
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.waitForTimeout(1400);
    if (bots !== 12) {
      await page.keyboard.press('Escape');
      await expect(menu).toBeVisible();
    }
  }
  await page.keyboard.press('KeyH');
  await page.keyboard.press('F2');
  await expect(page.getByTestId('bot-debug-row')).toHaveCount(12);
  await expect
    .poll(
      async () =>
        await page.getByRole('region', { name: 'Estado de bots' }).innerText(),
    )
    .toMatch(/Chase|Orbit|Recover/);
  await page.keyboard.press('F2');
  await page.screenshot({ path: 'test-results/h2-training.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.getByTestId('falls')).toHaveText('0');
  await expect(page.getByTestId('bot-count')).toHaveText('12');
  expect(errors).toEqual([]);
  expect(sockets).toEqual([]);
});

test('falling through the kill plane respawns the human automatically', async ({
  page,
}) => {
  test.setTimeout(30000);
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  await page.keyboard.down('KeyW');
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'respawning',
    { timeout: 12000 },
  );
  await page.keyboard.up('KeyW');
  await expect(page.getByTestId('falls')).toHaveText('1');
  await expect(page.getByTestId('generation')).toHaveText('1', {
    timeout: 12000,
  });
  await grounded(page);
  expect(
    Number(await page.getByTestId('height').textContent()),
  ).toBeGreaterThan(0.6);
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('four abilities have windup, cooldowns, traps and reset correctly', async ({
  page,
}) => {
  test.setTimeout(30000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  await page.mouse.move(780, 380);
  await captureMouse(page);
  await page.mouse.down({ button: 'left' });
  await page.waitForTimeout(200);
  await expect(page.locator('.combat-status')).not.toContainText('Chorro');
  await page.mouse.up({ button: 'left' });
  await page.mouse.move(700, 400);
  await captureMouse(page);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(760, 400, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  for (const ability of ['pee', 'vomit', 'trap', 'dash'])
    await expect(page.getByTestId(`ability-${ability}`)).toHaveAttribute(
      'data-cooldown',
      '0.00',
    );
  await page.keyboard.down('KeyQ');
  await expect(page.getByTestId('ability-pee')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.locator('.combat-status')).not.toContainText('Chorro');
  await captureMouse(page);
  await page.mouse.down({ button: 'left' });
  await expect(
    page
      .getByRole('region', { name: 'Habilidades' })
      .or(page.locator('.combat-hud')),
  ).toBeVisible();
  await expect(page.locator('.combat-status')).toContainText('Chorro');
  await page.screenshot({ path: 'test-results/h3-channel.png' });
  await page.keyboard.up('KeyQ');
  await page.mouse.up({ button: 'left' });
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-pee').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(1);
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await captureMouse(page);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(790, 390, { steps: 3 });
  await page.mouse.up({ button: 'right' });
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await captureMouse(page);
  await page.mouse.click(780, 380);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(3);
  await page.waitForTimeout(450);
  await page.keyboard.press('KeyR');
  await expect(page.getByTestId('ability-trap')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.getByTestId('ability-trap')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await captureMouse(page);
  await page.mouse.click(780, 380);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-trap').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(5);
  await page.waitForTimeout(550);
  await page.keyboard.press('F2');
  const panel = page.getByRole('region', { name: 'Panel de física' });
  await panel
    .getByText('Combate · parámetros y cooldowns', { exact: true })
    .click();
  await expect(page.getByTestId('trap-count')).toHaveText('1');
  await page.keyboard.press('F2');
  await page.keyboard.press('Shift');
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-dash').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(2);
  await page.screenshot({ path: 'test-results/h3-combat.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  for (const ability of ['pee', 'vomit', 'trap', 'dash'])
    await expect(page.getByTestId(`ability-${ability}`)).toHaveAttribute(
      'data-cooldown',
      '0.00',
    );
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('liquid stream renders its curved flow, survives turns and drains after release', async ({
  page,
}) => {
  test.setTimeout(30000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /WebGL|shader|THREE/.test(message.text()))
      errors.push(message.text());
  });
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  await page.mouse.move(700, 420);
  await captureMouse(page);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(1040, 420, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  await page.keyboard.down('KeyQ');
  await captureMouse(page);
  await page.mouse.down({ button: 'left' });
  await expect(page.locator('.combat-status')).toContainText('Chorro');
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/h3-liquid-arc.png' });
  await page.mouse.move(1120, 320);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/h3-liquid-turn.png' });
  await page.keyboard.up('KeyQ');
  await page.mouse.up({ button: 'left' });
  await expect(page.locator('.combat-status')).not.toContainText('Chorro');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/h3-liquid-drained.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('vomit renders a chunky mouth burst, ground splats and clears on reset', async ({
  page,
}) => {
  test.setTimeout(30000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /WebGL|shader|THREE/.test(message.text()))
      errors.push(message.text());
  });
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  await page.mouse.move(700, 420);
  await captureMouse(page);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(1040, 420, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('KeyE');
  await captureMouse(page);
  await page.mouse.click(1040, 420);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(3);
  await page.waitForTimeout(330);
  await page.screenshot({ path: 'test-results/h3-vomit-burst.png' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/h3-vomit-splats.png' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/h3-vomit-food-resting.png' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/h3-vomit-drained.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('selecting R arms aerial head poop without clicking or spending cooldown on an empty landing', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  await page.keyboard.press('KeyR');
  await page.keyboard.press('Space');
  await expect(page.locator('.combat-status')).toContainText('Mojón armado');
  await expect(page.getByTestId('ability-trap')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.getByTestId('ability-trap')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await grounded(page);
  await expect(page.getByTestId('jumps')).toHaveText('1');
  await expect(page.getByTestId('ability-trap')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await page.keyboard.press('F2');
  await page
    .getByText('Combate · parámetros y cooldowns', { exact: true })
    .click();
  await expect(page.getByTestId('trap-count')).toHaveText('0');
  await page.keyboard.press('F2');
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Space');
  await expect(page.locator('.combat-status')).not.toContainText(
    'Mojón armado',
  );
  await grounded(page);
  await page.keyboard.press('KeyR');
  await captureMouse(page);
  await page.mouse.click(780, 380);
  await page.waitForTimeout(550);
  await page.keyboard.press('F2');
  await expect(page.getByTestId('trap-count')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('Shift renders arena fart gas, freezes the cloud while paused and clears it on restart', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  const canvas = page.locator('canvas');
  await page.keyboard.press('Shift');
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-fart-particles')))
    .toBeGreaterThan(10);
  await freeMouse(page);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.getByRole('button', { name: 'Reanudar', exact: true }).waitFor();
  const count = await canvas.getAttribute('data-fart-particles');
  await page.waitForTimeout(250);
  await expect(canvas).toHaveAttribute('data-fart-particles', count!);
  await page.screenshot({ path: 'test-results/h4-arena-fart.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reanudar', exact: true }).click();
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-fart-particles', '0');
  expect(errors).toEqual([]);
});

test('procedural character poses follow walking, airborne motion and attacks and freeze with pause', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  await grounded(page);
  const canvas = page.locator('canvas');
  await page.keyboard.down('KeyW');
  await expect(canvas).toHaveAttribute('data-character-animation', 'walk');
  await page.screenshot({ path: 'test-results/h4-anim-walk.png' });
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(450);
  await freeMouse(page);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  const pausedPose = await canvas.getAttribute('data-character-animation');
  const pausedGesture = await canvas.getAttribute('data-character-gesture');
  await page.waitForTimeout(250);
  await expect(canvas).toHaveAttribute('data-character-animation', pausedPose!);
  await expect(canvas).toHaveAttribute(
    'data-character-gesture',
    pausedGesture!,
  );
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reanudar', exact: true }).click();
  await reset(page);
  await page.keyboard.press('Space');
  await expect(canvas).toHaveAttribute(
    'data-character-animation',
    /takeoff|rise/,
  );
  await expect(canvas).toHaveAttribute('data-character-animation', 'fall');
  await page.screenshot({ path: 'test-results/h4-anim-fall.png' });
  await grounded(page);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyQ');
  await page.mouse.move(780, 380);
  await captureMouse(page);
  await page.mouse.down();
  await expect(canvas).toHaveAttribute('data-character-animation', 'pee');
  await page.screenshot({ path: 'test-results/h4-anim-pee.png' });
  await page.mouse.up();
  await expect(canvas).toHaveAttribute('data-character-gesture', 'relief');
  await page.keyboard.press('KeyE');
  await captureMouse(page);
  await page.mouse.click(780, 380);
  await expect(canvas).toHaveAttribute('data-character-animation', 'vomit');
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/h4-anim-vomit.png' });
  await page.waitForTimeout(700);
  await page.keyboard.press('KeyR');
  await captureMouse(page);
  await page.mouse.click(780, 380);
  await expect(canvas).toHaveAttribute('data-character-animation', 'trap');
  await page.screenshot({ path: 'test-results/h4-anim-trap.png' });
  await reset(page);
  await page.getByRole('button', { name: 'Probar impacto' }).click();
  await expect(canvas).toHaveAttribute('data-character-animation', 'ragdoll');
  await expect(canvas).toHaveAttribute('data-character-animation', 'recover');
  expect(errors).toEqual([]);
});

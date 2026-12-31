import { menuStep, selectArena, selectBots, startMatch } from './menu-controls';
import { captureMouse, freeMouse } from './camera-controls';
import { expect, test } from '@playwright/test';

test('H and the interface button hide all overlays except usable skills and allow restoring or opening the menu', async ({
  page,
}) => {
  await page.goto('/');
  await selectBots(page, 0);
  await startMatch(page);
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
  );
  await page.keyboard.press('F2');
  const debug = page.getByRole('region', { name: 'Panel de física' });
  await expect(debug).toBeVisible();
  await debug.getByRole('spinbutton').first().focus();
  await page.keyboard.press('KeyH');
  await expect(page.locator('header')).toBeVisible();
  await page.getByRole('button', { name: 'H · Ocultar UI' }).click();
  await expect(page.locator('header')).toBeHidden();
  await expect(debug).toBeHidden();
  await expect(page.getByLabel('Estado del personaje')).toBeHidden();
  await expect(page.getByLabel('KOs de la arena')).toBeHidden();
  await expect(page.locator('footer')).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Mear', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Vomitar', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cagar', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Peo', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('KeyE');
  await captureMouse(page);
  await page.mouse.click(800, 400);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(2);
  await page.screenshot({ path: 'test-results/h4-skills-only.png' });
  await freeMouse(page);
  await page
    .getByRole('button', { name: 'Mostrar interfaz', exact: true })
    .click();
  await expect(page.locator('header')).toBeVisible();
  await expect(debug).toBeVisible();
  await page.keyboard.press('KeyH');
  await expect(page.locator('header')).toBeHidden();
  await page.keyboard.press('KeyH');
  await expect(page.locator('header')).toBeVisible();
  await page.keyboard.press('KeyH');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'JUGAR', exact: true }),
  ).toBeVisible();
});

test('an interior hole causes one fall and a safe respawn', async ({
  page,
}) => {
  await page.goto('/');
  await selectBots(page, 0);
  await startMatch(page);
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
  );
  // Pulse movement and let physical turning settle instead of relying on an old coasting distance.
  // The hole is 3 m wide and hands reach 1.2 m, so only its centre line is a real fall.
  for (let attempt = 0; attempt < 24; attempt++) {
    const x = Number(await page.getByTestId('position-x').textContent());
    const off = Math.abs(x + 8.5);
    if (off < 0.25) break;
    const key = x > -8.5 ? 'KeyA' : 'KeyD';
    await page.keyboard.down(key);
    await page.waitForTimeout(Math.min(120, 20 + off * 60));
    await page.keyboard.up(key);
    await page.waitForTimeout(700);
  }
  const alignedX = Number(await page.getByTestId('position-x').textContent());
  expect(alignedX).toBeGreaterThan(-8.8);
  expect(alignedX).toBeLessThan(-8.2);
  await page.keyboard.down('KeyW');
  await expect
    .poll(
      async () => Number(await page.getByTestId('position-z').textContent()),
      { intervals: [50] },
    )
    .toBeLessThan(1.2);
  await page.keyboard.up('KeyW');
  // Check entry while inside the opening, not after horizontal momentum has carried the falling body beyond it.
  const entryZ = Number(await page.getByTestId('position-z').textContent());
  expect(entryZ).toBeLessThan(3);
  expect(entryZ).toBeGreaterThan(-3);
  await expect
    .poll(async () => Number(await page.getByTestId('height').textContent()), {
      intervals: [50],
    })
    .toBeLessThan(0);
  // Away from the middle the character catches the lip; an impact breaks that grip.
  await expect
    .poll(
      async () => {
        const state = await page
          .getByTestId('state')
          .getAttribute('data-state');
        if (state === 'hanging') await page.keyboard.press('KeyI');
        return state;
      },
      { timeout: 12000 },
    )
    .toBe('respawning');
  await expect(page.getByTestId('falls')).toHaveText('1');
  await expect(page.locator('canvas')).toHaveAttribute(
    'data-respawn-overview',
    'true',
  );
  await page.screenshot({
    path: 'test-results/local-match-respawn-overview.png',
  });
  await expect(page.getByTestId('kos-player-0')).toHaveText('0');
  await expect(page.getByTestId('generation')).toHaveText('1', {
    timeout: 10000,
  });
  await expect(page.locator('canvas')).toHaveAttribute(
    'data-respawn-overview',
    'false',
  );
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
  );
  const x = Number(await page.getByTestId('position-x').textContent()),
    z = Number(await page.getByTestId('position-z').textContent());
  expect(x).toBeLessThan(-6);
  expect(z).toBeGreaterThan(7);
  await expect(page.getByTestId('falls')).toHaveText('1');
});

test('larger arena without ramps starts with holes, hides tuning and supports camera, abilities, pause and reset', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /THREE|WebGL|shader/.test(m.text()))
      errors.push(m.text());
  });
  await page.goto('/');
  await menuStep(page, 'Modo');
  await expect(
    page.getByRole('radio', { name: 'Combate libre', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await selectBots(page, 0);
  await startMatch(page);
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
    { timeout: 12000 },
  );
  await expect(
    page.getByRole('region', { name: 'Configuración del peo' }),
  ).toHaveCount(0);
  await expect(page.getByLabel('KOs de la arena')).toBeVisible();
  await page.screenshot({ path: 'test-results/h4-arena-start.png' });
  await page.mouse.move(800, 400);
  await page.mouse.wheel(0, 1200);
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/h4-larger-holes.png' });
  await page.mouse.move(700, 420);
  await captureMouse(page);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(850, 400, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await captureMouse(page);
  await page.mouse.click(850, 400);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(2);
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'test-results/h4-arena-vomit.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.waitForTimeout(150);
  const tick = await page.getByTestId('tick').textContent();
  await page.waitForTimeout(200);
  expect(await page.getByTestId('tick').textContent()).toBe(tick);
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reanudar', exact: true }).click();
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.getByTestId('falls')).toHaveText('0');
  await expect(page.getByTestId('kos-player-0')).toHaveText('0');
  expect(errors).toEqual([]);
});
test('manual camera keeps reversals and strafing straight and supports recenter', async ({
  page,
}) => {
  await page.goto('/');
  await selectArena(page, 'flat');
  await selectBots(page, 0);
  await startMatch(page);
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
  );
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyD');
  expect(
    Number(await page.getByTestId('position-x').textContent()),
  ).toBeLessThan(-1.5);
  expect(
    Math.abs(Number(await page.getByTestId('position-z').textContent())),
  ).toBeLessThan(0.3);
  await freeMouse(page);
  await page.getByRole('button', { name: 'C · Centrar cámara' }).click();
  await page.keyboard.press('KeyC');
  await page.screenshot({ path: 'test-results/h4-chase-strafe.png' });
  await freeMouse(page);
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await expect(page.getByTestId('state')).toHaveAttribute(
    'data-state',
    'grounded',
  );
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyW');
  expect(
    Number(await page.getByTestId('position-z').textContent()),
  ).toBeGreaterThan(0.6);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyS');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');
  expect(
    Math.abs(Number(await page.getByTestId('position-x').textContent())),
  ).toBeLessThan(0.3);
});

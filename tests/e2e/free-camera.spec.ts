import { selectArena, selectBots, startMatch } from './menu-controls';
import { expect, test } from '@playwright/test';
import { captureMouse, freeMouse } from './camera-controls';

test('ranged selection keeps movement facing until firing aligns to the reticle', async ({
  page,
}) => {
  await page.goto('/');
  await selectBots(page, 0);
  await selectArena(page, 'flat');
  await startMatch(page);
  await captureMouse(page);
  const canvas = page.locator('#scene canvas');
  await page.keyboard.down('KeyS');
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-aim-alignment')))
    .toBeLessThan(-0.9);
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(250);
  expect(Number(await canvas.getAttribute('data-aim-alignment'))).toBeLessThan(
    -0.9,
  );
  await page.mouse.down();
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-aim-alignment')), {
      timeout: 2000,
      intervals: [50],
    })
    .toBeGreaterThan(0.98);
  await expect(page.getByTestId('ability-pee')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await page.waitForTimeout(250);
  expect(
    Number(await canvas.getAttribute('data-aim-alignment')),
  ).toBeGreaterThan(0.98);
  await page.keyboard.up('KeyS');
  await page.mouse.up();
});

test('free mouse orbit, bounded smooth zoom, camera-relative movement and safe cursor recovery', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await selectBots(page, 0);
  await selectArena(page, 'flat');
  await startMatch(page);
  const canvas = page.locator('#scene canvas');
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true);
  await expect(canvas).toHaveAttribute('data-camera-distance', '6.5');
  await page.keyboard.press('KeyE');
  await captureMouse(page);
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  const yaw = Number(await canvas.getAttribute('data-camera-yaw'));
  await page.mouse.move(900, 450, { steps: 5 });
  await expect
    .poll(async () =>
      Math.abs(Number(await canvas.getAttribute('data-camera-yaw')) - yaw),
    )
    .toBeGreaterThan(0.2);
  const rotated = Number(await canvas.getAttribute('data-camera-yaw'));
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyW');
  expect(Number(await canvas.getAttribute('data-camera-yaw'))).toBeCloseTo(
    rotated,
    3,
  );
  await page.mouse.wheel(0, 100000);
  await page.waitForTimeout(50);
  expect(
    Number(await canvas.getAttribute('data-camera-distance')),
  ).toBeLessThan(Number(await canvas.getAttribute('data-camera-zoom-target')));
  for (let i = 0; i < 14; i++) await page.mouse.wheel(0, 1000);
  await expect(canvas).toHaveAttribute('data-camera-zoom-target', '11');
  await page.waitForTimeout(650);
  expect(Number(await canvas.getAttribute('data-camera-distance'))).toBeCloseTo(
    11,
    1,
  );
  for (let i = 0; i < 14; i++) await page.mouse.wheel(0, -1000);
  await expect(canvas).toHaveAttribute('data-camera-zoom-target', '3.5');
  await page.waitForTimeout(650);
  expect(Number(await canvas.getAttribute('data-camera-distance'))).toBeCloseTo(
    3.5,
    1,
  );
  expect(Number(await canvas.getAttribute('data-camera-yaw'))).toBeCloseTo(
    rotated,
    3,
  );
  await freeMouse(page);
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).not.toBeVisible();
  await page.keyboard.press('KeyE');
  await captureMouse(page);
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await page.mouse.down();
  await page.mouse.up();
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(2);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(false);
  expect(errors).toEqual([]);
});

test('camera and shooting remain usable when the browser denies pointer lock', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () =>
      Promise.reject(
        new DOMException('Pointer Lock denied', 'NotAllowedError'),
      );
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await selectBots(page, 0);
  await startMatch(page);
  const canvas = page.locator('#scene canvas');
  await expect(canvas).toHaveAttribute('data-camera-fallback', 'true');
  const before = Number(await canvas.getAttribute('data-camera-yaw'));
  await canvas.dispatchEvent('mousemove', { movementX: 50, bubbles: true });
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-camera-yaw')))
    .toBeCloseTo(before - 0.4, 3);
  const yaw = Number(await canvas.getAttribute('data-camera-yaw'));
  await page.mouse.move(700, 450);
  await page.mouse.move(850, 450, { steps: 5 });
  await expect
    .poll(async () =>
      Math.abs(Number(await canvas.getAttribute('data-camera-yaw')) - yaw),
    )
    .toBeGreaterThan(0.2);
  await page.keyboard.press('KeyQ');
  await page.mouse.down();
  await expect(page.locator('.combat-status')).toContainText('Chorro');
  await page.mouse.up();
  await page.keyboard.press('KeyE');
  await page.mouse.click(850, 450);
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(2);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('losing window focus releases confinement and returning requires one safe recapture click', async ({
  page,
}) => {
  await page.goto('/');
  await selectBots(page, 0);
  await startMatch(page);
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true);
  await page.keyboard.press('KeyE');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(false);
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).not.toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await captureMouse(page);
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await page.mouse.down();
  await page.mouse.up();
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(2);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
});

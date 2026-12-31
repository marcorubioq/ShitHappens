import { test, expect, devices } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { selectArena, selectBots, menuStep } from './menu-controls';

const phone = devices['Pixel 7 landscape'];
test.use({
  viewport: phone.viewport,
  userAgent: phone.userAgent,
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: process.env.CI ? 0.5 : 1,
});

type Finger = { x: number; y: number; id: number };
/** Real multi-touch: every call lists the fingers that are on the screen. */
async function fingers(cdp: CDPSession, type: string, points: Finger[]) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: type as 'touchStart',
    touchPoints: points,
  });
}
async function centre(page: Page, id: string) {
  const box = (await page.getByTestId(id).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function startByTouch(page: Page) {
  await menuStep(page, 'Revisión');
  await page.getByRole('button', { name: '¡A JUGAR!', exact: true }).tap();
  await expect(page.getByLabel('Controles táctiles')).toBeVisible();
}
const yaw = async (page: Page) =>
  Number(await page.locator('#scene canvas').getAttribute('data-camera-yaw'));
const state = (page: Page, id: string) => page.getByTestId(`touch-${id}`);

test('two thumbs move, turn and attack at the same time', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await selectArena(page, 'flat');
  await selectBots(page, 0);
  await startByTouch(page);
  await expect(page.getByTestId('ability-pee')).toBeHidden();
  const cdp = await page.context().newCDPSession(page);
  const position = () =>
    page
      .getByTestId('position-x')
      .or(page.getByTestId('position-z'))
      .evaluateAll((nodes) => nodes.map((n) => Number(n.textContent)));
  const [x0, z0] = await position();
  const yaw0 = await yaw(page);

  const left = { x: 120, y: 250, id: 1 };
  const pee = { ...(await centre(page, 'touch-pee')), id: 2 };
  await fingers(cdp, 'touchStart', [left]);
  await fingers(cdp, 'touchMove', [{ ...left, y: 190 }]);
  await fingers(cdp, 'touchStart', [{ ...left, y: 190 }, pee]);
  await expect(state(page, 'pee')).toHaveAttribute('data-state', 'using');
  // The attacking thumb turns the camera while the other one keeps walking.
  await fingers(cdp, 'touchMove', [
    { ...left, y: 190 },
    { ...pee, x: pee.x - 60 },
  ]);
  await expect.poll(() => yaw(page)).toBeGreaterThan(yaw0 + 0.3);
  await expect
    .poll(async () => {
      const [x, z] = await position();
      return Math.hypot(x! - x0!, z! - z0!);
    })
    .toBeGreaterThan(0.5);
  // Lifting only the right thumb stops the stream and starts its cooldown.
  await fingers(cdp, 'touchEnd', [{ ...left, y: 190 }]);
  await expect(state(page, 'pee')).toHaveAttribute('data-state', 'cooling');
  await fingers(cdp, 'touchEnd', []);
  await expect(state(page, 'pee')).toHaveAttribute('data-state', 'ready');

  // Dragging the free side turns without attacking.
  const before = await yaw(page);
  const free = { x: 480, y: 220, id: 3 };
  await fingers(cdp, 'touchStart', [free]);
  await fingers(cdp, 'touchMove', [{ ...free, x: 560 }]);
  await fingers(cdp, 'touchEnd', []);
  await expect.poll(() => yaw(page)).toBeLessThan(before - 0.3);

  await page.touchscreen.tap(...xy(await centre(page, 'touch-jump')));
  await expect(page.getByTestId('jumps')).toHaveText('1');
  await page.touchscreen.tap(...xy(await centre(page, 'touch-dash')));
  await expect(state(page, 'dash')).toHaveAttribute('data-state', 'cooling');

  // Vomit charges while held and leaves on release.
  const vomit = { ...(await centre(page, 'touch-vomit')), id: 4 };
  await page.waitForTimeout(800);
  await fingers(cdp, 'touchStart', [vomit]);
  await expect(state(page, 'vomit')).toHaveAttribute('data-state', 'using');
  await fingers(cdp, 'touchEnd', []);
  await expect(state(page, 'vomit')).toHaveAttribute('data-state', 'cooling');

  // A physical keyboard brings the desktop HUD back.
  await page.keyboard.press('KeyQ');
  await expect(page.getByLabel('Controles táctiles')).toBeHidden();
  await expect(page.getByTestId('ability-pee')).toBeVisible();
  expect(errors).toEqual([]);
});
const xy = (p: { x: number; y: number }): [number, number] => [p.x, p.y];

test('the camera turns with the player without spinning', async ({ page }) => {
  await page.goto('/');
  await selectArena(page, 'flat');
  await selectBots(page, 0);
  await startByTouch(page);
  const cdp = await page.context().newCDPSession(page);
  const thumb = { x: 120, y: 250, id: 1 };
  const start = await yaw(page);
  // Pulling back turns the player round once, with the camera behind.
  await fingers(cdp, 'touchStart', [thumb]);
  await fingers(cdp, 'touchMove', [{ ...thumb, y: 310 }]);
  await expect
    .poll(async () => Math.abs((await yaw(page)) - start))
    .toBeGreaterThan(2.9);
  await page.waitForTimeout(700);
  expect(Math.abs((await yaw(page)) - start)).toBeLessThan(3.4);
  await fingers(cdp, 'touchEnd', []);
  // Steering to the right turns the view with the player.
  const settled = await yaw(page);
  await fingers(cdp, 'touchStart', [thumb]);
  // A thumb trembling on a button must not hold the camera back.
  const right = { x: thumb.x + 60, y: thumb.y, id: 1 };
  const dash = { ...(await centre(page, 'touch-dash')), id: 2 };
  await fingers(cdp, 'touchMove', [right]);
  await fingers(cdp, 'touchStart', [right, dash]);
  for (let i = 0; i < 12; i++) {
    await fingers(cdp, 'touchMove', [right, { ...dash, x: dash.x + (i % 2) }]);
    await page.waitForTimeout(50);
  }
  await expect.poll(() => yaw(page)).toBeLessThan(settled - 0.8);
  await fingers(cdp, 'touchEnd', []);
});

test('walking over the loot picks it up without a button', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await selectArena(page, 'loot');
  await selectBots(page, 0);
  await startByTouch(page);
  const hud = page.getByRole('status', { name: 'Mercancia' });
  await expect(hud).toHaveAttribute('data-state', 'available');
  const cdp = await page.context().newCDPSession(page);
  const thumb = { x: 130, y: 220, id: 1 };
  await fingers(cdp, 'touchStart', [thumb]);
  const points = [
    { x: -15.4, z: -14 },
    { x: 0, z: -14 },
    { x: 0, z: -2 },
  ];
  await expect(async () => {
    const now = await page.evaluate(() => {
      const read = (id: string) =>
        Number(document.querySelector(`[data-testid="${id}"]`)?.textContent);
      const loot = document.querySelector<HTMLElement>('.loot-hud')!.dataset;
      return {
        x: read('position-x'),
        z: read('position-z'),
        loot: { x: Number(loot.x), z: Number(loot.z) },
        carrier: loot.carrier,
        yaw: Number(
          document.querySelector<HTMLElement>('#scene canvas')!.dataset
            .cameraYaw,
        ),
      };
    });
    if (now.carrier) return;
    const goal = points[0] ?? now.loot;
    const dx = goal.x - now.x,
      dz = goal.z - now.z;
    if (points.length && Math.hypot(dx, dz) < 1.2) points.shift();
    // Same turn as the game, from the world to the stick.
    const right = dx * Math.cos(now.yaw) - dz * Math.sin(now.yaw);
    const ahead = -dx * Math.sin(now.yaw) - dz * Math.cos(now.yaw);
    const angle = Math.max(-1.9, Math.min(1.9, Math.atan2(right, ahead)));
    await fingers(cdp, 'touchMove', [
      {
        ...thumb,
        x: thumb.x + 40 * Math.sin(angle),
        y: thumb.y - 40 * Math.cos(angle),
      },
    ]);
    expect(now.carrier).toBeTruthy();
  }).toPass({ intervals: [80], timeout: 70000 });
  await fingers(cdp, 'touchEnd', []);
});

test('the grab button holds a nearby enemy and then recharges', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  await selectArena(page, 'flat');
  await selectBots(page, 2);
  await startByTouch(page);
  const grab = state(page, 'grab');
  // The bots walk up to the player; the button lights up when one is in reach.
  await expect(async () => {
    if ((await grab.getAttribute('data-dimmed')) === 'false') await grab.tap();
    // A bot may break the grab at once; only a real grab starts the recharge.
    await expect(grab).toHaveAttribute('data-state', /using|cooling/, {
      timeout: 200,
    });
  }).toPass({ intervals: [50], timeout: 60000 });
  await expect(grab).toHaveAttribute('data-state', 'cooling');
});

test('the landscape controls fit the screen without covering each other', async ({
  page,
}) => {
  await page.goto('/');
  await selectArena(page, 'loot');
  await startByTouch(page);
  const ids = ['pee', 'vomit', 'trap', 'grab', 'dash', 'jump'];
  const circles: { x: number; y: number; r: number }[] = [];
  for (const id of ids) {
    const box = (await state(page, id).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(phone.viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(phone.viewport.height);
    expect(box.width).toBeGreaterThanOrEqual(44);
    circles.push({
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      r: box.width / 2,
    });
  }
  circles.forEach((a, i) =>
    circles.slice(i + 1).forEach((b) => {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(
        a.r + b.r,
      );
    }),
  );
  await page.getByRole('button', { name: 'Menú', exact: true }).tap();
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
});

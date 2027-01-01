import { selectArena, selectBots, startMatch } from './menu-controls';
import { expect, test } from '@playwright/test';

test('F collects a normal, shows overhead carry, preserves jump/attack and releases on knockdown', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await selectArena(page, 'loot');
  await selectBots(page, 0);
  await startMatch(page);
  await page.keyboard.press('KeyH');
  const hud = page.getByRole('status', { name: 'Mercancia' });
  await expect(hud).toHaveAttribute('data-state', 'available');
  const points = [
    { x: -15.4, z: -14 },
    { x: 0, z: -14 },
    { x: 0, z: -2 },
    { x: 0, z: 0 },
  ];
  let held = '';
  const release = async () => {
    if (held) await page.keyboard.up(held);
    held = '';
  };
  for (const point of points) {
    await release();
    // Each step waits on the page, so a slow runner needs more of them to
    // chase a ball that rolls away when bumped; the test timeout still caps it.
    for (let i = 0; i < 400; i++) {
      // One read, so a slow machine cannot mix an old position with a newer ball.
      const p = await page.evaluate(() => ({
        x: Number(
          document.querySelector('[data-testid="position-x"]')?.textContent,
        ),
        z: Number(
          document.querySelector('[data-testid="position-z"]')?.textContent,
        ),
        yaw: Number(
          document.querySelector<HTMLCanvasElement>('#scene canvas')?.dataset
            .cameraYaw,
        ),
        loot: {
          ...document.querySelector<HTMLElement>(
            '[role="status"][aria-label="Mercancia"]',
          )!.dataset,
        },
      }));
      // The loot is a loose ball: bumping it on arrival sends it rolling, so the
      // last leg follows it instead of walking to where it first was.
      const goal =
        point === points.at(-1)
          ? {
              x: Number(p.loot.x),
              z: Number(p.loot.z),
            }
          : point;
      const dx = goal.x - p.x,
        dz = goal.z - p.z,
        distance = Math.hypot(dx, dz);
      if (point === points.at(-1)) {
        // The character coasts, so keep correcting until it is really in reach.
        if (p.loot.target) {
          // A key still held here would run the carrier into the far station.
          await release();
          await page.keyboard.press('KeyF');
          await page.waitForTimeout(230);
        }
        if ((await hud.getAttribute('data-carrier')) === 'player-0') break;
      } else if (distance < 0.65) break;
      const choices = [
        { key: 'KeyW', x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) },
        { key: 'KeyS', x: Math.sin(p.yaw), z: Math.cos(p.yaw) },
        { key: 'KeyD', x: Math.cos(p.yaw), z: -Math.sin(p.yaw) },
        { key: 'KeyA', x: -Math.cos(p.yaw), z: Math.sin(p.yaw) },
      ];
      choices.sort((a, b) => b.x * dx + b.z * dz - (a.x * dx + a.z * dz));
      const key = choices[0]!.key;
      if (distance > 3) {
        // Keep running: short taps slide back down the station ramp, and on a
        // slow machine that climb alone can use up the whole test.
        if (held !== key) {
          await release();
          await page.keyboard.down(key);
          held = key;
        }
        await page.waitForTimeout(60);
        continue;
      }
      await release();
      await page.keyboard.down(key);
      await page.waitForTimeout(distance > 1.2 ? 110 : 50);
      await page.keyboard.up(key);
      await page.waitForTimeout(230);
    }
  }
  await release();
  await expect(hud).toHaveAttribute('data-carrier', 'player-0');
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('normal-overhead-carry.png') });
  await page.keyboard.press('Space');
  await expect
    .poll(async () => Number(await page.getByTestId('jumps').textContent()))
    .toBeGreaterThan(0);
  await page.waitForTimeout(700);
  await expect(hud).toHaveAttribute('data-state', 'carried');
  await page.keyboard.press('KeyI');
  await expect(hud).not.toHaveAttribute('data-state', 'carried');
  await expect(hud).toHaveAttribute('data-carrier', '');
  expect(errors).toEqual([]);
});

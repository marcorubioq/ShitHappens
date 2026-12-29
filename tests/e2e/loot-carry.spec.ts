import { expect, test } from '@playwright/test';

test('F collects a normal, shows overhead carry, preserves jump/attack and releases on knockdown', async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page
    .getByRole('radio', { name: 'El Botin - greybox', exact: true })
    .click();
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyH');
  const hud = page.getByRole('status', { name: 'Mercancia' });
  await expect(hud).toHaveAttribute('data-state', 'available');
  const points = [
    { x: -15.4, z: -14 },
    { x: 0, z: -14 },
    { x: 0, z: -2 },
    { x: 0, z: 0 },
  ];
  for (const point of points) {
    for (let i = 0; i < 70; i++) {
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
      }));
      const dx = point.x - p.x,
        dz = point.z - p.z,
        distance = Math.hypot(dx, dz);
      if (distance < 0.65) break;
      const choices = [
        { key: 'KeyW', x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) },
        { key: 'KeyS', x: Math.sin(p.yaw), z: Math.cos(p.yaw) },
        { key: 'KeyD', x: Math.cos(p.yaw), z: -Math.sin(p.yaw) },
        { key: 'KeyA', x: -Math.cos(p.yaw), z: Math.sin(p.yaw) },
      ];
      choices.sort((a, b) => b.x * dx + b.z * dz - (a.x * dx + a.z * dz));
      const key = choices[0]!.key;
      await page.keyboard.down(key);
      await page.waitForTimeout(distance > 3 ? 180 : 50);
      await page.keyboard.up(key);
      await page.waitForTimeout(230);
    }
  }
  await expect(hud).not.toHaveAttribute('data-target', '');
  await page.keyboard.press('KeyF');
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

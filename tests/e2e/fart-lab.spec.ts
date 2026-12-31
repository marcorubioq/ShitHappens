import { test, expect } from '@playwright/test';

test('independent fart lab renders four pooled jets, shockwaves, persistent trails and optional air distortion', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /THREE|shader|WebGL/.test(m.text()))
      errors.push(m.text());
  });
  await page.goto('/?lab=fart');
  await expect(
    page.getByRole('heading', { name: 'Fart VFX Lab.' }),
  ).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.waitForTimeout(1300);
  await page.getByRole('button', { name: 'Los cuatro', exact: true }).click();
  await expect
    .poll(async () =>
      Number(await page.getByTestId('fart-particles').textContent()),
    )
    .toBeGreaterThan(100);
  await page.screenshot({ path: 'test-results/fart-four-burst.png' });
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'test-results/fart-trails.png' });
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect(page.getByTestId('fart-status')).toContainText('En pausa');
  const count = await page.getByTestId('fart-particles').textContent();
  const position = await page.getByTestId('fart-position').textContent();
  await page.waitForTimeout(300);
  expect(await page.getByTestId('fart-particles').textContent()).toBe(count);
  expect(await page.getByTestId('fart-position').textContent()).toBe(position);
  await page.getByRole('button', { name: 'Reanudar', exact: true }).click();
  await page.waitForTimeout(3400);
  await expect(page.getByTestId('fart-particles')).toHaveText('0');
  await page
    .getByRole('checkbox', { name: 'Distorsión del aire', exact: false })
    .check();
  await page.getByRole('button', { name: 'Reiniciar escenario' }).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Reproducir · Shift' }).click();
  await expect
    .poll(async () =>
      Number(await page.getByTestId('fart-particles').textContent()),
    )
    .toBeGreaterThan(5);
  await page.screenshot({ path: 'test-results/fart-distortion.png' });
  await page
    .getByRole('combobox', { name: 'Cámara', exact: true })
    .selectOption('gameplay');
  await page.mouse.move(500, 400);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(600, 410);
  await page.mouse.up({ button: 'right' });
  await page.getByRole('button', { name: 'Reiniciar escenario' }).click();
  await expect(page.getByTestId('fart-particles')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('lab validates and round trips JSON presets, restores values and repeats automatically', async ({
  page,
}) => {
  await page.goto('/?lab=fart');
  await page.getByText('04 / PRESETS JSON', { exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Preset JSON' })
    .fill('{"version":1,"config":{"propulsion":1e99}}');
  await page.getByRole('button', { name: 'Aplicar JSON' }).click();
  await expect(
    page.getByRole('status', { name: 'Estado del preset' }),
  ).toContainText('inválido');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar JSON' }).click();
  expect((await download).suggestedFilename()).toBe(
    'shit-happens-fart-preset.json',
  );
  const preset = JSON.parse(
    await page.getByRole('textbox', { name: 'Preset JSON' }).inputValue(),
  );
  preset.config.propulsion = 450;
  preset.config.density = 70;
  await page
    .getByRole('textbox', { name: 'Preset JSON' })
    .fill(JSON.stringify(preset));
  await page.getByRole('button', { name: 'Aplicar JSON' }).click();
  await expect(
    page.getByRole('slider', {
      name: 'Impulso de propulsión · N·s',
      exact: true,
    }),
  ).toHaveValue('450');
  await page.getByRole('button', { name: 'Restaurar valores' }).click();
  await expect(
    page.getByRole('slider', {
      name: 'Impulso de propulsión · N·s',
      exact: true,
    }),
  ).toHaveValue('460');
  await page
    .getByRole('checkbox', { name: 'Repetir automáticamente', exact: false })
    .check();
  await expect
    .poll(
      async () =>
        Number(await page.getByTestId('fart-particles').textContent()),
      { timeout: 6000 },
    )
    .toBeGreaterThan(50);
  await page
    .getByRole('checkbox', { name: 'Repetir automáticamente', exact: false })
    .uncheck();
  await page.getByRole('button', { name: 'Reiniciar escenario' }).click();
  await expect(page.getByTestId('fart-particles')).toHaveText('0');
  await page.getByRole('link', { name: '← Entrenamiento' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
});

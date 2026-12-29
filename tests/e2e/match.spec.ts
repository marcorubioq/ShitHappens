import { expect, test } from '@playwright/test';

test('lobby validates rounds, clean HUD supports H and Tab, rounds stop and finish with animated podium and rematch', async ({
  page,
}) => {
  test.setTimeout(145000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  const lobby = page.getByRole('dialog', { name: 'Lobby de partida' });
  await expect(lobby).toBeVisible();
  await expect(
    page.getByRole('radio', { name: '12 bots', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Cantidad de rondas')).toHaveValue('3');
  await expect(
    page.getByLabel('Tiempo por ronda', { exact: true }),
  ).toHaveValue('120');
  await page.getByLabel('Cantidad de rondas').fill('0');
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(page.getByRole('alert')).toContainText('1 a 9');
  await page.getByLabel('Cantidad de rondas').fill('2');
  await page.getByLabel('Tiempo por ronda', { exact: true }).fill('30');
  await page.getByRole('radio', { name: '2 bots', exact: true }).click();
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.screenshot({ path: 'test-results/local-match-lobby.png' });
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(lobby).not.toBeVisible();
  await expect(page.locator('header')).toBeHidden();
  await expect(page.getByLabel('Estado del personaje')).toBeHidden();
  await expect(page.getByLabel('Estado de partida')).toBeVisible();
  await expect(page.getByLabel('Habilidades', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/local-match-clean-hud.png' });
  await page.keyboard.down('Tab');
  const scoreboard = page.getByRole('dialog', {
    name: 'Marcador',
    exact: true,
  });
  await expect(scoreboard).toBeVisible();
  await expect(scoreboard.locator('tbody tr')).toHaveCount(3);
  await page.screenshot({ path: 'test-results/local-match-scoreboard.png' });
  await page.keyboard.up('Tab');
  await expect(scoreboard).not.toBeVisible();
  await page.keyboard.press('KeyH');
  await expect(page.getByLabel('Estado del personaje')).toBeVisible();
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.waitForTimeout(150);
  const timer = await page.getByTestId('round-timer').textContent();
  await page.waitForTimeout(350);
  await expect(page.getByTestId('round-timer')).toHaveText(timer!);
  await page.getByRole('button', { name: 'Reanudar', exact: true }).click();
  await page.keyboard.press('KeyH');
  const roundEnd = page.getByRole('dialog', { name: 'Resultado de ronda' });
  await expect(roundEnd).toBeVisible({ timeout: 45000 });
  const rows = await roundEnd.locator('tbody').textContent();
  await page.waitForTimeout(400);
  await expect(roundEnd.locator('tbody')).toHaveText(rows!);
  await page.screenshot({ path: 'test-results/local-match-round-results.png' });
  await page.getByRole('button', { name: 'Siguiente ronda' }).click();
  await expect(page.getByLabel('Estado de partida')).toContainText(
    'RONDA 2 / 2',
  );
  const final = page.getByRole('dialog', { name: 'Resultado de partida' });
  await expect(final).toBeVisible({ timeout: 45000 });
  const podium = final.locator('canvas');
  await expect(podium).toHaveAttribute('data-celebrations', 'dance,jump,idle');
  const frame = await podium.getAttribute('data-podium-time');
  await page.waitForTimeout(200);
  expect(await podium.getAttribute('data-podium-time')).not.toBe(frame);
  await page.screenshot({ path: 'test-results/local-match-podium.png' });
  await page.getByRole('button', { name: 'Revancha' }).click();
  await expect(final).not.toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByLabel('Estado de partida')).toContainText(
    'RONDA 1 / 2',
  );
  await expect(page.getByTestId('round-timer')).toHaveText('0:30');
  await page.keyboard.down('Tab');
  for (const cell of await page
    .getByRole('dialog', { name: 'Marcador', exact: true })
    .locator('tbody td:nth-child(3)')
    .all())
    await expect(cell).toHaveText('0');
  await page.keyboard.up('Tab');
  await page.keyboard.press('Escape');
  await expect(lobby).toBeVisible();
  await expect(page.getByLabel('Cantidad de rondas')).toHaveValue('2');
  await expect(
    page.getByLabel('Tiempo por ronda', { exact: true }),
  ).toHaveValue('30');
  expect(errors).toEqual([]);
});

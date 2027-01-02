import { test, expect } from '@playwright/test';
import { menuStep, selectArena, selectBots, startMatch } from './menu-controls';
test('V3 wizard launches real settings, edits the review and preserves essential HUD', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'SHIT HAPPENS.' }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('home.png') });
  await menuStep(page, 'Modo');
  await expect(
    page.getByRole('radio', { name: 'Combate libre', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await selectArena(page, 'loot');
  await menuStep(page, 'Jugadores');
  await expect(page.getByTestId('lobby-slot')).toHaveCount(4);
  await expect(page.getByTestId('participant-summary')).toContainText(
    '1 humano(s) + 3 bots',
  );
  await expect(
    page.getByText('se entrega automáticamente por 5 puntos.', {
      exact: false,
    }),
  ).toBeVisible();
  await selectBots(page, 2);
  await menuStep(page, 'Mapa');
  await expect(
    page.getByRole('img', { name: 'Vista real de La Fábrica' }),
  ).toBeVisible();
  // El Botín offers its two maps; the chosen one is previewed.
  await page.getByRole('button', { name: 'La torre central Elegir' }).click();
  await expect(
    page.getByRole('img', { name: 'Vista real de La torre central' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'La Fábrica Elegir' }).click();
  await expect(
    page.getByRole('button', { name: 'La Fábrica ✓' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await menuStep(page, 'Rondas');
  await page.getByLabel('Cantidad de rondas', { exact: true }).fill('2');
  await page.getByLabel('Tiempo por ronda', { exact: true }).fill('45');
  await menuStep(page, 'Revisión');
  await page
    .getByRole('button', { name: 'Editar Jugadores', exact: true })
    .click();
  await page.getByLabel('Bots disponibles', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'GUARDAR ›', exact: true }).click();
  await expect(page.locator('.summary')).toContainText('1 humano(s) + 0 bots');
  await expect(page.locator('.summary')).toContainText('2 × 45 s');
  await page.screenshot({ path: info.outputPath('review.png') });
  await page.getByRole('button', { name: '¡A JUGAR!', exact: true }).click();
  await expect(page.locator('#scene canvas')).toHaveAttribute(
    'data-map',
    'loot',
  );
  await expect(page.getByTestId('round-timer')).toHaveText('0:45');
  await expect(page.getByLabel('Estado del personaje')).toBeHidden();
  await expect(page.getByLabel('Habilidades', { exact: true })).toBeVisible();
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('bot-count')).toHaveText('0');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'JUGAR', exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test('V3 options persist reduced motion and expose audio controls', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'OPCIONES', exact: true }).click();
  await expect(
    page.getByLabel('Volumen general', { exact: true }),
  ).toBeEnabled();
  await expect(page.getByLabel('Música', { exact: true })).toBeEnabled();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByLabel('Reducir animaciones').check();
  await expect(page.locator('.v3-menu')).toHaveClass(/reduced/);
  await expect(page.locator('.v3-menu .screen')).toHaveCSS(
    'animation-name',
    'none',
  );
  await page.reload();
  await page.getByRole('button', { name: 'OPCIONES', exact: true }).click();
  await expect(page.getByLabel('Reducir animaciones')).toBeChecked();
  await expect(
    page.getByRole('link', { name: 'Abrir Fart VFX Lab ↗' }),
  ).toHaveAttribute('href', '/?lab=fart');
  await page.screenshot({ path: info.outputPath('settings.png') });
});
test('V3 lets the player choose a character and remembers it', async ({
  page,
}, info) => {
  await page.goto('/');
  await menuStep(page, 'Jugadores');
  const cat = page.getByRole('button', { name: 'Gato', exact: true });
  const snowman = page.getByRole('button', {
    name: 'Muñeco de nieve',
    exact: true,
  });
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  await snowman.click();
  await expect(snowman).toHaveAttribute('aria-pressed', 'true');
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
  await page.screenshot({ path: info.outputPath('characters.png') });
  await page.reload();
  await menuStep(page, 'Jugadores');
  await expect(snowman).toHaveAttribute('aria-pressed', 'true');
  await startMatch(page);
  await expect(page.getByLabel('Habilidades', { exact: true })).toBeVisible();
});
test('V3 stays usable at a narrow desktop window without horizontal overflow', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 680, height: 820 });
  await page.goto('/');
  await selectArena(page, 'loot');
  await menuStep(page, 'Jugadores');
  await expect(
    page.getByRole('button', { name: 'CONTINUAR ›', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'CONTINUAR ›', exact: true })
    .scrollIntoViewIfNeeded();
  expect(
    await page
      .locator('.v3-menu')
      .evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({
    path: info.outputPath('narrow-players.png'),
    fullPage: true,
  });
  await selectBots(page, 0);
  await startMatch(page);
  await expect(page.getByLabel('Habilidades', { exact: true })).toBeVisible();
});

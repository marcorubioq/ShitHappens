import { test, expect } from '@playwright/test';
import { menuStep, selectArena, selectBots, startMatch } from './menu-controls';
test('V3 wizard launches real settings in two steps and preserves essential HUD', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'SHIT HAPPENS.' }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('home.png') });
  await menuStep(page, 'Partida');
  await expect(
    page.getByRole('radio', { name: 'Combate libre', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await selectArena(page, 'loot');
  await expect(
    page.getByText('a cualquiera de los dos baños: 5 puntos.', {
      exact: false,
    }),
  ).toBeVisible();
  // El Botín offers its three maps next to the mode.
  const factory = page.getByRole('button', { name: 'La Fábrica', exact: true });
  const tower = page.getByRole('button', {
    name: 'La torre central',
    exact: true,
  });
  await expect(factory).toHaveAttribute('aria-pressed', 'true');
  await tower.click();
  await expect(tower).toHaveAttribute('aria-pressed', 'true');
  await expect(factory).toHaveAttribute('aria-pressed', 'false');
  await factory.click();
  await page.getByLabel('Cantidad de rondas', { exact: true }).fill('2');
  await page.getByLabel('Tiempo por ronda', { exact: true }).fill('45');
  await menuStep(page, 'Jugadores');
  await expect(page.locator('.match-line')).toHaveText(
    'El Botín · La Fábrica · 2 × 45 s',
  );
  await expect(page.getByTestId('lobby-slot')).toHaveCount(4);
  await expect(page.getByTestId('participant-summary')).toContainText(
    '1 humano(s) + 3 bots',
  );
  await selectBots(page, 0);
  await expect(page.getByTestId('participant-summary')).toContainText(
    '1 humano(s) + 0 bots',
  );
  await page.screenshot({ path: info.outputPath('players.png') });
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
    page.getByRole('button', { name: '¡A JUGAR!', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: '¡A JUGAR!', exact: true })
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

for (const [name, width, height] of [
  ['PC', 1366, 768],
  ['tablet', 1280, 800],
  ['phone sideways', 863, 360],
  ['phone upright', 390, 780],
] as const)
  test(`V3 keeps its buttons in place on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await selectArena(page, 'loot');
    const scroll = page.locator('.v3-menu .screen');
    await expect(
      page.getByRole('button', { name: 'CONTINUAR ›', exact: true }),
    ).toBeInViewport({ ratio: 1 });
    // A double click moves one screen on, without starting the match.
    await page
      .getByRole('button', { name: 'CONTINUAR ›', exact: true })
      .dblclick();
    await expect(page.getByTestId('participant-summary')).toBeVisible();
    await selectBots(page, 0);
    // Away from the buttons, which rise a little under the mouse.
    await page.mouse.move(0, 0);
    const play = page.getByRole('button', { name: '¡A JUGAR!', exact: true });
    const more = page.getByRole('button', {
      name: 'Aumentar Bots disponibles',
      exact: true,
    });
    await expect(more).toBeInViewport({ ratio: 1 });
    const before = await more.boundingBox();
    const end = await play.boundingBox();
    for (let bots = 1; bots <= 12; bots++) await more.click();
    await expect(page.getByTestId('lobby-slot')).toHaveCount(13);
    expect(await more.boundingBox()).toEqual(before);
    await page.mouse.move(0, 0);
    await scroll.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await expect(play).toBeInViewport({ ratio: 1 });
    expect(await play.boundingBox()).toEqual(end);
  });

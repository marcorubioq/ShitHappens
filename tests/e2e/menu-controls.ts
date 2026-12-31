import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
const steps = ['Modo', 'Jugadores', 'Mapa', 'Rondas', 'Revisión'] as const;
export async function menuStep(page: Page, step: (typeof steps)[number]) {
  await expect(
    page.getByRole('dialog', { name: 'Lobby de partida' }),
  ).toBeVisible();
  const play = page.getByRole('button', { name: 'JUGAR', exact: true });
  if (await play.isVisible()) await play.click();
  const target = steps.indexOf(step);
  for (let i = 0; i < 6; i++) {
    const current = await page
      .locator('.v3-menu .steps button')
      .evaluateAll((nodes) =>
        nodes.findIndex((node) => node.getAttribute('aria-current') === 'step'),
      );
    if (current === target) return;
    if (current > target) {
      await page
        .getByRole('button', {
          name: `Paso ${target + 1}: ${step}`,
          exact: true,
        })
        .click();
      return;
    }
    await page
      .getByRole('button', { name: 'CONTINUAR ›', exact: true })
      .click();
  }
  throw new Error(`Could not reach ${step}`);
}
export async function selectArena(
  page: Page,
  arena: 'flat' | 'vertical' | 'loot',
) {
  await menuStep(page, 'Modo');
  await page
    .getByRole('radio', {
      name:
        arena === 'flat'
          ? 'Entrenamiento'
          : arena === 'loot'
            ? 'El Botín'
            : 'Combate libre',
      exact: true,
    })
    .click();
}
export async function selectBots(page: Page, bots: number) {
  await menuStep(page, 'Jugadores');
  await page.getByLabel('Bots disponibles', { exact: true }).fill(String(bots));
}
export async function startMatch(page: Page, expectStarted = true) {
  await menuStep(page, 'Revisión');
  await page.getByRole('button', { name: '¡A JUGAR!', exact: true }).click();
  if (expectStarted) {
    await expect(
      page.getByRole('dialog', { name: 'Lobby de partida' }),
    ).toBeHidden();
    await expect(
      page.getByLabel('Estado de partida', { exact: true }),
    ).toBeVisible();
  }
}
export async function readyPlayers(page: Page) {
  await menuStep(page, 'Jugadores');
  await expect(page.getByLabel('Sala P2P')).toBeVisible();
}

import { expect, test } from '@playwright/test';
import { captureMouse } from './camera-controls';

test('holding charges vomit and releasing starts its cooldown', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('radio', { name: '0 bots', exact: true }).click();
  await page
    .getByRole('radio', { name: 'Plataforma de entrenamiento', exact: true })
    .click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await page.keyboard.press('KeyE');
  await captureMouse(page);
  const bar = page.getByRole('progressbar', { name: 'Carga de v\u00f3mito' });
  await page.mouse.down();
  await expect
    .poll(async () => Number(await bar.getAttribute('aria-valuenow')))
    .toBeGreaterThan(90);
  await expect(page.getByTestId('ability-vomit')).toHaveAttribute(
    'data-cooldown',
    '0.00',
  );
  await page.mouse.up();
  await expect
    .poll(async () =>
      Number(
        await page.getByTestId('ability-vomit').getAttribute('data-cooldown'),
      ),
    )
    .toBeGreaterThan(3);
});

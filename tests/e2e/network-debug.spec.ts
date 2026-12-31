import { expect, test } from '@playwright/test';
import { readyPlayers } from './menu-controls';

test('F2 shows signaling and default ICE in the lobby and retains a failed invite', async ({
  page,
}) => {
  await page.goto('/');
  await readyPlayers(page);
  await page.getByLabel('Código de sala', { exact: true }).fill('ZZZZZZ');
  await page.getByRole('button', { name: 'UNIRSE', exact: true }).click();
  await page.keyboard.press('F2');
  const diagnostics = page.getByRole('region', { name: 'Diagnóstico P2P' });
  await expect(diagnostics).toBeVisible();
  await expect(diagnostics).toContainText('Error de señalización:');
  await page.getByRole('button', { name: 'Cerrar diagnóstico P2P' }).click();
  await page.getByRole('button', { name: 'CREAR SALA', exact: true }).click();
  await expect(page.getByTestId('room-code')).toHaveText(/^[A-F0-9]{6}$/);
  await page.keyboard.press('F2');
  await expect(diagnostics).toContainText(
    'Señalización: open · ICE: Google STUN',
  );
  await expect(diagnostics).not.toContainText('Error de señalización:');
});

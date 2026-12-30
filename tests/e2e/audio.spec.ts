import { test, expect } from '@playwright/test';
import { startMatch } from './menu-controls';
test('audio de menú, preferencias y salida de partida', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = AudioBufferSourceNode.prototype,
      start = proto.start,
      stop = proto.stop;
    proto.start = function (...args) {
      document.documentElement.dataset[this.loop ? 'ambient' : 'cue'] = 'yes';
      start.apply(this, args);
    };
    proto.stop = function (...args) {
      if (this.loop) document.documentElement.dataset.stopped = 'yes';
      stop.apply(this, args);
    };
  });
  await page.goto('/');
  const options = page.getByRole('button', { name: 'OPCIONES' });
  await options.click();
  const master = page.getByLabel('Volumen general');
  await master.fill('40');
  await master.press('ArrowRight');
  await expect(page.locator('html')).toHaveAttribute('data-cue', 'yes');
  await page.reload();
  await options.click();
  await expect(master).toHaveValue('41');
  await page.reload();
  await startMatch(page);
  await expect(page.locator('html')).toHaveAttribute('data-ambient', 'yes');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-stopped', 'yes');
});

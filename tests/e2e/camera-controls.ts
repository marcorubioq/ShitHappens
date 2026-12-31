import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export async function captureMouse(page: Page) {
  if (!(await page.evaluate(() => !!document.pointerLockElement))) {
    await page.mouse.click(720, 450);
    await expect
      .poll(() => page.evaluate(() => !!document.pointerLockElement))
      .toBe(true);
  }
  // The game clears pending input on pointerlockchange, which fires with the
  // next frame. A click before that would be lost.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
}
export async function freeMouse(page: Page) {
  if (!(await page.evaluate(() => !!document.pointerLockElement))) return;
  // H releases the pointer for auxiliary UI without leaving the running match.
  await page.keyboard.press('KeyH');
  await page.keyboard.press('KeyH');
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(false);
}

import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { files } from './mixer';
it('cada sonido declarado tiene su archivo', () => {
  expect(files.length).toBeGreaterThan(100);
  expect(
    files.filter(
      ([, file]) =>
        !existsSync(
          new URL(`../public/sound/${file}.wav`, import.meta.url).pathname,
        ),
    ),
  ).toEqual([]);
});

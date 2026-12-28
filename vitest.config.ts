import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'packages/**/*.test.ts',
      'apps/client/src/rendering/**/*.test.ts',
      'apps/client/src/camera/**/*.test.ts',
    ],
  },
});

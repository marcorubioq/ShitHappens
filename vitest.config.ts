import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'packages/**/*.test.ts',
      'apps/client/src/game-sound.test.ts',
      'apps/client/src/mixer.test.ts',
      'apps/client/src/rendering/**/*.test.ts',
      'apps/client/src/camera/**/*.test.ts',
      'apps/client/src/input/**/*.test.ts',
      'apps/client/src/networking/**/*.test.ts',
      'apps/client/src/ui/**/*.test.ts',
      'apps/server/src/**/*.test.ts',
    ],
  },
});

import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'test-results/**',
      'playwright-report/**',
      'shit-happens-plan/**',
      'UI_References/**',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['packages/{shared,simulation}/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'three',
            'three/*',
            'react',
            'react/*',
            'react-dom/*',
            '@sh/client',
            '@sh/server',
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'requestAnimationFrame',
      ],
    },
  },
);

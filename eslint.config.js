// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

/**
 * Package boundaries (see docs/architecture.md):
 * core imports nothing; midi and audio import only core; only apps/web wires packages together.
 */
const restrict = (/** @type {string[]} */ banned, /** @type {string} */ message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: banned, message }] }],
});

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-types/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['packages/core/**/*.ts'],
    rules: restrict(['@mc-dj/*'], 'core must not depend on any other package.'),
  },
  {
    files: ['packages/midi/**/*.ts'],
    rules: restrict(['@mc-dj/audio', '@mc-dj/web'], 'midi may import only @mc-dj/core.'),
  },
  {
    files: ['packages/audio/**/*.ts'],
    rules: restrict(['@mc-dj/midi', '@mc-dj/web'], 'audio may import only @mc-dj/core.'),
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ['**/*.js', '**/*.config.ts', 'e2e/**/*.ts'],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);

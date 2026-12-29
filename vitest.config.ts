import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * One test run for the whole workspace.
 * Tests default to the node environment; UI tests opt in with a
 * `// @vitest-environment jsdom` comment at the top of the file.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/web/src/**/*.test.{ts,tsx}'],
    setupFiles: ['./apps/web/src/testSetup.ts'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'apps/web/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/index.ts',
        '**/*.d.ts',
        // Composition root and browser adapters: thin shells over tested logic, covered by e2e.
        'apps/web/src/main.tsx',
        'apps/web/src/testSetup.ts',
        'apps/web/src/compositionRoot.ts',
        '**/*.browser.ts',
      ],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 85 },
      reporter: ['text-summary', 'html', 'lcov'],
    },
  },
});

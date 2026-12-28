import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      {
        // Test against the sources, so a stale or missing build does not matter
        find: /^promptype$/,
        replacement: fileURLToPath(new URL('../core/src/index.ts', import.meta.url)),
      },
      {
        find: /^(\.{1,2}\/.*)\.js$/,
        replacement: '$1',
      },
    ],
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
    setupFiles: ['./test-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Barrels and types have no logic; src/index.ts is the entry point of the CLI
      exclude: ['src/utils/*/index.ts', 'src/**/*.types.ts', 'src/types.ts', 'src/**/*.test.ts'],
      thresholds: { 100: true },
    },
  },
});

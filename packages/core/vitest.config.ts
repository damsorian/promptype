import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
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
    // Type-level tests: checked by tsc, so they fail on type errors
    typecheck: {
      enabled: true,
      include: ['src/**/*.types.test.ts'],
      tsconfig: './tsconfig.typecheck.json',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.types.ts', 'src/**/types.ts', 'src/**/index.ts', 'src/**/*.d.ts'],
      thresholds: { 100: true },
    },
  },
});

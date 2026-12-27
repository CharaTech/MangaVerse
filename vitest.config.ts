import { defineConfig } from 'vitest/config';

// Configure the Vitest unit-test runner across all workspace packages.
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['apps/**/src/**/*.test.{ts,tsx}', 'packages/**/src/**/*.test.{ts,tsx}'],
  },
});

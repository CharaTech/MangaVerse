#!/usr/bin/env node
/**
 * check-single-letter-vars.mjs
 *
 * Enforces the "no single-letter variable names" standard via ESLint's
 * `id-length` and `no-restricted-syntax` rules as configured in
 * eslint.config.js. CLI `--rule` overrides would replace the configured
 * banned-name selectors with ESLint defaults, so the configured rules are
 * used directly.
 *
 * Cross-platform.
 */

import { spawnSync } from 'child_process';

console.log('\n🔤 Checking for single-letter / meaningless variable names...\n');

const result = spawnSync('pnpm', ['exec', 'eslint', '.', '--max-warnings', '0'], {
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error(
    '\n❌ Single-letter / meaningless variable names detected. Use descriptive names.\n'
  );
  process.exit(result.status ?? 1);
}

console.log('✅ No single-letter / meaningless variable names found.\n');

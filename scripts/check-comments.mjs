#!/usr/bin/env node
/**
 * check-comments.mjs
 *
 * Enforces documentation standards: exported symbols must have JSDoc and
 * non-trivial calls must have an inline comment. Runs ESLint so the JSDoc
 * rules (`jsdoc/*`) and the custom `require-call-comment` rule configured
 * in eslint.config.js are applied. CLI `--rule` overrides cannot resolve
 * plugin rules under flat config, so the configured rules are used
 * directly.
 *
 * Cross-platform.
 */

import { spawnSync } from 'child_process';

console.log('\n💬 Checking documentation / comment requirements...\n');

const result = spawnSync('pnpm', ['exec', 'eslint', '.', '--max-warnings', '0'], {
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error(
    '\n❌ Documentation / comment requirements not met. Add JSDoc to exported symbols and inline comments to non-trivial calls.\n'
  );
  process.exit(result.status ?? 1);
}

console.log('✅ Documentation / comment requirements satisfied.\n');

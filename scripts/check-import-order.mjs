#!/usr/bin/env node
/**
 * check-import-order.mjs
 *
 * Enforces consistent import ordering by running ESLint with the
 * `import/order` and `import/no-duplicates` rules configured in
 * eslint.config.js. CLI `--rule` overrides cannot resolve plugin rules
 * under flat config, so the configured rules are used directly.
 *
 * Cross-platform.
 */

import { spawnSync } from 'child_process';

console.log('\n📚 Checking import sort order...\n');

const result = spawnSync('pnpm', ['exec', 'eslint', '.', '--max-warnings', '0'], {
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error('\n❌ Import ordering issues detected. Run `pnpm lint:fix` to sort imports.\n');
  process.exit(result.status ?? 1);
}

console.log('✅ Import ordering is correct.\n');

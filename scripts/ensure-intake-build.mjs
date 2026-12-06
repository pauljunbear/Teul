#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.env.TEUL_SKIP_INTAKE_BUILD === '1') {
  process.exit(0);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const result = spawnSync('npm', ['--prefix', 'services/guideline-intake', 'run', 'build'], {
  cwd: root,
  stdio: 'inherit',
});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);

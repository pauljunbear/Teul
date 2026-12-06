// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import type { Configuration, Stats } from 'webpack';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const require = createRequire(import.meta.url);
const webpack = require('webpack') as typeof import('webpack');
const createConfig = require(path.join(ROOT, 'webpack.config.js')) as (
  env: Record<string, unknown>,
  argv: { mode: string }
) => Configuration;

const workDir = mkdtempSync(path.join(os.tmpdir(), 'teul-single-bundle-'));
afterAll(() => rmSync(workDir, { recursive: true, force: true }));

// The January 2026 lazy-loading change (fa30dc3, reverted in 27a3d0b) split
// the color data into a chunk that Figma's sandbox could not fetch.
function buildLazyProbe(): Promise<string[]> {
  writeFileSync(path.join(workDir, 'data.json'), '{"value":"lazy"}');
  writeFileSync(
    path.join(workDir, 'entry.js'),
    "export const load = () => import('./data.json').then(m => m.value);\n"
  );
  const real = createConfig({}, { mode: 'production' });
  const outDir = path.join(workDir, 'out');
  const config: Configuration = {
    mode: 'production',
    context: workDir,
    entry: { code: './entry.js' },
    output: { ...real.output, path: outDir },
    optimization: { minimize: false },
  };
  return new Promise((resolve, reject) => {
    webpack(config, (error: Error | null | undefined, stats: Stats | undefined) => {
      if (error) return reject(error);
      if (stats?.hasErrors()) return reject(new Error(stats.toString('errors-only')));
      resolve(readdirSync(outDir).sort());
    });
  });
}

describe('plugin bundle shape', () => {
  it('folds a dynamic import into the entry instead of emitting a chunk Figma cannot load', async () => {
    expect(await buildLazyProbe()).toEqual(['code.js']);
  }, 60_000);
});

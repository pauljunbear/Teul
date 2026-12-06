import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STUDIO_SCRIPTS = path.join(ROOT, 'web/scripts');
const HELPER = 'playwrightLaunch.mjs';
const DIRECT_LAUNCH = /\b(?:chromium|browserType)\s*\.\s*launch(?:Server|PersistentContext)?\s*\(/;

export function findDirectStudioLaunches(directory = STUDIO_SCRIPTS) {
  const offenders = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      offenders.push(...findDirectStudioLaunches(fullPath));
      continue;
    }
    if (!/\.(?:mjs|js|ts)$/.test(entry.name) || entry.name === HELPER) continue;
    fs.readFileSync(fullPath, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        if (DIRECT_LAUNCH.test(line)) {
          offenders.push(`${path.relative(ROOT, fullPath)}:${index + 1}`);
        }
      });
  }
  return offenders;
}

test('Studio scripts launch Chromium only through web/scripts/playwrightLaunch.mjs', () => {
  const offenders = findDirectStudioLaunches();
  assert.deepEqual(
    offenders,
    [],
    `These Studio scripts start Chromium directly, so they ignore STUDIO_CHROME:\n  ${offenders.join(
      '\n  '
    )}\nFix: import { launchStudioChromium, launchStudioChromiumServer } from './playwrightLaunch.mjs' and call that instead of chromium.launch(...) / chromium.launchServer(...).`
  );
});

test('the direct-launch pattern catches the forms Studio scripts used before the helper', () => {
  for (const line of [
    'const browser = await chromium.launch({ headless: true });',
    'const server = await chromium.launchServer({ headless: true });',
    'const context = await chromium.launchPersistentContext(dir, {});',
  ]) {
    assert.match(line, DIRECT_LAUNCH);
  }
  assert.doesNotMatch('const browser = await launchStudioChromium();', DIRECT_LAUNCH);
});

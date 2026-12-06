import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { waitForStartupReady } = require('./smoke-production-ui-ready.js');

function createVirtualClock() {
  let elapsed = 0;
  const pending = [];
  return {
    now: () => elapsed,
    schedule: (fn, delay) => {
      pending.push({ fn, at: elapsed + delay });
    },
    advance: ms => {
      const target = elapsed + ms;
      while (true) {
        pending.sort((a, b) => a.at - b.at);
        if (!pending.length || pending[0].at > target) break;
        const next = pending.shift();
        elapsed = next.at;
        next.fn();
      }
      elapsed = target;
    },
  };
}

test('waitForStartupReady fires immediately when already ready', () => {
  let readyCalls = 0;
  let timeoutCalls = 0;
  waitForStartupReady({
    isReady: () => true,
    timeoutMs: 100,
    intervalMs: 10,
    onReady: () => {
      readyCalls += 1;
    },
    onTimeout: () => {
      timeoutCalls += 1;
    },
  });
  assert.equal(readyCalls, 1);
  assert.equal(timeoutCalls, 0);
});

test('waitForStartupReady waits past 50ms without racing when startup settles within budget', () => {
  const clock = createVirtualClock();
  let readyCalls = 0;
  let timeoutCalls = 0;

  waitForStartupReady({
    isReady: () => clock.now() >= 85,
    timeoutMs: 500,
    intervalMs: 10,
    now: clock.now,
    schedule: clock.schedule,
    onReady: () => {
      readyCalls += 1;
    },
    onTimeout: () => {
      timeoutCalls += 1;
    },
  });

  clock.advance(50);
  assert.equal(readyCalls, 0);
  assert.equal(timeoutCalls, 0);

  clock.advance(50);
  assert.equal(readyCalls, 1);
  assert.equal(timeoutCalls, 0);
});

test('waitForStartupReady calls onTimeout once when startup never signals readiness', () => {
  const clock = createVirtualClock();
  let readyCalls = 0;
  let timeoutCalls = 0;

  waitForStartupReady({
    isReady: () => false,
    timeoutMs: 60,
    intervalMs: 10,
    now: clock.now,
    schedule: clock.schedule,
    onReady: () => {
      readyCalls += 1;
    },
    onTimeout: () => {
      timeoutCalls += 1;
    },
  });

  clock.advance(100);
  assert.equal(readyCalls, 0);
  assert.equal(timeoutCalls, 1);
});

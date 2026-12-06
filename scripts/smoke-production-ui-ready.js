'use strict';

function waitForStartupReady({
  isReady,
  timeoutMs = 2000,
  intervalMs = 10,
  onReady,
  onTimeout,
  now = () => performance.now(),
  schedule = setTimeout,
}) {
  const startedAt = now();
  const poll = () => {
    if (isReady()) {
      onReady();
      return;
    }
    if (now() - startedAt >= timeoutMs) {
      onTimeout();
      return;
    }
    schedule(poll, intervalMs);
  };
  poll();
}

module.exports = { waitForStartupReady };

import { describe, expect, it } from 'vitest';
import config from '../../vite.config';

describe('Studio Vitest runtime bounds', () => {
  it('configures bounded workers and a non-default timeout so heavy solver suites do not thrash', () => {
    expect(typeof config).toBe('object');
    if (typeof config !== 'object' || config === null) return;
    const { maxWorkers, testTimeout } = config.test ?? {};
    expect(typeof maxWorkers).toBe('number');
    expect(maxWorkers).toBeGreaterThanOrEqual(1);
    expect(maxWorkers).toBeLessThanOrEqual(4);
    expect(typeof testTimeout).toBe('number');
    expect(testTimeout).toBeGreaterThanOrEqual(20_000);
  });
});

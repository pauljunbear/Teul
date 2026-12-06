import { describe, expect, it } from 'vitest';
import {
  validateColorSystemBuilderV2PluginMessage,
  validateColorSystemBuilderV2UIMessage,
} from '../colorSystemBuilderV2MessageValidationDisabled';

describe('colorSystemBuilderV2MessageValidationDisabled', () => {
  it('accepts minimal disabled-channel envelopes so code.ts emits not-qualified responses', () => {
    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'analyze-generic-color-system-v2',
        requestId: 'req-1',
      }).valid
    ).toBe(true);
    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'cancel-generic-color-system-v2',
        requestId: 'req-2',
      }).valid
    ).toBe(true);
    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'create-intelligent-color-system-v2',
        requestId: 'req-3',
      }).valid
    ).toBe(true);
    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'confirm-generic-color-system-plan-v2',
        requestId: 'req-4',
        analysisId: 'analysis-1',
        snapshotHash: `sha256:${'a'.repeat(64)}`,
      }).valid
    ).toBe(true);
  });

  it('rejects malformed envelopes, getter traps, and unknown message types', () => {
    let getterInvoked = false;
    const trapped = { type: 'analyze-generic-color-system-v2' };
    Object.defineProperty(trapped, 'requestId', {
      enumerable: true,
      get() {
        getterInvoked = true;
        return 'req-trap';
      },
    });
    expect(validateColorSystemBuilderV2UIMessage(trapped).valid).toBe(false);
    expect(getterInvoked).toBe(false);

    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'confirm-generic-color-system-plan-v2',
        requestId: 'req-5',
        analysisId: 'analysis-1',
        snapshotHash: 'not-a-hash',
      }).valid
    ).toBe(false);

    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'confirm-generic-color-system-plan-v2',
        requestId: 'req-5b',
        analysisId: 'bad analysis id with spaces',
        snapshotHash: `sha256:${'a'.repeat(64)}`,
      }).valid
    ).toBe(false);

    expect(
      validateColorSystemBuilderV2UIMessage({
        type: 'unknown-v2-message',
        requestId: 'req-6',
      }).valid
    ).toBe(false);

    const extra = {
      type: 'analyze-generic-color-system-v2',
      requestId: 'req-7',
      sneaky: 'unvalidated',
    };
    const validated = validateColorSystemBuilderV2UIMessage(extra);
    expect(validated.valid).toBe(true);
    if (validated.valid) {
      expect(validated.message).toEqual({
        type: 'analyze-generic-color-system-v2',
        requestId: 'req-7',
      });
      expect('sneaky' in validated.message).toBe(false);
    }
  });

  it('always rejects V2 plugin-to-UI messages on the disabled channel', () => {
    expect(
      validateColorSystemBuilderV2PluginMessage({
        type: 'intelligent-color-system-v2-progress',
        requestId: 'req-1',
      }).valid
    ).toBe(false);
  });
});

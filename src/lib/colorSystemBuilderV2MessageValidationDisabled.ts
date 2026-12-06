import type {
  ColorSystemBuilderV2PluginMessage,
  ColorSystemBuilderV2UIMessage,
} from '../types/colorSystemBuilderV2Messages';

export type ColorSystemBuilderV2UIValidationResult =
  { valid: true; message: ColorSystemBuilderV2UIMessage } | { valid: false; error: string };

export type ColorSystemBuilderV2PluginValidationResult =
  { valid: true; message: ColorSystemBuilderV2PluginMessage } | { valid: false; error: string };

const REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const HASH = /^sha256:[0-9a-f]{64}$/;
const DISABLED_ERROR = 'The intelligent color builder is not enabled in this release bundle.';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  try {
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  } catch {
    return false;
  }
}

function ownString(record: Record<string, unknown>, key: string): string | null {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) return null;
    return typeof descriptor.value === 'string' ? descriptor.value : null;
  } catch {
    return null;
  }
}

/**
 * Disabled-channel V2 validator. Keeps candidate integrity, surface-advisory,
 * and brand-constraint modules out of production builds while still allowing
 * src/code.ts to emit structured not-qualified responses for valid envelopes.
 */
export function validateColorSystemBuilderV2UIMessage(
  value: unknown
): ColorSystemBuilderV2UIValidationResult {
  if (!isPlainRecord(value)) {
    return { valid: false, error: 'Invalid v2 color builder request.' };
  }
  const type = ownString(value, 'type');
  const requestId = ownString(value, 'requestId');
  if (!type || !requestId || !REQUEST_ID.test(requestId)) {
    return { valid: false, error: 'Invalid v2 color builder request.' };
  }
  if (
    type === 'analyze-generic-color-system-v2' ||
    type === 'cancel-generic-color-system-v2' ||
    type === 'create-intelligent-color-system-v2'
  ) {
    return {
      valid: true,
      message: { type, requestId } as unknown as ColorSystemBuilderV2UIMessage,
    };
  }
  if (type === 'confirm-generic-color-system-plan-v2') {
    const analysisId = ownString(value, 'analysisId');
    const snapshotHash = ownString(value, 'snapshotHash');
    if (analysisId && REQUEST_ID.test(analysisId) && snapshotHash && HASH.test(snapshotHash)) {
      return {
        valid: true,
        message: {
          type,
          requestId,
          analysisId,
          snapshotHash,
        } as unknown as ColorSystemBuilderV2UIMessage,
      };
    }
    return { valid: false, error: 'Invalid generic color-system confirmation request.' };
  }
  return { valid: false, error: DISABLED_ERROR };
}

export function validateColorSystemBuilderV2PluginMessage(
  _value: unknown
): ColorSystemBuilderV2PluginValidationResult {
  return { valid: false, error: DISABLED_ERROR };
}

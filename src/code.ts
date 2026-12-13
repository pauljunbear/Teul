// Teul Figma Plugin Backend
// Main entry point - routes messages to backend modules

import {
  sendSelectionInfo,
  sendAccessibilitySelection,
  sendDocumentColorProfile,
  getHistoricalColorData,
  getGridPresetCatalog,
  handleApplyFill,
  handleApplyStroke,
  handleCreateStyle,
  handleApplyGradient,
  handleCreateGridFrame,
  handleApplyGrid,
  handleClearGrid,
  handleCaptureSelectedGrid,
  handleGenerateColorSystem,
} from './backend';
import { readPluginMessageType, validateUIToPluginMessage } from './lib/messageValidation';
import { COLOR_SYSTEM_GENERIC_BUILDER_V2_ENABLED } from './lib/colorSystemGenericReleaseChannelV2';
import {
  ensureColorSystemBuilderV2Initialized,
  handleAnalyzeGenericColorSystemV2,
  handleCancelGenericColorSystemV2,
  handleConfirmGenericColorSystemPlanV2,
  handleCreateIntelligentColorSystemV2,
  handleColorSystemModelV1,
  handleColorSystemAuthoringV1,
} from './backend/colorSystemBuilderReleaseRuntime';
import type {
  ColorSystemOperationResultMessage,
  GridAppliedMessage,
  GridStorageResultMessage,
  GridCaptureResultMessage,
  MutationOperation,
  MutationOperationResultMessage,
  UIToPluginMessage,
  WorkspaceStorageResultMessage,
} from './types/messages';
import type { ColorSystemAuthoringResultV1 } from './types/colorSystemAuthoringMessagesV1';
import type { ColorSystemModelResultV1 } from './types/colorSystemModelMessagesV1';
import type {
  ColorSystemBuilderV2CreateResultMessage,
  ColorSystemGenericV2ConfirmationResultMessage,
} from './types/colorSystemBuilderV2Messages';

const GRID_STORAGE_KEY = 'teul-saved-grids';
const WORKSPACE_STORAGE_KEY = 'teul-workspace-v1';
const STRICT_BRIDGE_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

type V1BridgeFailureResult = Extract<
  ColorSystemAuthoringResultV1 | ColorSystemModelResultV1,
  { success: false }
>;

const INVALID_V1_BRIDGE_REPLIES: Partial<
  Record<UIToPluginMessage['type'], { type: V1BridgeFailureResult['type']; error: string }>
> = {
  'color-system-authoring-v1': {
    type: 'color-system-authoring-result-v1',
    error: 'Invalid color-system authoring request.',
  },
  'cancel-color-system-authoring-v1': {
    type: 'color-system-authoring-result-v1',
    error: 'Invalid color-system authoring request.',
  },
  'read-color-system-model-v1': {
    type: 'color-system-model-result-v1',
    error: 'Invalid color-system model request.',
  },
  'cancel-color-system-model-v1': {
    type: 'color-system-model-result-v1',
    error: 'Invalid color-system model request.',
  },
};

function readOwnDataString(message: unknown, key: string): string | null {
  try {
    if (typeof message !== 'object' || message === null || Array.isArray(message)) return null;
    const field = Object.getOwnPropertyDescriptor(message, key);
    return field?.enumerable && 'value' in field && typeof field.value === 'string'
      ? field.value
      : null;
  } catch {
    return null;
  }
}

function readStrictOwnRequestId(message: unknown): string | null {
  const value = readOwnDataString(message, 'requestId');
  return value && STRICT_BRIDGE_REQUEST_ID.test(value) ? value : null;
}

function postV1BridgeError(
  type: V1BridgeFailureResult['type'],
  requestId: string,
  code: string,
  error: string
): void {
  const response: V1BridgeFailureResult = { type, requestId, success: false, code, error };
  figma.ui.postMessage(response);
}

const GENERIC_BUILDER_QUALIFICATION_MESSAGE =
  'The intelligent color builder is not enabled in this release bundle. Use an explicit candidate build for controlled qualification.';

function postDisabledBuilderConfirmation(
  message: Extract<UIToPluginMessage, { type: 'confirm-generic-color-system-plan-v2' }>
): void {
  const gap = {
    id: 'generic-confirmation:not-qualified',
    kind: 'host-error' as const,
    title: 'This builder is not enabled in the release bundle',
    message: GENERIC_BUILDER_QUALIFICATION_MESSAGE,
    remediation: 'Load the explicit candidate bundle and analyze again.',
    blocking: true,
  };
  const response: ColorSystemGenericV2ConfirmationResultMessage = {
    type: 'generic-color-system-v2-confirmation-result',
    requestId: message.requestId,
    success: false,
    analysisId: message.analysisId,
    snapshotHash: message.snapshotHash,
    state: {
      kind: 'host-error',
      firstBlockerId: gap.id,
      message: GENERIC_BUILDER_QUALIFICATION_MESSAGE,
    },
    gaps: [gap],
    error: GENERIC_BUILDER_QUALIFICATION_MESSAGE,
  };
  figma.ui.postMessage(response);
}

function postDisabledBuilderCreate(requestId: string): void {
  const response: ColorSystemBuilderV2CreateResultMessage = {
    type: 'intelligent-color-system-v2-create-result',
    requestId,
    success: false,
    failureStage: 'preflight',
    cleanup: {
      attempted: false,
      complete: true,
      removedResourceCount: 0,
      errors: [],
    },
    error: GENERIC_BUILDER_QUALIFICATION_MESSAGE,
  };
  figma.ui.postMessage(response);
}

function commitUndoBoundary(): void {
  figma.commitUndo();
}

function postMutationResult(
  requestId: string,
  operation: MutationOperation,
  success: boolean,
  message: string
): void {
  const result: MutationOperationResultMessage = {
    type: 'mutation-operation-result',
    requestId,
    operation,
    success,
    message,
    ...(success ? {} : { error: message }),
  };
  figma.ui.postMessage(result);
}

// ============================================
// Plugin Initialization
// ============================================

figma.showUI(__html__, {
  width: 560,
  height: 720,
  themeColors: true,
});

// ============================================
// Selection Change Listener
// ============================================

// Listen for selection changes and push updates to UI (replaces polling)
figma.on('selectionchange', () => {
  sendSelectionInfo();
});

// Selection does not change when a selected frame is resized, so keep grid-fit
// diagnostics synchronized with geometry changes as well. A page-scoped
// listener is required when the plugin uses dynamic-page document access.
const handleCurrentPageNodeChange = (event: NodeChangeEvent): void => {
  const selectedGridTargetIds = new Set(
    figma.currentPage.selection.filter(node => 'layoutGrids' in node).map(node => node.id)
  );

  if (selectedGridTargetIds.size === 0) return;

  const selectedGeometryChanged = event.nodeChanges.some(
    change =>
      change.type === 'PROPERTY_CHANGE' &&
      selectedGridTargetIds.has(change.id) &&
      change.properties.some(property => property === 'width' || property === 'height')
  );

  if (selectedGeometryChanged) {
    sendSelectionInfo();
  }
};

let observedPage = figma.currentPage;
observedPage.on('nodechange', handleCurrentPageNodeChange);

figma.on('currentpagechange', () => {
  observedPage.off('nodechange', handleCurrentPageNodeChange);
  observedPage = figma.currentPage;
  observedPage.on('nodechange', handleCurrentPageNodeChange);
  sendSelectionInfo();
});

// ============================================
// Message Router
// ============================================

figma.ui.onmessage = async (msg: unknown) => {
  const validation = validateUIToPluginMessage(msg);
  if (!validation.valid) {
    console.error('Rejected invalid UI message:', validation.error);
    const messageType = readPluginMessageType(msg);
    if (messageType === null) {
      figma.notify('Invalid plugin message');
      return;
    }
    const invalidV1Reply = Object.prototype.hasOwnProperty.call(
      INVALID_V1_BRIDGE_REPLIES,
      messageType
    )
      ? INVALID_V1_BRIDGE_REPLIES[messageType as UIToPluginMessage['type']]
      : undefined;
    if (invalidV1Reply) {
      const requestId = readStrictOwnRequestId(msg);
      if (requestId) {
        postV1BridgeError(invalidV1Reply.type, requestId, 'INVALID_REQUEST', invalidV1Reply.error);
      }
      figma.notify('Invalid plugin message');
      return;
    }
    const invalidRequestId = readStrictOwnRequestId(msg);
    if (
      invalidRequestId &&
      (messageType === 'analyze-generic-color-system-v2' ||
        messageType === 'confirm-generic-color-system-plan-v2' ||
        messageType === 'cancel-generic-color-system-v2')
    ) {
      if (messageType === 'analyze-generic-color-system-v2') {
        const gap = {
          id: 'generic-invalid-request',
          kind: 'host-error' as const,
          title: 'The analysis request was invalid',
          message: validation.error,
          remediation: 'Return to the System tab and analyze again.',
          blocking: true,
        };
        figma.ui.postMessage({
          type: 'generic-color-system-v2-plan-result',
          requestId: invalidRequestId,
          analysisId: null,
          snapshotHash: null,
          state: {
            kind: 'host-error',
            firstBlockerId: gap.id,
            message: gap.message,
          },
          proposal: null,
          gaps: [gap],
        });
      } else if (messageType === 'confirm-generic-color-system-plan-v2') {
        const rawAnalysisId = readOwnDataString(msg, 'analysisId');
        const analysisId =
          rawAnalysisId && STRICT_BRIDGE_REQUEST_ID.test(rawAnalysisId)
            ? rawAnalysisId
            : 'invalid-analysis';
        const gap = {
          id: 'generic-invalid-confirmation',
          kind: 'source-changed' as const,
          title: 'The confirmation request was invalid',
          message: validation.error,
          remediation: 'Analyze the current file again.',
          blocking: true,
        };
        figma.ui.postMessage({
          type: 'generic-color-system-v2-confirmation-result',
          requestId: invalidRequestId,
          success: false,
          analysisId,
          snapshotHash: null,
          state: {
            kind: 'stale',
            firstBlockerId: gap.id,
            message: gap.message,
          },
          gaps: [gap],
          error: gap.message,
        });
      }
      figma.notify('Invalid plugin message');
      return;
    }
    if (invalidRequestId && messageType === 'create-intelligent-color-system-v2') {
      const result: ColorSystemBuilderV2CreateResultMessage = {
        type: 'intelligent-color-system-v2-create-result',
        requestId: invalidRequestId,
        success: false,
        failureStage: 'preflight',
        cleanup: {
          attempted: false,
          complete: true,
          removedResourceCount: 0,
          errors: [],
        },
        error: 'Invalid intelligent color-system Create request.',
      };
      figma.ui.postMessage(result);
      figma.notify('Invalid plugin message');
      return;
    }
    if (
      typeof msg === 'object' &&
      msg !== null &&
      'type' in msg &&
      msg.type === 'generate-color-system' &&
      'requestId' in msg &&
      typeof msg.requestId === 'string' &&
      msg.requestId.trim().length > 0 &&
      msg.requestId.length <= 128
    ) {
      const result: ColorSystemOperationResultMessage = {
        type: 'color-system-operation-result',
        requestId: msg.requestId,
        success: false,
        error: 'Invalid color system request',
      };
      figma.ui.postMessage(result);
    }
    if (
      typeof msg === 'object' &&
      msg !== null &&
      'type' in msg &&
      (msg.type === 'get-workspace-storage' || msg.type === 'set-workspace-storage') &&
      'requestId' in msg &&
      typeof msg.requestId === 'string' &&
      msg.requestId.trim().length > 0 &&
      msg.requestId.length <= 128
    ) {
      const result: WorkspaceStorageResultMessage = {
        type: 'workspace-storage-result',
        requestId: msg.requestId,
        operation: msg.type === 'get-workspace-storage' ? 'get' : 'set',
        success: false,
        error: 'Invalid workspace storage request',
      };
      figma.ui.postMessage(result);
    }
    if (
      typeof msg === 'object' &&
      msg !== null &&
      'type' in msg &&
      msg.type === 'capture-selected-grid' &&
      'requestId' in msg &&
      typeof msg.requestId === 'string' &&
      msg.requestId.trim().length > 0 &&
      msg.requestId.length <= 128
    ) {
      const result: GridCaptureResultMessage = {
        type: 'grid-capture-result',
        requestId: msg.requestId,
        success: false,
        error: 'Invalid grid capture request',
      };
      figma.ui.postMessage(result);
    }
    if (
      typeof msg === 'object' &&
      msg !== null &&
      'type' in msg &&
      (msg.type === 'apply-fill' ||
        msg.type === 'apply-stroke' ||
        msg.type === 'create-style' ||
        msg.type === 'apply-gradient' ||
        msg.type === 'create-grid-frame') &&
      'requestId' in msg &&
      typeof msg.requestId === 'string' &&
      msg.requestId.trim().length > 0 &&
      msg.requestId.length <= 128
    ) {
      postMutationResult(
        msg.requestId,
        msg.type,
        false,
        `Invalid ${msg.type.replace(/-/g, ' ')} request`
      );
    }
    if (
      typeof msg === 'object' &&
      msg !== null &&
      'type' in msg &&
      (msg.type === 'apply-grid' || msg.type === 'clear-grid') &&
      'requestId' in msg &&
      typeof msg.requestId === 'string' &&
      msg.requestId.trim().length > 0 &&
      msg.requestId.length <= 128
    ) {
      const result: GridAppliedMessage = {
        type: 'grid-applied',
        requestId: msg.requestId,
        success: false,
        appliedCount: 0,
        skippedCount: 0,
        failedCount: 0,
        message: `Grid ${msg.type === 'clear-grid' ? 'clear' : 'apply'} rejected: invalid request`,
        error: `Invalid grid ${msg.type === 'clear-grid' ? 'clear' : 'apply'} request`,
      };
      figma.ui.postMessage(result);
    }
    if (
      typeof msg === 'object' &&
      msg !== null &&
      'type' in msg &&
      (msg.type === 'get-grid-storage' ||
        msg.type === 'set-grid-storage' ||
        msg.type === 'delete-grid-storage') &&
      'requestId' in msg &&
      typeof msg.requestId === 'string' &&
      msg.requestId.trim().length > 0 &&
      msg.requestId.length <= 128
    ) {
      const result: GridStorageResultMessage = {
        type: 'grid-storage-result',
        requestId: msg.requestId,
        operation:
          msg.type === 'get-grid-storage'
            ? 'get'
            : msg.type === 'set-grid-storage'
              ? 'set'
              : 'delete',
        success: false,
        error: 'Invalid saved grid storage request',
      };
      figma.ui.postMessage(result);
    }
    figma.notify('Invalid plugin message');
    return;
  }

  const message: UIToPluginMessage = validation.message;

  if (
    message.type === 'color-system-authoring-v1' ||
    message.type === 'cancel-color-system-authoring-v1'
  ) {
    if (!COLOR_SYSTEM_GENERIC_BUILDER_V2_ENABLED) {
      postV1BridgeError(
        'color-system-authoring-result-v1',
        message.requestId,
        'CANDIDATE_ONLY',
        GENERIC_BUILDER_QUALIFICATION_MESSAGE
      );
      return;
    }
    await handleColorSystemAuthoringV1(message);
    return;
  }

  if (
    message.type === 'read-color-system-model-v1' ||
    message.type === 'cancel-color-system-model-v1'
  ) {
    if (!COLOR_SYSTEM_GENERIC_BUILDER_V2_ENABLED) {
      postV1BridgeError(
        'color-system-model-result-v1',
        message.requestId,
        'CANDIDATE_ONLY',
        GENERIC_BUILDER_QUALIFICATION_MESSAGE
      );
      return;
    }
    await handleColorSystemModelV1(message);
    return;
  }

  if (message.type === 'analyze-generic-color-system-v2') {
    ensureColorSystemBuilderV2Initialized();
    if (!COLOR_SYSTEM_GENERIC_BUILDER_V2_ENABLED) {
      const gap = {
        id: 'generic-color-builder-v2:not-qualified',
        kind: 'host-error' as const,
        title: 'Generic builder qualification is still in progress',
        message:
          'This release keeps the generic builder off until its exact candidate bundle passes live Figma, assistive-technology, and owner-acceptance gates.',
        remediation: 'Load the explicit generic candidate build for controlled testing.',
        blocking: true,
      };
      figma.ui.postMessage({
        type: 'generic-color-system-v2-plan-result',
        requestId: message.requestId,
        analysisId: null,
        snapshotHash: null,
        state: {
          kind: 'host-error',
          firstBlockerId: gap.id,
          message: gap.message,
        },
        proposal: null,
        gaps: [gap],
      });
      return;
    }
    await handleAnalyzeGenericColorSystemV2(message);
    return;
  }

  if (message.type === 'confirm-generic-color-system-plan-v2') {
    if (!COLOR_SYSTEM_GENERIC_BUILDER_V2_ENABLED) {
      postDisabledBuilderConfirmation(message);
      return;
    }
    ensureColorSystemBuilderV2Initialized();
    await handleConfirmGenericColorSystemPlanV2(message);
    return;
  }

  if (message.type === 'cancel-generic-color-system-v2') {
    ensureColorSystemBuilderV2Initialized();
    handleCancelGenericColorSystemV2(message);
    return;
  }

  if (message.type === 'create-intelligent-color-system-v2') {
    if (!COLOR_SYSTEM_GENERIC_BUILDER_V2_ENABLED) {
      postDisabledBuilderCreate(message.requestId);
      return;
    }
    ensureColorSystemBuilderV2Initialized();
    await handleCreateIntelligentColorSystemV2(message);
    return;
  }

  // Color Operations
  if (message.type === 'apply-fill') {
    const success = await handleApplyFill(message);
    if (success) commitUndoBoundary();
    postMutationResult(
      message.requestId,
      message.type,
      success,
      success ? 'Fill applied' : 'Fill not applied'
    );
    return;
  }

  if (message.type === 'apply-stroke') {
    const success = await handleApplyStroke(message);
    if (success) commitUndoBoundary();
    postMutationResult(
      message.requestId,
      message.type,
      success,
      success ? 'Stroke applied' : 'Stroke not applied'
    );
    return;
  }

  if (message.type === 'create-style') {
    const success = await handleCreateStyle(message);
    if (success) commitUndoBoundary();
    postMutationResult(
      message.requestId,
      message.type,
      success,
      success ? 'Style created' : 'Style not created'
    );
    return;
  }

  if (message.type === 'get-selection-for-grid') {
    sendSelectionInfo(message.requestId);
    return;
  }

  if (message.type === 'capture-selected-grid') {
    handleCaptureSelectedGrid(message.requestId);
    return;
  }

  if (message.type === 'get-document-color-profile') {
    sendDocumentColorProfile();
    return;
  }

  if (message.type === 'get-grid-preset-catalog') {
    figma.ui.postMessage(getGridPresetCatalog(message));
    return;
  }

  if (message.type === 'get-historical-color-data') {
    figma.ui.postMessage(getHistoricalColorData(message));
    return;
  }

  if (message.type === 'get-selection-for-accessibility') {
    await sendAccessibilitySelection(message.requestId);
    return;
  }

  if (message.type === 'get-grid-storage') {
    const result: GridStorageResultMessage = {
      type: 'grid-storage-result',
      requestId: message.requestId,
      operation: 'get',
      success: true,
      value: null,
    };

    try {
      const value = await figma.clientStorage.getAsync(GRID_STORAGE_KEY);
      result.value = typeof value === 'string' ? value : null;
    } catch (error) {
      result.success = false;
      result.error = error instanceof Error ? error.message : 'Failed to load saved grids';
    }

    figma.ui.postMessage(result);
    return;
  }

  if (message.type === 'set-grid-storage') {
    const result: GridStorageResultMessage = {
      type: 'grid-storage-result',
      requestId: message.requestId,
      operation: 'set',
      success: true,
    };

    try {
      await figma.clientStorage.setAsync(GRID_STORAGE_KEY, message.value);
    } catch (error) {
      result.success = false;
      result.error = error instanceof Error ? error.message : 'Failed to save grids';
    }

    figma.ui.postMessage(result);
    return;
  }

  if (message.type === 'delete-grid-storage') {
    const result: GridStorageResultMessage = {
      type: 'grid-storage-result',
      requestId: message.requestId,
      operation: 'delete',
      success: true,
    };

    try {
      await figma.clientStorage.deleteAsync(GRID_STORAGE_KEY);
    } catch (error) {
      result.success = false;
      result.error = error instanceof Error ? error.message : 'Failed to clear saved grids';
    }

    figma.ui.postMessage(result);
    return;
  }

  if (message.type === 'get-workspace-storage') {
    const result: WorkspaceStorageResultMessage = {
      type: 'workspace-storage-result',
      requestId: message.requestId,
      operation: 'get',
      success: true,
      value: null,
    };
    try {
      const value = await figma.clientStorage.getAsync(WORKSPACE_STORAGE_KEY);
      if (value != null && typeof value !== 'string') {
        throw new Error('The saved workspace has an unsupported format.');
      }
      result.value = value ?? null;
    } catch (error) {
      result.success = false;
      result.error = error instanceof Error ? error.message : 'Failed to load workspace';
    }
    figma.ui.postMessage(result);
    return;
  }

  if (message.type === 'set-workspace-storage') {
    const result: WorkspaceStorageResultMessage = {
      type: 'workspace-storage-result',
      requestId: message.requestId,
      operation: 'set',
      success: true,
    };
    try {
      await figma.clientStorage.setAsync(WORKSPACE_STORAGE_KEY, message.value);
    } catch (error) {
      result.success = false;
      result.error = error instanceof Error ? error.message : 'Failed to save workspace';
    }
    figma.ui.postMessage(result);
    return;
  }

  if (message.type === 'apply-gradient') {
    const success = await handleApplyGradient(message);
    if (success) commitUndoBoundary();
    postMutationResult(
      message.requestId,
      message.type,
      success,
      success ? 'Gradient applied' : 'Gradient not applied'
    );
    return;
  }

  // Notification
  if (message.type === 'notify') {
    figma.notify(message.text);
    return;
  }

  // Color System Operations
  if (message.type === 'generate-color-system') {
    await handleGenerateColorSystem(message);
    return;
  }

  // Grid Operations
  if (message.type === 'create-grid-frame') {
    const success = await handleCreateGridFrame(message);
    if (success) commitUndoBoundary();
    postMutationResult(
      message.requestId,
      message.type,
      success,
      success ? 'Grid frame created' : 'Grid frame not created'
    );
    return;
  }

  if (message.type === 'apply-grid') {
    await handleApplyGrid(message);
    return;
  }

  if (message.type === 'clear-grid') {
    await handleClearGrid(message);
    return;
  }
};

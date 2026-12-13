import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetWorkspaceStorageMessage, SetWorkspaceStorageMessage } from '../../types/messages';
import {
  DEFAULT_WORKSPACE_STATE,
  WorkspaceProvider,
  parseWorkspaceState,
  useWorkspaceState,
} from '../workspaceState';

const Harness: React.FC = () => {
  const { state, hydrated, update } = useWorkspaceState();
  return (
    <button
      data-hydrated={hydrated}
      onClick={() => update(current => ({ ...current, activeTab: 'grids' }))}
    >
      {state.activeTab}:{state.wada.searchTerm}
    </button>
  );
};

describe('workspace state', () => {
  let container: HTMLDivElement;
  let root: Root;
  let postMessage: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    postMessage.mockRestore();
    vi.useRealTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
  });

  it('rejects unsupported versions and bounds retained workspace values', () => {
    expect(parseWorkspaceState({ version: 2 })).toEqual(DEFAULT_WORKSPACE_STATE);
    expect(
      parseWorkspaceState({
        version: 1,
        activeTab: 'grids',
        themeMode: 'dark',
        wada: { searchTerm: 'violet', selectedSwatch: 3 },
        werner: { searchTerm: 'blue', selectedGroup: 5 },
        recentColors: [
          { hex: '#3366cc', name: 'Blue' },
          { hex: 'bad', name: 'Rejected' },
        ],
      })
    ).toEqual(
      expect.objectContaining({
        activeTab: 'grids',
        themeMode: 'dark',
        wada: { searchTerm: 'violet', selectedSwatch: 3 },
        werner: { searchTerm: 'blue', selectedGroup: 5 },
        recentColors: [{ hex: '#3366cc', name: 'Blue' }],
      })
    );
  });

  function mountWorkspace() {
    act(() =>
      root.render(
        <WorkspaceProvider>
          <Harness />
        </WorkspaceProvider>
      )
    );
    return container.querySelector<HTMLButtonElement>('[data-hydrated]')!;
  }

  function reply(requestId: string, value: string | null | undefined, success = true) {
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          source: null,
          data: {
            pluginMessage: {
              type: 'workspace-storage-result',
              operation: 'get',
              requestId,
              success,
              value,
            },
          },
        })
      );
    });
  }

  type Request = GetWorkspaceStorageMessage | SetWorkspaceStorageMessage;
  function requests<T extends Request['type']>(type: T) {
    const calls = postMessage.mock.calls as [{ pluginMessage: Request }][];
    return calls
      .map(([payload]) => payload.pluginMessage)
      .filter((message): message is Extract<Request, { type: T }> => message.type === type);
  }

  const draft = {
    sourceSignature: '#3366cc|Blue',
    scaleMethod: 'custom',
    neutralFamily: 'auto',
    detailLevel: 'detailed',
    includeDarkMode: true,
    createStyles: false,
    createVariables: true,
    systemName: 'Brand',
    multiSelectMode: false,
    roleAssignments: [{ hex: '#3366cc', name: 'Blue', role: 'primary', roles: ['primary'] }],
    stage: 3,
  };

  it.each([
    ['failed read', null, false],
    ['missing value', undefined, true],
    [
      'damaged library',
      JSON.stringify({ ...DEFAULT_WORKSPACE_STATE, werner: { searchTerm: 5, selectedGroup: 2 } }),
      true,
    ],
    ['broken JSON', '{', true],
    ['unknown format', JSON.stringify({ ...DEFAULT_WORKSPACE_STATE, version: 2 }), true],
    ['incomplete record', '{"version":1}', true],
    [
      'unreadable draft',
      JSON.stringify({ ...DEFAULT_WORKSPACE_STATE, generatorDraft: { stage: 5 } }),
      true,
    ],
  ] as const)('protects saved work on %s even when the user changes tabs', (_, value, success) => {
    const button = mountWorkspace();
    reply('workspace-get', value, success);
    act(() => vi.advanceTimersByTime(500));
    act(() => button.click());
    act(() => vi.advanceTimersByTime(500));
    expect(requests('set-workspace-storage')).toEqual([]);
    expect(button.dataset.hydrated).toBe('false');
    expect(container.querySelector('[role="alert"] button')?.textContent).toContain('Retry');
  });

  it('keeps the editor unavailable until a read succeeds or the user chooses a temporary session', () => {
    const button = mountWorkspace();
    expect(button.closest('[inert]')).not.toBeNull();
    reply('workspace-get', null, false);
    expect(button.closest('[hidden]')).not.toBeNull();
    const temporary = container.querySelectorAll<HTMLButtonElement>('[role="alert"] button')[1];
    expect(temporary.textContent).toBe('Work without saving');
    act(() => temporary.click());
    expect(button.closest('[hidden], [inert]')).toBeNull();
    act(() => button.click());
    reply('workspace-get', JSON.stringify(DEFAULT_WORKSPACE_STATE));
    act(() => vi.advanceTimersByTime(500));
    expect(button.textContent).toBe('grids:');
    expect(requests('set-workspace-storage')).toEqual([]);
    expect(container.querySelector('[role="status"]')?.textContent).toContain('won’t be saved');
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('defaults omitted v1 preferences without overwriting the record on read', () => {
    const button = mountWorkspace();
    reply(
      'workspace-get',
      JSON.stringify({
        ...DEFAULT_WORKSPACE_STATE,
        themeMode: undefined,
        activeTab: undefined,
        generatorDraft: draft,
      })
    );
    act(() => vi.advanceTimersByTime(500));
    expect(button.dataset.hydrated).toBe('true');
    expect(requests('set-workspace-storage')).toEqual([]);
  });

  it('recovers a timed out workspace and rejects late and duplicate replies', () => {
    const button = mountWorkspace();
    act(() => vi.advanceTimersByTime(5000));
    const retry = container.querySelector<HTMLButtonElement>('[role="alert"] button');
    expect(retry).not.toBeNull();
    act(() => retry!.click());
    const read = requests('get-workspace-storage')[1];
    expect(read.requestId).not.toBe('workspace-get');
    reply('workspace-get', null);
    expect(button.dataset.hydrated).toBe('false');
    const saved = {
      ...DEFAULT_WORKSPACE_STATE,
      activeTab: 'werner',
      themeMode: 'dark',
      wada: { searchTerm: 'saved', selectedSwatch: 1 },
      recentColors: [{ hex: '#3366cc', name: 'Blue' }],
      generatorDraft: draft,
    };
    reply(read.requestId, JSON.stringify(saved));
    expect(button.textContent).toBe('werner:saved');
    expect(container.querySelector('[role="alert"]')).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    expect(requests('set-workspace-storage')).toEqual([]);
    act(() => button.click());
    reply(read.requestId, JSON.stringify(DEFAULT_WORKSPACE_STATE));
    act(() => vi.advanceTimersByTime(500));
    const writes = requests('set-workspace-storage');
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0].value)).toEqual({
      ...saved,
      activeTab: 'grids',
      generatorDraft: { ...draft, collisionPolicy: 'cancel' },
    });
  });

  it('saves the first change only after Figma confirms an empty workspace', () => {
    const button = mountWorkspace();
    act(() => button.click());
    act(() => vi.advanceTimersByTime(500));
    expect(requests('set-workspace-storage')).toEqual([]);
    reply('workspace-get', null);
    act(() => vi.advanceTimersByTime(500));
    const writes = requests('set-workspace-storage');
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0].value).activeTab).toBe('grids');
  });

  it('hydrates from and debounces updates back to Figma client storage', () => {
    const button = mountWorkspace();
    expect(postMessage).toHaveBeenCalledWith(
      { pluginMessage: { type: 'get-workspace-storage', requestId: 'workspace-get' } },
      '*'
    );

    reply(
      'workspace-get',
      JSON.stringify({
        ...DEFAULT_WORKSPACE_STATE,
        activeTab: 'werner',
        wada: { searchTerm: 'saved', selectedSwatch: 1 },
      })
    );
    expect(button?.textContent).toBe('werner:saved');
    expect(button?.dataset.hydrated).toBe('true');

    act(() => button?.click());
    act(() => vi.advanceTimersByTime(200));

    const saved = JSON.parse(requests('set-workspace-storage')[0].value);
    expect(saved.activeTab).toBe('grids');
    expect(saved.wada.searchTerm).toBe('saved');
  });

  it('migrates older generator drafts to the safe cancel collision policy', () => {
    const state = parseWorkspaceState({
      ...DEFAULT_WORKSPACE_STATE,
      generatorDraft: draft,
    });

    expect(state.generatorDraft?.collisionPolicy).toBe('cancel');
  });
});

import * as React from 'react';
import { createLocalId } from './requestId';
import { usePluginOperation } from './usePluginOperation';

export type WorkspaceMainTab = 'colors' | 'werner' | 'grids' | 'a11y' | 'system';
export type WorkspaceThemeMode = 'system' | 'light' | 'dark';
export type WorkspaceColorRole = 'primary' | 'secondary' | 'tertiary' | 'accent';
export type WorkspaceScaleMethod = 'custom' | 'radix-match' | 'wcag-constrained';
export type WorkspaceDetailLevel = 'minimal' | 'detailed' | 'presentation';
export type WorkspaceNeutralFamily =
  'auto' | 'gray' | 'mauve' | 'slate' | 'sage' | 'olive' | 'sand';
export type WorkspaceCollisionPolicy = 'cancel' | 'update-local' | 'create-copy';

export interface WorkspaceRoleAssignment {
  hex: string;
  name: string;
  role: WorkspaceColorRole | null;
  roles?: WorkspaceColorRole[];
}

export interface WorkspaceColorSystemDraft {
  sourceSignature: string;
  scaleMethod: WorkspaceScaleMethod;
  neutralFamily: WorkspaceNeutralFamily;
  detailLevel: WorkspaceDetailLevel;
  includeDarkMode: boolean;
  createStyles: boolean;
  createVariables: boolean;
  collisionPolicy: WorkspaceCollisionPolicy;
  systemName: string;
  multiSelectMode: boolean;
  roleAssignments: WorkspaceRoleAssignment[];
  stage: 1 | 2 | 3;
}

export interface WorkspaceState {
  version: 1;
  activeTab: WorkspaceMainTab;
  themeMode: WorkspaceThemeMode;
  wada: { searchTerm: string; selectedSwatch: number };
  werner: { searchTerm: string; selectedGroup: number };
  recentColors: Array<{ hex: string; name: string }>;
  generatorDraft?: WorkspaceColorSystemDraft;
}

export const DEFAULT_WORKSPACE_STATE: WorkspaceState = {
  version: 1,
  activeTab: 'colors',
  themeMode: 'system',
  wada: { searchTerm: '', selectedSwatch: -1 },
  werner: { searchTerm: '', selectedGroup: -1 },
  recentColors: [],
};

const TABS: WorkspaceMainTab[] = ['colors', 'werner', 'grids', 'a11y', 'system'];
const THEMES: WorkspaceThemeMode[] = ['system', 'light', 'dark'];
const METHODS: WorkspaceScaleMethod[] = ['custom', 'radix-match', 'wcag-constrained'];
const DETAILS: WorkspaceDetailLevel[] = ['minimal', 'detailed', 'presentation'];
const NEUTRALS: WorkspaceNeutralFamily[] = [
  'auto',
  'gray',
  'mauve',
  'slate',
  'sage',
  'olive',
  'sand',
];
const ROLES: WorkspaceColorRole[] = ['primary', 'secondary', 'tertiary', 'accent'];
const COLLISION_POLICIES: WorkspaceCollisionPolicy[] = ['cancel', 'update-local', 'create-copy'];
const HEX = /^#[0-9a-fA-F]{6}$/;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, max = 512): value is string {
  return typeof value === 'string' && value.length <= max;
}

function parseDraft(value: unknown): WorkspaceColorSystemDraft | undefined {
  if (!record(value)) return undefined;
  if (
    !boundedText(value.sourceSignature, 4096) ||
    !METHODS.includes(value.scaleMethod as WorkspaceScaleMethod) ||
    !NEUTRALS.includes(value.neutralFamily as WorkspaceNeutralFamily) ||
    !DETAILS.includes(value.detailLevel as WorkspaceDetailLevel) ||
    typeof value.includeDarkMode !== 'boolean' ||
    typeof value.createStyles !== 'boolean' ||
    typeof value.createVariables !== 'boolean' ||
    (value.collisionPolicy !== undefined &&
      !COLLISION_POLICIES.includes(value.collisionPolicy as WorkspaceCollisionPolicy)) ||
    !boundedText(value.systemName) ||
    typeof value.multiSelectMode !== 'boolean' ||
    ![1, 2, 3].includes(value.stage as number) ||
    !Array.isArray(value.roleAssignments) ||
    value.roleAssignments.length > 64
  ) {
    return undefined;
  }
  const roleAssignments: WorkspaceRoleAssignment[] = [];
  for (const assignment of value.roleAssignments) {
    if (
      !record(assignment) ||
      typeof assignment.hex !== 'string' ||
      !HEX.test(assignment.hex) ||
      !boundedText(assignment.name) ||
      (assignment.role !== null && !ROLES.includes(assignment.role as WorkspaceColorRole)) ||
      (assignment.roles !== undefined &&
        (!Array.isArray(assignment.roles) ||
          !assignment.roles.every(role => ROLES.includes(role as WorkspaceColorRole))))
    ) {
      return undefined;
    }
    roleAssignments.push({
      hex: assignment.hex,
      name: assignment.name,
      role: assignment.role as WorkspaceColorRole | null,
      ...(assignment.roles === undefined
        ? {}
        : { roles: assignment.roles as WorkspaceColorRole[] }),
    });
  }
  return {
    sourceSignature: value.sourceSignature,
    scaleMethod: value.scaleMethod as WorkspaceScaleMethod,
    neutralFamily: value.neutralFamily as WorkspaceNeutralFamily,
    detailLevel: value.detailLevel as WorkspaceDetailLevel,
    includeDarkMode: value.includeDarkMode,
    createStyles: value.createStyles,
    createVariables: value.createVariables,
    collisionPolicy:
      value.collisionPolicy === undefined
        ? 'cancel'
        : (value.collisionPolicy as WorkspaceCollisionPolicy),
    systemName: value.systemName,
    multiSelectMode: value.multiSelectMode,
    roleAssignments,
    stage: value.stage as 1 | 2 | 3,
  };
}

export function parseWorkspaceState(value: unknown): WorkspaceState {
  if (!record(value) || value.version !== 1) return DEFAULT_WORKSPACE_STATE;
  const wada = record(value.wada) ? value.wada : {};
  const werner = record(value.werner) ? value.werner : {};
  const recentColors = Array.isArray(value.recentColors)
    ? value.recentColors
        .filter(
          color =>
            record(color) &&
            typeof color.hex === 'string' &&
            HEX.test(color.hex) &&
            boundedText(color.name)
        )
        .slice(0, 12)
        .map(color => ({ hex: color.hex as string, name: color.name as string }))
    : [];
  const generatorDraft = parseDraft(value.generatorDraft);
  return {
    version: 1,
    activeTab: TABS.includes(value.activeTab as WorkspaceMainTab)
      ? (value.activeTab as WorkspaceMainTab)
      : 'colors',
    themeMode: THEMES.includes(value.themeMode as WorkspaceThemeMode)
      ? (value.themeMode as WorkspaceThemeMode)
      : 'system',
    wada: {
      searchTerm: boundedText(wada.searchTerm, 200) ? wada.searchTerm : '',
      selectedSwatch:
        typeof wada.selectedSwatch === 'number' && Number.isInteger(wada.selectedSwatch)
          ? wada.selectedSwatch
          : -1,
    },
    werner: {
      searchTerm: boundedText(werner.searchTerm, 200) ? werner.searchTerm : '',
      selectedGroup:
        typeof werner.selectedGroup === 'number' && Number.isInteger(werner.selectedGroup)
          ? werner.selectedGroup
          : -1,
    },
    recentColors,
    ...(generatorDraft ? { generatorDraft } : {}),
  };
}

interface WorkspaceContextValue {
  state: WorkspaceState;
  hydrated: boolean;
  update: (updater: (state: WorkspaceState) => WorkspaceState) => void;
  addRecentColor: (color: { hex: string; name: string }) => void;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [state, setState] = React.useState(DEFAULT_WORKSPACE_STATE);
  const [read, setRead] = React.useState<'loading' | 'ready' | 'failed' | 'temporary'>('loading');
  const hydrated = read === 'ready';
  const lastSerialized = React.useRef('');
  const fail = () => setRead('failed');
  const { submit } = usePluginOperation({
    resultType: 'workspace-storage-result',
    timeoutMs: 5000,
    onTimeout: fail,
    onSubmitError: fail,
    onResult: ({ operation, success, value }) => {
      if (operation !== 'get' || !success || value === undefined) return fail();
      if (value === null) {
        lastSerialized.current = JSON.stringify(DEFAULT_WORKSPACE_STATE);
      } else {
        try {
          const raw: unknown = JSON.parse(value);
          if (!record(raw) || raw.version !== 1) return fail();
          const parsed = parseWorkspaceState(raw);
          if (
            (raw.activeTab !== undefined && parsed.activeTab !== raw.activeTab) ||
            (raw.themeMode !== undefined && parsed.themeMode !== raw.themeMode) ||
            !record(raw.wada) ||
            !record(raw.werner) ||
            raw.wada.searchTerm !== parsed.wada.searchTerm ||
            raw.wada.selectedSwatch !== parsed.wada.selectedSwatch ||
            raw.werner.searchTerm !== parsed.werner.searchTerm ||
            raw.werner.selectedGroup !== parsed.werner.selectedGroup ||
            !Array.isArray(raw.recentColors) ||
            raw.recentColors.length !== parsed.recentColors.length ||
            (raw.generatorDraft !== undefined && !parsed.generatorDraft)
          )
            return fail();
          setState(parsed);
          lastSerialized.current = JSON.stringify(parsed);
        } catch {
          return fail();
        }
      }
      setRead('ready');
    },
  });

  React.useEffect(() => {
    submit({ type: 'get-workspace-storage', requestId: 'workspace-get' });
  }, [submit]);

  React.useEffect(() => {
    if (!hydrated) return undefined;
    const serialized = JSON.stringify(state);
    if (serialized === lastSerialized.current) return undefined;
    const timeout = window.setTimeout(() => {
      lastSerialized.current = serialized;
      parent.postMessage(
        {
          pluginMessage: {
            type: 'set-workspace-storage',
            requestId: createLocalId('workspace-set'),
            value: serialized,
          },
        },
        '*'
      );
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [hydrated, state]);

  const update = React.useCallback(
    (updater: (current: WorkspaceState) => WorkspaceState) => setState(updater),
    []
  );
  const addRecentColor = React.useCallback((color: { hex: string; name: string }) => {
    setState(current => ({
      ...current,
      recentColors: [
        color,
        ...current.recentColors.filter(item => item.hex.toLowerCase() !== color.hex.toLowerCase()),
      ].slice(0, 12),
    }));
  }, []);

  return (
    <WorkspaceContext.Provider value={{ state, hydrated, update, addRecentColor }}>
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
        {read === 'failed' && (
          <div
            role="alert"
            style={{
              padding: 24,
              font: '13px/1.5 sans-serif',
              color: 'var(--figma-color-text)',
            }}
          >
            <strong>Couldn’t load your workspace.</strong>
            <p>
              Your saved work is untouched. Try again or work without saving preferences and drafts
              until you reopen Teul.
            </p>
            <button
              type="button"
              onClick={() => {
                setRead('loading');
                submit({
                  type: 'get-workspace-storage',
                  requestId: createLocalId('workspace-get'),
                });
              }}
            >
              Retry
            </button>{' '}
            <button type="button" onClick={() => setRead('temporary')}>
              Work without saving
            </button>
          </div>
        )}
        {read === 'temporary' && (
          <div
            role="status"
            style={{ padding: 6, font: '12px sans-serif', color: 'var(--figma-color-text)' }}
          >
            Preferences and drafts won’t be saved this session.
          </div>
        )}
        <div
          hidden={read === 'failed'}
          {...(read === 'loading' ? { inert: 'inert' } : {})}
          style={{ flex: 1, minHeight: 0 }}
        >
          {children}
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
};

export function useWorkspaceState(): WorkspaceContextValue {
  const context = React.useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspaceState must be used inside WorkspaceProvider.');
  return context;
}

export function useOptionalWorkspaceState(): WorkspaceContextValue | null {
  return React.useContext(WorkspaceContext);
}

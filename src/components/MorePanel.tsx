import * as React from 'react';
import { themeFor, type as typeScale } from '../lib/theme';
import type { NormalizedDocumentColorProfile } from '../types/messages';
import type { WorkspaceThemeMode } from '../lib/workspaceState';
import { AboutPanel } from './AboutPanel';
import { Notice, SectionLabel, Segmented } from './TeulUI';

export const profileLabels: Record<NormalizedDocumentColorProfile, string> = {
  legacy: 'Legacy',
  srgb: 'sRGB',
  'display-p3': 'Display P3',
  unknown: 'Not reported',
};

/** The Display P3 warning, verbatim from the former Settings panel. */
export const DISPLAY_P3_WARNING =
  'This Display P3 document may render preserved sRGB numeric values differently. Selection contrast and WCAG-constrained Figma creation require a confirmed sRGB document; manual hex remains explicitly sRGB.';

export const MorePanel: React.FC<{
  isDark: boolean;
  themeMode: WorkspaceThemeMode;
  onThemeModeChange: (mode: WorkspaceThemeMode) => void;
  documentColorProfile: NormalizedDocumentColorProfile;
}> = ({ isDark, themeMode, onThemeModeChange, documentColorProfile }) => {
  const theme = themeFor(isDark);
  const profileLabel = profileLabels[documentColorProfile];
  const row: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '8px',
    padding: '14px 0',
    fontSize: typeScale.body,
    color: theme.text,
    borderBottom: `1px solid ${theme.border}`,
  };
  const paragraph: React.CSSProperties = {
    margin: 0,
    color: theme.textMuted,
    fontSize: typeScale.meta,
    lineHeight: 1.5,
  };

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: '4px 16px 20px',
        boxSizing: 'border-box',
      }}
    >
      <div style={row}>
        <span>Appearance</span>
        <Segmented<WorkspaceThemeMode>
          label="Appearance"
          isDark={isDark}
          value={themeMode}
          onChange={onThemeModeChange}
          options={[
            { value: 'system', label: 'Auto', title: 'Match Figma' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </div>
      <div style={row}>
        <span>Document color profile</span>
        <span
          aria-label={`Document color profile: ${profileLabel}`}
          style={{ color: theme.textMuted }}
        >
          {profileLabel}
        </span>
      </div>
      {documentColorProfile === 'display-p3' && (
        <Notice isDark={isDark} tone="warn" role="status" style={{ marginTop: '10px' }}>
          {DISPLAY_P3_WARNING}
        </Notice>
      )}

      <SectionLabel isDark={isDark} style={{ marginTop: '24px' }}>
        About Teul
      </SectionLabel>
      <p style={{ ...paragraph, marginBottom: '14px' }}>
        Teul brings historical colors, contrast checks and layout grids to Figma. Sanzo Wada and
        Werner colors are digital approximations in sRGB.
      </p>
      <AboutPanel isDark={isDark} />
    </div>
  );
};

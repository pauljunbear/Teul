import * as React from 'react';
import { useModalAccessibility } from '../lib/useModalAccessibility';
import type { PendingGridApplyChoice } from '../lib/useGridApplyController';
import type { GridLinkedResourcePolicy, GridPreset } from '../types/grid';
import { themeFor, type as typeScale } from '../lib/theme';
import { buttonStyle } from './TeulUI';
import {
  gridDialogActions,
  gridDialogOverlay,
  gridDialogPanel,
  gridDialogText,
  gridDialogTitle,
} from './GridSheet';

interface GridApplyModeDialogProps {
  isDark: boolean;
  choice: PendingGridApplyChoice<GridPreset>;
  onChoose: (replaceExisting: boolean, linkedResourcePolicy: GridLinkedResourcePolicy) => void;
  onCancel: () => void;
}

export const GridApplyModeDialog: React.FC<GridApplyModeDialogProps> = ({
  isDark,
  choice,
  onChoose,
  onCancel,
}) => {
  const modalRef = useModalAccessibility({ isOpen: true, onClose: onCancel });
  const theme = themeFor(isDark);
  const { source, selection, linkedResourceCount, existingGridCount } = choice;
  const targetCount = selection.eligibleTargets.length;
  const kind = source.construction?.realization.kind;
  const drawsLayers = kind === 'generated-geometry' || kind === 'approximation';
  // Native guides can only replace other guides. Generated grids replace both kinds.
  const replaceCount = drawsLayers
    ? existingGridCount
    : selection.eligibleTargets.reduce((sum, target) => sum + target.layoutGridCount, 0);
  const [preserveLinks, setPreserveLinks] = React.useState(linkedResourceCount > 0 && !drawsLayers);
  const policy: GridLinkedResourcePolicy = preserveLinks
    ? 'preserve-if-available'
    : 'replace-with-values';

  return (
    <div
      role="presentation"
      onMouseDown={event => event.target === event.currentTarget && onCancel()}
      style={gridDialogOverlay}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grid-apply-mode-title"
        tabIndex={-1}
        style={gridDialogPanel(theme)}
      >
        <h2 id="grid-apply-mode-title" style={gridDialogTitle}>
          {existingGridCount > 0 && linkedResourceCount === 0
            ? 'Existing layout grids found'
            : existingGridCount > 0
              ? 'Choose how to apply this grid'
              : 'Apply captured grid'}
        </h2>
        <p style={gridDialogText(theme)}>
          {replaceCount > 0 && (
            <>
              {replaceCount} {drawsLayers ? 'grid' : 'guide'}
              {replaceCount === 1 ? '' : 's'} on {targetCount} selected target
              {targetCount === 1 ? '' : 's'}.{' '}
              {drawsLayers
                ? 'Add keeps existing grids. Replace removes them.'
                : 'Add keeps existing guides but detaches any grid style. Replace removes the guides and their style.'}{' '}
            </>
          )}
          {replaceCount < existingGridCount && 'Teul construction layers will stay in place.'}
          {linkedResourceCount > 0 &&
            drawsLayers &&
            ' This grid creates layers using numeric values. Style links cannot be kept.'}
          {linkedResourceCount > 0 &&
            !drawsLayers &&
            !existingGridCount &&
            'This grid uses linked styles or variables.'}
        </p>
        {linkedResourceCount > 0 && !drawsLayers && (
          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              margin: '0 0 16px',
              color: theme.textMuted,
              fontSize: typeScale.meta,
              lineHeight: 1.45,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={preserveLinks}
              onChange={event => setPreserveLinks(event.target.checked)}
              style={{ width: '15px', height: '15px', margin: '1px 0 0', flex: 'none' }}
            />
            <span>
              Keep linked styles and variables.
              {preserveLinks
                ? ' Teul stops if a link is missing.'
                : ' Teul will use the saved values.'}
              {replaceCount > 0 && preserveLinks && ' Uncheck to add using saved values.'}
            </span>
          </label>
        )}
        <div style={gridDialogActions}>
          <button
            type="button"
            onClick={onCancel}
            className="teul-hover"
            style={buttonStyle(theme)}
          >
            Cancel
          </button>
          {replaceCount > 0 && (
            <button
              type="button"
              disabled={preserveLinks}
              onClick={() => onChoose(false, policy)}
              className="teul-hover"
              style={buttonStyle(theme, 'primary')}
            >
              Add
            </button>
          )}
          <button
            type="button"
            onClick={() => onChoose(replaceCount > 0, policy)}
            style={buttonStyle(theme, replaceCount > 0 ? 'secondary' : 'primary')}
          >
            {replaceCount > 0 ? 'Replace' : 'Apply'}
          </button>
        </div>
      </div>
    </div>
  );
};

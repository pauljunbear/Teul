import * as React from 'react';
import { themeFor, type as typeScale } from '../lib/theme';
import { useModalAccessibility } from '../lib/useModalAccessibility';
import { X } from './TeulIcons';
import { buttonStyle } from './TeulUI';

interface HelpPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
}

const HELP_SECTIONS = [
  {
    heading: 'Choose a grid',
    text: 'Select a frame in Figma and open a preset in Library. Use columns for vertical guides, rows for horizontal guides or a uniform grid for square cells.',
  },
  {
    heading: 'Check the fit',
    text: 'Margins leave space at the edges. Gutters separate columns or rows. Percentage values adjust to each frame. If the grid is too wide, try fewer columns.',
  },
  {
    heading: 'Apply or save',
    text: 'Apply adds the grid to your selection. New Frame creates a separate frame. Choose Save to reuse a grid or share it as a JSON file from Saved.',
  },
];

export const HelpPanel: React.FC<HelpPanelProps> = ({ isOpen, onClose, isDark }) => {
  const theme = themeFor(isDark);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const dialogRef = useModalAccessibility({
    isOpen,
    onClose,
    initialFocusRef: closeButtonRef,
  });

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px',
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grid-system-guide-title"
        tabIndex={-1}
        style={{
          width: '100%',
          maxWidth: '380px',
          maxHeight: '100%',
          boxSizing: 'border-box',
          backgroundColor: theme.sheetBg,
          boxShadow: theme.sheetShadow,
          borderRadius: '12px',
          padding: '14px 18px 18px',
          color: theme.text,
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2
            id="grid-system-guide-title"
            style={{ margin: 0, fontSize: typeScale.title, fontWeight: 600 }}
          >
            Using grids
          </h2>
          <button
            type="button"
            ref={closeButtonRef}
            aria-label="Close grid system guide"
            onClick={onClose}
            className="teul-hover"
            style={{ ...buttonStyle(theme, 'ghost'), width: '32px', padding: 0 }}
          >
            <X size={16} />
          </button>
        </div>
        <div
          style={{
            overflowY: 'auto',
            display: 'grid',
            gap: '14px',
            fontSize: typeScale.body,
            lineHeight: 1.5,
          }}
        >
          {HELP_SECTIONS.map(({ heading, text }) => (
            <div key={heading}>
              <h3 style={{ margin: 0, fontSize: 'inherit', fontWeight: 600 }}>{heading}</h3>
              <p style={{ margin: '3px 0 0', color: theme.textMuted }}>{text}</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{ ...buttonStyle(theme, 'primary'), alignSelf: 'flex-end' }}
        >
          Done
        </button>
      </div>
    </div>
  );
};

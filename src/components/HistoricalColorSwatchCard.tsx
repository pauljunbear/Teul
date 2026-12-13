import * as React from 'react';
import { getAccessibleTextColor, formatContrastValue } from '../lib/accessibility';
import { type as typeScale } from '../lib/theme';

interface HistoricalColorSwatchCardProps {
  color: {
    name: string;
    hex: string;
  };
  onOpen: () => void;
  markerLabel?: string;
  trailingCount?: number;
  selected?: boolean;
  /** Ring color drawn around a selected tile (the canvas and text tokens). */
  ringColors?: { gap: string; ring: string };
}

/**
 * The WCAG 2.2 statement for the text Teul draws on a swatch: the exact foreground and
 * background pair, with the canonical level name. Shown in the color's detail sheet.
 */
export function swatchTextRating(hex: string): { label: string | null; title: string } {
  const textContrast = getAccessibleTextColor(hex);
  const label = textContrast.rating.level === 'Fail' ? null : textContrast.rating.level;
  return {
    label,
    title: `WCAG 2.2 ${label ?? 'Fail'} for ${textContrast.hex} text on ${hex} (${formatContrastValue(textContrast.contrast, 1)}:1)`,
  };
}

/**
 * Shared rendered-color primitive for Teul's historical browsers: a square tile with the color and its name.
 *
 * The tile derives its text color from the exact pair it renders. Hex, values and the
 * WCAG label of that pair live in the color's detail sheet.
 */
export const HistoricalColorSwatchCard: React.FC<HistoricalColorSwatchCardProps> = ({
  color,
  onOpen,
  markerLabel,
  trailingCount,
  selected = false,
  ringColors,
}) => {
  const textColor = getAccessibleTextColor(color.hex).hex;
  const context = [
    markerLabel,
    trailingCount === undefined
      ? undefined
      : `${trailingCount} ${trailingCount === 1 ? 'pairing' : 'pairings'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${color.name}, ${color.hex}`}
      title={[color.name, color.hex.toUpperCase(), context].filter(Boolean).join(' · ')}
      aria-description={context || undefined}
      aria-current={selected ? 'true' : undefined}
      data-teul-swatch={color.hex}
      className="teul-tile"
      onClick={onOpen}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      style={{
        position: 'relative',
        aspectRatio: '1 / 1',
        minWidth: 0,
        borderRadius: '8px',
        backgroundColor: color.hex,
        color: textColor,
        cursor: 'pointer',
        boxShadow:
          selected && ringColors
            ? `0 0 0 2px ${ringColors.gap}, 0 0 0 4px ${ringColors.ring}`
            : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
        overflow: 'hidden',
      }}
    >
      <span
        style={{
          position: 'absolute',
          left: '7px',
          right: '7px',
          bottom: '6px',
          fontSize: typeScale.meta,
          fontWeight: 500,
          lineHeight: 1.2,
          overflowWrap: 'anywhere',
        }}
      >
        {color.name}
      </span>
    </div>
  );
};

import * as React from 'react';
import { formatContrastValue } from '../lib/accessibility';
import { themeFor } from '../lib/theme';
import type { ColorScaleMode, ColorScaleValidation } from '../lib/colorScale';

interface ScaleValidationItem {
  name: string;
  mode: ColorScaleMode;
  validation: ColorScaleValidation;
}

interface ColorScaleValidationSummaryProps {
  items: ScaleValidationItem[];
  isDark: boolean;
}

export const ColorScaleValidationSummary: React.FC<ColorScaleValidationSummaryProps> = ({
  items,
  isDark,
}) => {
  const structurallyValid = items.every(item => item.validation.valid);
  const contrastChecks = items.flatMap(item =>
    item.validation.contrast.map(check => ({ ...check, mode: item.mode, name: item.name }))
  );
  const passingContrastChecks = contrastChecks.filter(check => check.pass).length;
  const mappedSteps = items.reduce(
    (total, item) => total + item.validation.gamutMappedSteps.length,
    0
  );

  const theme = themeFor(isDark);
  const allPassed = contrastChecks.length === passingContrastChecks;
  return (
    <div role={structurallyValid ? 'status' : 'alert'} style={{ lineHeight: 1.55 }}>
      <strong
        style={{ color: !structurallyValid ? theme.no : allPassed ? theme.ok : theme.warnText }}
      >
        {structurallyValid
          ? `${passingContrastChecks} of ${contrastChecks.length} pairs passed`
          : 'Generation blocked'}
      </strong>
      <div style={{ color: theme.textMuted }}>
        Teul OKLCH v3 · sRGB · {mappedSteps} step{mappedSteps === 1 ? '' : 's'} adjusted to fit sRGB
      </div>
      {!structurallyValid && (
        <ul style={{ margin: '6px 0 0', paddingLeft: '16px', color: theme.no }}>
          {items.flatMap(item =>
            item.validation.issues.map(issue => (
              <li key={`${item.mode}-${item.name}-${issue.code}`}>
                {`${item.name} ${item.mode}: ${issue.message}`}
              </li>
            ))
          )}
        </ul>
      )}

      <details style={{ marginTop: '7px', color: theme.textMuted }}>
        <summary style={{ cursor: 'pointer' }}>All tested pairs</summary>
        <ul style={{ margin: '6px 0 0', paddingLeft: '16px' }}>
          {contrastChecks.map(check => (
            <li
              key={`${check.mode}-${check.name}-${check.foregroundStep}-${check.backgroundStep}`}
              style={{
                color: check.pass ? theme.text : check.required ? theme.no : theme.warnText,
              }}
            >
              {check.name} {check.mode}: step {check.foregroundStep} on {check.backgroundStep},{' '}
              {formatContrastValue(check.ratio)}:1 ({check.minimumRatio}:1{' '}
              {check.required ? 'required' : 'advisory'}) {check.pass ? 'pass' : 'fail'}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
};

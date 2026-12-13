import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessibilityTab } from '../AccessibilityTab';
import { DEFAULT_WORKSPACE_STATE, WorkspaceProvider } from '../../lib/workspaceState';

describe('AccessibilityTab', () => {
  let container: HTMLDivElement;
  let root: Root;

  const selectionButton = () =>
    Array.from(container.querySelectorAll('button')).find(
      button => button.textContent === 'Use selection'
    );

  const readSelection = () => {
    const postMessage = vi.spyOn(parent, 'postMessage').mockImplementation(() => {});
    act(() => selectionButton()!.click());
    const request = postMessage.mock.lastCall?.[0].pluginMessage;
    expect(request).toMatchObject({
      type: 'get-selection-for-accessibility',
      requestId: expect.any(String),
    });
    return request.requestId as string;
  };

  const reply = (pluginMessage: unknown) => {
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { pluginMessage } }));
    });
  };

  const deliverSelection = (
    requestId: string,
    foregroundSource = 'Label',
    foreground = '#123456'
  ) =>
    reply({
      type: 'accessibility-selection-result',
      requestId,
      success: true,
      profile: 'srgb',
      foreground,
      background: '#FEDCBA',
      foregroundSource,
      backgroundSource: 'Card',
    });

  const editColor = (label: string, hex: string) => {
    const input = container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, hex);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
  });

  it('presents APCA as an experimental use-case guide, not a medal rating', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));

    expect(container.textContent).toContain('APCA 0.1.9 perceptual Lc (experimental)');
    expect(container.textContent).toContain('Supplemental beta metric');
    expect(container.textContent).toContain('Preferred body text');
    expect(container.textContent).toContain(
      'APCA 0.1.9 Reference-Table Size at Weight 400 (Barlow)'
    );
    expect(container.textContent).toContain('Lc 75: Minimum Body Text — 18px');
    expect(container.textContent).toContain('Lc 30: Minimum Any text — non-content text only');
    expect(container.textContent).not.toMatch(/Gold|Silver|Bronze/);

    expect(container.querySelector('[data-apca-reference-sample]')).toBeNull();
    expect(container.querySelector('[data-apca-reference-metadata]')).not.toBeNull();
    expect(container.textContent).toContain('Numeric supplemental metadata only');
    expect(container.textContent).toContain('does not render an APCA font-size example');

    const links = Array.from(container.querySelectorAll('a')).map(link => link.href);
    expect(links).toContain('https://git.apcacontrast.com/documentation/WhyAPCA');
    expect(links).toContain('https://git.apcacontrast.com/documentation/APCAeasyIntro');
    expect(links).toContain('https://git.apcacontrast.com/documentation/minimum_compliance');
    expect(links).toContain('https://github.com/Myndex/SAPC-APCA/discussions');
  });

  it('uses sex-specific or qualified CVD prevalence labels', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));

    // Every condition is in the strip at once; each tile names its prevalence.
    const options = Array.from(container.querySelectorAll<HTMLElement>('[data-teul-cvd]')).map(
      tile => tile.title
    );
    expect(options).toHaveLength(8);
    expect(options.find(option => option.startsWith('Normal Vision'))).toContain(
      'no single population-wide percentage'
    );
    expect(options.find(option => option.startsWith('Protanopia'))).toContain('males');
    expect(options.join(' ')).not.toContain('~92% of population');
  });

  it('loads an exact supported text and background pair from the Figma selection', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));
    deliverSelection(readSelection());

    const textInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"]')
    );
    expect(textInputs.map(input => input.value)).toEqual(['#123456', '#FEDCBA']);
    expect(container.textContent).toContain('Label on Card · sRGB document');
    expect(container.textContent).toContain(
      'Manual hex and accepted selection values are evaluated as sRGB.'
    );
  });

  it.each([
    ['Text hex color', '#000000', '#000000', '#FEDCBA'],
    ['Select background color', '#ffffff', '#123456', '#ffffff'],
    ['Swap text and background', '', '#FEDCBA', '#123456'],
    ['Use Blue #2266CC as foreground', '', '#2266CC', '#FEDCBA'],
  ])('drops Figma attribution when editing via %s', (label, hex, text, background) => {
    const postMessage = vi.spyOn(parent, 'postMessage').mockImplementation(() => {});
    act(() =>
      root.render(
        <WorkspaceProvider>
          <AccessibilityTab isDark={false} />
        </WorkspaceProvider>
      )
    );
    reply({
      type: 'workspace-storage-result',
      requestId: postMessage.mock.calls.find(
        call => call[0].pluginMessage.type === 'get-workspace-storage'
      )?.[0].pluginMessage.requestId,
      operation: 'get',
      success: true,
      value: JSON.stringify({
        ...DEFAULT_WORKSPACE_STATE,
        recentColors: [{ name: 'Blue', hex: '#2266CC' }],
      }),
    });
    deliverSelection(readSelection());
    expect(container.textContent).toContain('Label on Card');
    if (hex) editColor(label, hex);
    else
      act(() =>
        container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click()
      );
    expect(container.querySelector('[data-teul-contrast-sample]')?.getAttribute('aria-label')).toBe(
      `Sample: ${text} text on ${background}`
    );
    expect(container.textContent).not.toContain('Label on Card');
  });

  it('keeps a manual edit made while the Figma read is pending', () => {
    vi.useFakeTimers();
    act(() => root.render(<AccessibilityTab isDark={false} />));
    const stale = readSelection();
    editColor('Background hex color', '#222222');
    deliverSelection(stale);
    act(() => vi.advanceTimersByTime(5000));
    expect(container.querySelector('[data-teul-contrast-sample]')?.getAttribute('aria-label')).toBe(
      'Sample: #1a1a1a text on #222222'
    );
    expect(container.textContent).not.toContain('Label on Card');
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(selectionButton()?.disabled).toBe(false);
  });

  it('lets the user retry missing selection replies and ignores the expired read', () => {
    vi.useFakeTimers();
    act(() => root.render(<AccessibilityTab isDark={false} />));
    const first = readSelection();
    act(() => vi.advanceTimersByTime(5000));
    expect(container.querySelector('[role="alert"]')?.textContent).toMatch(/try again/i);
    const retry = readSelection();
    deliverSelection(first);
    expect(container.textContent).toContain('Reading…');
    deliverSelection(retry);
    act(() => vi.advanceTimersByTime(5000));
    expect(container.textContent).toContain('Label on Card');
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('leaves the existing sRGB result unchanged when selection profile preflight fails', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));
    reply({
      type: 'accessibility-selection-result',
      requestId: readSelection(),
      success: false,
      profile: 'display-p3',
      error: 'WCAG 2.2 selection analysis requires an sRGB Figma document.',
    });

    const textInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"]')
    );
    expect(textInputs.map(input => input.value)).toEqual(['#1a1a1a', '#ffffff']);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'requires an sRGB Figma document'
    );
  });

  it('ignores malformed and stale results without consuming the correlated request', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));
    const requestId = readSelection();
    deliverSelection(requestId, 'Malformed', 'not-hex');
    deliverSelection('stale-request', 'Stale');
    expect(container.textContent).toContain('Reading…');
    expect(container.textContent).not.toContain('Malformed on Card');
    expect(container.textContent).not.toContain('Stale on Card');
    deliverSelection(requestId, 'Valid');
    expect(container.textContent).toContain('Valid on Card · sRGB document');
    expect(container.textContent).not.toContain('Reading…');
  });

  it('ignores a valid late result issued by an unmounted checker instance', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));
    const oldRequest = readSelection();
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<AccessibilityTab isDark={false} />));
    deliverSelection(oldRequest, 'Old label');

    const textInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"]')
    );
    expect(textInputs.map(input => input.value)).toEqual(['#1a1a1a', '#ffffff']);
    expect(container.textContent).not.toContain('Old label on Card');
  });

  it('shows one live AA verdict, updates all thresholds on demand and swaps the pair', () => {
    act(() => root.render(<AccessibilityTab isDark />));

    const verdict = container.querySelector('[aria-live="polite"]');
    expect(verdict?.textContent).toContain('Passes AA for body text');
    expect(verdict?.closest('details')).toBeNull();
    expect(container.querySelector('[data-teul-contrast-ratio]')?.textContent).toBe('17.40:1');
    const thresholds = container.querySelector('[data-teul-wcag-result]')!.closest('details')!;
    expect(thresholds.open).toBe(false);
    act(() => thresholds.querySelector('summary')!.click());
    expect(thresholds.open).toBe(true);
    expect(
      Array.from(container.querySelectorAll('[data-teul-wcag-result]')).map(node =>
        node.textContent?.replace(/\s+/g, ' ')
      )
    ).toEqual([
      'PassesBody text, AAneeds 4.5:1',
      'PassesBody text, AAAneeds 7:1',
      'PassesLarge text, AAneeds 3:1',
    ]);

    editColor('Text hex color', '#77');
    expect(verdict?.textContent).toContain('Enter two six-digit hex colors');
    expect(container.querySelector('[data-teul-wcag-result]')).toBeNull();
    editColor('Text hex color', '#777777');
    expect(verdict?.textContent).toContain('Passes AA for large text only');
    expect(thresholds.open).toBe(true);
    editColor('Text hex color', '#999999');
    expect(verdict?.textContent).toContain('Fails AA even for large text');
    expect(
      Array.from(container.querySelectorAll('[data-teul-wcag-result]')).map(node =>
        node.getAttribute('data-teul-wcag-result')
      )
    ).toEqual(['fail', 'fail', 'fail']);

    act(() =>
      container.querySelector<HTMLButtonElement>('[aria-label="Swap text and background"]')?.click()
    );
    const values = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"]')
    ).map(input => input.value);
    expect(values).toEqual(['#ffffff', '#999999']);
  });

  it.each([
    ['#8d9797', '<3.00:1', 'Fails AA even for large text'],
    ['#6f7975', '<4.50:1', 'Passes AA for large text only'],
    ['#535b57', '<7.00:1', 'Passes AA for body text'],
  ])('keeps %s on white visibly below the passing threshold', (hex, ratio, verdict) => {
    act(() => root.render(<AccessibilityTab isDark={false} />));
    editColor('Text hex color', hex);
    expect(container.querySelector('[data-teul-contrast-ratio]')?.textContent).toBe(ratio);
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain(verdict);
  });

  it('shows the pair under every vision condition and the severity for anomalies', () => {
    act(() => root.render(<AccessibilityTab isDark={false} />));
    const tiles = container.querySelectorAll<HTMLButtonElement>('[data-teul-cvd]');
    expect(tiles).toHaveLength(8);
    const simulation = tiles[0].closest('details')!;
    expect(simulation.open).toBe(false);
    act(() => simulation.querySelector('summary')!.click());
    expect(simulation.open).toBe(true);
    expect(container.querySelector('[aria-label="Adjust severity level"]')).toBeNull();
    act(() => container.querySelector<HTMLButtonElement>('[data-teul-cvd="protanomaly"]')?.click());
    expect(
      container.querySelector('[data-teul-cvd="protanomaly"]')?.getAttribute('aria-pressed')
    ).toBe('true');
    expect(container.querySelector('[aria-label="Adjust severity level"]')).not.toBeNull();
    expect(container.querySelector('[data-teul-cvd-description]')?.textContent).toContain(
      'Protanomaly'
    );
    // The Test colors tool keeps add and remove.
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Add test color"]')?.click());
    expect(container.querySelectorAll('input[aria-label^="Test color"]')).toHaveLength(6);
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Remove color 1"]')?.click());
    expect(container.querySelectorAll('input[aria-label^="Test color"]')).toHaveLength(5);
  });
});

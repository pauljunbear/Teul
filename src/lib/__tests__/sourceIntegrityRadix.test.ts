import { describe, expect, it } from 'vitest';
import * as upstreamRadixColors from '@radix-ui/colors';
import wada from '../../colors.json';
import werner from '../../wernerColors.json';
import { generateColorScale } from '../colorScale';
import { hexToRgb, rgbToOklab } from '../utils';
import { matchRadixFamily, neutralFamilies, radixColors } from '../radixColors';

const RADIX_UI_COLORS_3_0_0_SOLID_SCALE_SHA256 =
  'a63e3f6691c21bbfbe362efdc22db78daf04b3536aa753874fc7ec55f95c097e';

async function sha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);

  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function getBundledScalePayload() {
  return Object.keys(radixColors)
    .sort()
    .map(name => ({
      name,
      light: Object.values(radixColors[name as keyof typeof radixColors].light),
      dark: Object.values(radixColors[name as keyof typeof radixColors].dark),
    }));
}

describe('bundled Radix source integrity', () => {
  it('preserves 31 complete light and dark solid-color families', () => {
    const families = Object.values(radixColors);

    expect(families).toHaveLength(31);

    for (const family of families) {
      expect(Object.keys(family.light), `${family.name} light`).toEqual(
        Array.from({ length: 12 }, (_, index) => String(index + 1))
      );
      expect(Object.keys(family.dark), `${family.name} dark`).toEqual(
        Array.from({ length: 12 }, (_, index) => String(index + 1))
      );

      for (const hex of [...Object.values(family.light), ...Object.values(family.dark)]) {
        expect(hex, family.name).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it('exactly matches the reviewed @radix-ui/colors 3.0.0 solid-scale payload', async () => {
    expect(await sha256(getBundledScalePayload())).toBe(RADIX_UI_COLORS_3_0_0_SOLID_SCALE_SHA256);
  });

  it('matches all 744 sRGB solid values in the installed @radix-ui/colors source package', () => {
    const upstream = upstreamRadixColors as unknown as Record<string, Record<string, string>>;
    let comparedValues = 0;

    for (const [familyName, family] of Object.entries(radixColors)) {
      for (const mode of ['light', 'dark'] as const) {
        const upstreamExport = upstream[mode === 'light' ? familyName : `${familyName}Dark`];
        expect(upstreamExport, `${familyName} ${mode} export`).toBeDefined();

        for (let step = 1; step <= 12; step += 1) {
          expect(
            family[mode][step as keyof typeof family.light],
            `${familyName} ${mode} step ${step}`
          ).toBe(upstreamExport[`${familyName}${step}`]);
          comparedValues += 1;
        }
      }
    }

    expect(comparedValues).toBe(31 * 2 * 12);
  });

  it('keeps the historical source in Teul step 9 in both modes', () => {
    for (const color of [...wada, ...werner]) {
      for (const mode of ['light', 'dark'] as const) {
        const scale = generateColorScale(color.hex, mode, color.name);
        expect(scale.steps[8].hex.toLowerCase(), color.name).toBe(color.hex.toLowerCase());
      }
    }
  });

  it('maps every Wada and Werner input to a nearest published accent step', () => {
    const upstream = upstreamRadixColors as unknown as Record<string, Record<string, string>>;
    const lab = (hex: string) => {
      const { r, g, b } = hexToRgb(hex);
      return rgbToOklab(r, g, b);
    };
    const neutral = new Set<string>(neutralFamilies);
    const candidates = Object.keys(radixColors)
      .filter(name => !neutral.has(name))
      .flatMap(name => [name, name + 'Dark'].flatMap(key => Object.values(upstream[key]).map(lab)));
    expect(candidates).toHaveLength(25 * 24);
    expect(wada).toHaveLength(159);
    expect(werner).toHaveLength(110);
    const combinations = new Map<number, string[]>();
    for (const color of [...wada, ...werner]) {
      const match = matchRadixFamily(color.hex);
      const name = match.family.name;
      const key = match.matchedMode === 'dark' ? name + 'Dark' : name;
      expect(neutral.has(name)).toBe(false);
      expect(match.matchedHex).toBe(upstream[key][name + match.matchedStep]);
      const target = lab(color.hex);
      const distance = (step: ReturnType<typeof lab>) =>
        Math.sqrt((target.L - step.L) ** 2 + (target.a - step.a) ** 2 + (target.b - step.b) ** 2);
      const minimum = Math.min(...candidates.map(distance));
      expect(distance(lab(match.matchedHex)), color.name).toBeCloseTo(minimum, 12);
      expect(match.deltaEOK, color.name).toBeCloseTo(minimum, 12);
      if ('combinations' in color)
        for (const id of color.combinations) {
          combinations.set(id, [...(combinations.get(id) ?? []), name]);
        }
    }
    expect(combinations.size).toBe(348);
    expect(
      [...combinations.values()].filter(names => new Set(names).size < names.length)
    ).toHaveLength(33);
  });
});

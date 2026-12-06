export type ColorSystemApplicationBlueprintV2ErrorCode =
  | 'INVALID_APPLICATION_INPUT'
  | 'ORPHAN_APPLICATION_REFERENCE'
  | 'MISSING_PRODUCT_GRAPHICS_JOB'
  | 'MISSING_PRODUCT_SEMANTIC_ROLE'
  | 'MISSING_NON_COLOR_CUE'
  | 'INVALID_DATA_VISUALIZATION_POLICY'
  | 'INVALID_TYPOGRAPHY_SPECIMEN'
  | 'APPLICATION_BLUEPRINT_INTEGRITY';

export class ColorSystemApplicationBlueprintV2Error extends Error {
  constructor(
    readonly code: ColorSystemApplicationBlueprintV2ErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'ColorSystemApplicationBlueprintV2Error';
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Derive the nearby legend from normalized marks and their existing paints, without copying color values. */
export function buildColorSystemVisualizationLegendV2<Paint>(
  marks: unknown,
  paints: readonly { order: number; paint: Paint }[]
): { order: number; label: string; paint: Paint }[] {
  if (!Array.isArray(marks) || marks.length === 0 || paints.length !== marks.length) {
    throw new ColorSystemApplicationBlueprintV2Error(
      'INVALID_DATA_VISUALIZATION_POLICY',
      'Chart legend requires marks and a paint for every mark.'
    );
  }
  const byOrder = new Map<number, Paint>();
  for (const binding of paints) {
    if (
      !Number.isInteger(binding.order) ||
      binding.order < 1 ||
      binding.order > marks.length ||
      byOrder.has(binding.order) ||
      binding.paint == null
    ) {
      throw new ColorSystemApplicationBlueprintV2Error(
        'INVALID_DATA_VISUALIZATION_POLICY',
        'Chart legend paint orders must match the marks exactly.'
      );
    }
    byOrder.set(binding.order, binding.paint);
  }
  return marks.map((mark: unknown, index: number) => {
    if (
      !isObject(mark) ||
      mark.order !== index + 1 ||
      typeof mark.label !== 'string' ||
      !mark.label.trim()
    ) {
      throw new ColorSystemApplicationBlueprintV2Error(
        'INVALID_DATA_VISUALIZATION_POLICY',
        'Chart legend requires contiguous mark order and labels.'
      );
    }
    return { order: index + 1, label: mark.label, paint: byOrder.get(index + 1)! };
  });
}

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  ml: 20,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const screenPadding = spacing.md;
/** Between sections on the tab screens. */
export const sectionGap = spacing.ml;

export type SpacingKey = keyof typeof spacing;

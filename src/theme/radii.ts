export const radii = {
  none: 0,
  xs: 8, // 40–44 px thumbnails
  sm: 10, // 48 px thumbnails
  md: 12, // tiles, compact buttons
  card: 16, // inputs, buttons, 140 px covers
  lg: 20, // 160 px covers, library tiles, album art, mini bar
  xl: 24, // player artwork, panels, state cards
  xxl: 28, // hero cards, sheets
  pill: 999, // filter chips and circular controls only
  artwork: 12,
  sheet: 28,
} as const;

export type RadiusKey = keyof typeof radii;

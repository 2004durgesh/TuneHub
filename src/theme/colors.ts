// Night Raga: one fixed dark palette on both platforms. Artwork colours tint only the player,
// the mini bar and the page glows (see ./atmosphere).
export const palette = {
  background: '#0D0D10',
  chrome: '#121216', // tab bar, sheets
  surface: '#16161B', // grouped panels
  surfaceElevated: '#1A1A20', // tiles, inline cards, skeleton base
  surfaceHigh: '#1E1E25', // search field, banners
  surfaceHighest: '#272730', // tonal buttons
  border: '#3A3A45',
  borderStrong: '#5A5A66',

  text: '#F4F1EA',
  textSecondary: '#B9B5AD',
  textTertiary: '#8A877F', // only on background … surfaceHigh (4.6:1 there)

  accent: '#FFB648',
  onAccent: '#2B1800',
  accentContainer: '#3A2A10',
  onAccentContainer: '#FFD9A1',

  like: '#FF5C93',
  likeContainer: '#2C111C',
  onLikeContainer: '#E8C9D3',
  success: '#7FD4A8', // downloaded
  successContainer: '#10291F',
  onSuccessContainer: '#BFE6D2',
  warmContainer: '#2A2110',
  onWarmContainer: '#F0DDB8',
  error: '#FF7C70',
  errorContainer: '#3B1714',
  onErrorContainer: '#FFDAD4',
  errorSurface: '#22100F',
  onErrorSurface: '#FFB4AB',
  paper: '#F4F1EA', // play buttons in the player and mini bar
} as const;

export const colors = {
  ...palette,
  overlay: 'rgba(0,0,0,0.6)',
  scrim: 'rgba(0,0,0,0.4)',
  glass: 'rgba(13,13,16,0.45)',
  panelGlass: 'rgba(13,13,16,0.38)',
  hairline: 'rgba(255,255,255,0.06)',
  pill: 'rgba(255,255,255,0.06)',
  pillSelected: 'rgba(255,255,255,0.16)',
  iconFill: 'rgba(255,255,255,0.07)',
  track: 'rgba(255,255,255,0.24)',
  trackBuffered: 'rgba(255,255,255,0.42)',
  shimmer: 'rgba(255,246,230,0.06)',
  transparent: 'transparent',
} as const;

export type ColorKey = keyof typeof colors;

// Skia and Reanimated colour interpolation take these strings directly.
export const hexColors = palette;

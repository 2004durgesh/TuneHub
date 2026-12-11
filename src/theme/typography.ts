import type { TextStyle } from 'react-native';

import { fonts } from './fonts';

// No fontWeight: each weight is its own family (Android ignores weight on custom families).
export const typography = {
  screenTitle: { fontFamily: fonts.displayBold, fontSize: 34, lineHeight: 40, letterSpacing: -1.1 },
  heroTitle: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -1,
  },
  playerTitle: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.8,
  },
  stateTitle: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, letterSpacing: -0.6 },
  lyric: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 31, letterSpacing: -0.4 },
  sectionHeader: {
    fontFamily: fonts.displayBold,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  wordmark: { fontFamily: fonts.displayBold, fontSize: 15, lineHeight: 18, letterSpacing: -0.2 },
  button: { fontFamily: fonts.extraBold, fontSize: 16, lineHeight: 20 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  bodySmall: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  metadata: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: fonts.extraBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
} satisfies Record<string, TextStyle>;

/** Times, counts and percentages, so they don't jitter while they tick. */
export const tabularNums: TextStyle = { fontVariant: ['tabular-nums'] };

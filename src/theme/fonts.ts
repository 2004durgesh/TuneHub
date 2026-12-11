// Loaded at launch by the root layout (expo-font). Each key is the family name text styles use,
// and matches the file's PostScript name.
export const fontAssets = {
  'BricolageGrotesque-Bold': require('../../assets/fonts/BricolageGrotesque-Bold.ttf'),
  'BricolageGrotesque-ExtraBold': require('../../assets/fonts/BricolageGrotesque-ExtraBold.ttf'),
  'Figtree-Regular': require('../../assets/fonts/Figtree-Regular.ttf'),
  'Figtree-SemiBold': require('../../assets/fonts/Figtree-SemiBold.ttf'),
  'Figtree-Bold': require('../../assets/fonts/Figtree-Bold.ttf'),
  'Figtree-ExtraBold': require('../../assets/fonts/Figtree-ExtraBold.ttf'),
} as const;

export const fonts = {
  displayBold: 'BricolageGrotesque-Bold',
  displayExtraBold: 'BricolageGrotesque-ExtraBold',
  regular: 'Figtree-Regular',
  semiBold: 'Figtree-SemiBold',
  bold: 'Figtree-Bold',
  extraBold: 'Figtree-ExtraBold',
} as const satisfies Record<string, keyof typeof fontAssets>;

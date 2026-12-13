import type { ConfigContext, ExpoConfig } from 'expo/config';

// Expo transpiles only this file; Node (≥ 22.18) strips the types of a required .ts file itself.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { palette } = require('./src/theme/colors.ts') as typeof import('./src/theme/colors');

// app.json stays the static base (scripts/sync-versions.js writes the version into it); the native
// dark theme takes its colours from the Night Raga palette.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'tunehub',
  slug: config.slug ?? 'tunehub',
  userInterfaceStyle: 'dark',
  backgroundColor: palette.background,
  primaryColor: palette.accent,
  plugins: config.plugins?.map((plugin) =>
    Array.isArray(plugin) && plugin[0] === 'expo-splash-screen'
      ? [plugin[0], { ...plugin[1], backgroundColor: palette.background }]
      : plugin,
  ),
});

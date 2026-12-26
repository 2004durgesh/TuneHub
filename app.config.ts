import type { ConfigContext, ExpoConfig } from 'expo/config';

// Expo transpiles only this file; Node (≥ 22.18) strips the types of a required .ts file itself.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { palette } = require('./src/theme/colors.ts') as typeof import('./src/theme/colors');

type Plugin = NonNullable<ExpoConfig['plugins']>[number];

const launchAnimation: Plugin = [
  './plugins/withLaunchAnimation',
  {
    background: palette.background,
    rest: palette.border,
    waveStart: palette.onAccentContainer,
    waveEnd: palette.accent,
  },
];

// app.json stays the static base (scripts/sync-versions.js writes the version into it); the native
// dark theme takes its colours from the Night Raga palette.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'tunehub',
  slug: config.slug ?? 'tunehub',
  userInterfaceStyle: 'dark',
  backgroundColor: palette.background,
  primaryColor: palette.accent,
  android: {
    ...config.android,
    adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: palette.background },
  },
  plugins: [
    ...(config.plugins ?? []).map((plugin): Plugin =>
      Array.isArray(plugin) && plugin[0] === 'expo-splash-screen'
        ? [plugin[0], { ...plugin[1], backgroundColor: palette.background }]
        : plugin,
    ),
    launchAnimation,
  ],
});

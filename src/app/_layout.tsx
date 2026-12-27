import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { NowPlaying } from '@/components/now-playing/NowPlaying';
import { AlertHost } from '@/components/native/alert/Alert';
import { Toast } from '@/components/Toast';
import { UpdateAvailableSheet } from '@/components/UpdateAvailableSheet';
import { UpdateToast } from '@/components/UpdateToast';
import { useDownloadsBridge } from '@/hooks/useDownloads';
import { useListenTogetherBridge } from '@/hooks/useListenTogether';
import { useOtaUpdates } from '@/hooks/useOtaUpdates';
import { useFinishLaunchAnimation } from '@/modules/launch-animation/launchAnimation';
import { usePlayerBridge } from '@/hooks/usePlayer';
import { PerfTour, PerfWindows, perfScreenLayout } from '@/perf/perfHarness';
import { queryClient } from '@/services/query/client';
import { colors, fontAssets, fonts } from '@/theme';

const NAV_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.chrome,
    text: colors.text,
    border: colors.border,
    primary: colors.accent,
    notification: colors.accent,
  },
};

// Screens with a solid native header (the hero screens keep theirs transparent).
const OPAQUE_HEADER = {
  headerShown: true,
  headerStyle: { backgroundColor: colors.background },
} as const;
const TRANSPARENT_HEADER = { headerShown: true, headerTransparent: true } as const;

export default function RootLayout() {
  usePlayerBridge();
  useDownloadsBridge();
  useOtaUpdates();
  useListenTogetherBridge();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const ready = fontsLoaded || fontError != null;

  // The native launch animation covers the app until it's ready (fonts are local files: a few ms).
  useFinishLaunchAnimation(ready);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider value={NAV_THEME}>
          <StatusBar style="light" />
          <Stack
            screenLayout={perfScreenLayout}
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              headerBackButtonDisplayMode: 'minimal',
              headerTitleAlign: 'center',
              headerTintColor: colors.text,
              headerTitleStyle: { fontFamily: fonts.displayBold, fontSize: 20 },
              headerShadowVisible: false,
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="album/[id]" options={TRANSPARENT_HEADER} />
            <Stack.Screen name="artist/[id]" options={TRANSPARENT_HEADER} />
            <Stack.Screen name="artist/[id]/songs" options={OPAQUE_HEADER} />
            <Stack.Screen name="playlist/[id]" options={TRANSPARENT_HEADER} />
            <Stack.Screen name="playlist-detail/[id]" options={TRANSPARENT_HEADER} />
            <Stack.Screen name="liked-songs" />
            <Stack.Screen name="history" />
            <Stack.Screen name="playlists" options={OPAQUE_HEADER} />
            <Stack.Screen name="downloads" options={{ ...OPAQUE_HEADER, title: 'Downloads' }} />
            <Stack.Screen name="settings/index" options={{ ...OPAQUE_HEADER, title: 'Settings' }} />
            <Stack.Screen name="settings/playback" options={OPAQUE_HEADER} />
            <Stack.Screen name="settings/about" options={OPAQUE_HEADER} />
            <Stack.Screen name="join" options={{ animation: 'none' }} />
            <Stack.Screen name="lab" options={{ animation: 'none', headerShown: false }} />
          </Stack>
          {/* Mini player and full player as one morphing surface above every screen. */}
          <NowPlaying />
          <Toast />
          <AlertHost />
          <UpdateToast />
          <UpdateAvailableSheet />
          <PerfWindows />
          <PerfTour />
        </ThemeProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}

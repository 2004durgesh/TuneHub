import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { colors } from '@/theme';

// iOS: native tabs turn on automatic content insets for each tab's first scroll view, which
// doubled the top gap — the screens pad for the safe area themselves (useSafeAreaInsets,
// useMiniPlayerInset). Android keeps its default (the bottom inset under the tab bar).
const MANUAL_INSETS = Platform.OS === 'ios';

export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={colors.chrome}
      tintColor={colors.accent}
      iconColor={{ default: colors.textSecondary, selected: colors.onAccentContainer }}
      indicatorColor={colors.accentContainer}
      rippleColor={colors.accentContainer}
      labelStyle={{
        default: { color: colors.textSecondary },
        selected: { color: colors.text },
      }}
      activityEnabled
    >
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
          md={{ default: 'home', selected: 'home' }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="search" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="library" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'books.vertical', selected: 'books.vertical.fill' }}
          md={{ default: 'library_music', selected: 'library_music' }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

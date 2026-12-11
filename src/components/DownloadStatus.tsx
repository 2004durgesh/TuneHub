import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { ProgressRing } from '@/components/native/progress/ProgressRing';
import { colors, typography } from '@/theme';
import type { Download } from '@/types';

/** The mint "downloaded" badge. */
export function DownloadedBadge({ size = 18 }: { size?: number }) {
  return (
    <View
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}
      accessible
      accessibilityLabel="Downloaded"
    >
      <AppIcon name="check" size={size * 0.66} color={colors.background} />
    </View>
  );
}

type Props = { download: Download; onRetry: () => void };

/** A song's download state at the end of its row. */
export function DownloadStatus({ download, onRetry }: Props) {
  switch (download.status) {
    case 'completed':
      return <DownloadedBadge />;
    case 'downloading':
      return (
        <ProgressRing
          progress={download.progress}
          accessibilityLabel={`${Math.round(download.progress * 100)}% downloaded`}
        />
      );
    case 'queued':
      return <Text style={styles.waiting}>Waiting</Text>;
    case 'failed':
      return (
        <ThemedIconButton
          icon="retry"
          label="Retry download"
          onPress={onRetry}
          size={44}
          color={colors.error}
        />
      );
  }
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success },
  waiting: { ...typography.caption, color: colors.textTertiary },
});

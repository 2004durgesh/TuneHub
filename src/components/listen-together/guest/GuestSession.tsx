import { Host, Slider } from '@expo/ui';
import { StyleSheet, Text, View } from 'react-native';

import { Artwork } from '@/components/Artwork';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { hostOwner, leaveSession, playHereInstead } from '@/services/listen-together';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import { colors, radii, spacing, tabularNums, typography } from '@/theme';

import { Avatar } from '../shared/Avatar';
import { SessionRow } from '../shared/SessionRow';
import { SyncChip } from '../shared/SyncChip';
import { sessionStyles } from '../shared/sessionStyles';
import { signedMs } from '../shared/signedMs';

const MAX_OFFSET_MS = 300;

const othersLabel = (listeners: number) => {
  const others = listeners - 1;
  return others <= 0 ? 'Just you here' : others === 1 ? '1 other here' : `${others} others here`;
};

/** Following a host: what's playing and how in sync, the delay offset, take over, leave */
export function GuestSession() {
  const hostDevice = useSessionStore((s) => s.hostName);
  const host = hostOwner(hostDevice);
  const drift = useSessionStore((s) => s.driftMs);
  const listeners = useSessionStore((s) => s.listeners);
  const song = usePlayerStore((s) => s.currentSong);
  const offset = useSettingsStore((s) => s.syncOffsetMs);
  const setOffset = useSettingsStore((s) => s.setSyncOffsetMs);

  return (
    <View>
      <View style={styles.header}>
        <Avatar name={host} tone="accent" />
        <View style={styles.headerText}>
          <Text style={sessionStyles.title} numberOfLines={1}>
            Listening with {host}
          </Text>
          <Text style={[sessionStyles.subtitle, styles.noGap]} numberOfLines={1}>
            {hostDevice ? `${hostDevice} · ${othersLabel(listeners)}` : othersLabel(listeners)}
          </Text>
        </View>
      </View>

      {song && (
        <View style={[sessionStyles.card, styles.gapTop]}>
          <SessionRow
            leading={<Artwork uri={song.artworkSmall} size={44} borderRadius={radii.xs} />}
            title={song.title}
            subtitle={song.artistName}
            trailing={<SyncChip driftMs={drift} />}
          />
        </View>
      )}

      <View style={[sessionStyles.card, styles.gapTop, styles.offset]}>
        <View style={styles.offsetHeader}>
          <Text style={styles.offsetTitle}>Sync offset</Text>
          <Text style={[styles.offsetValue, tabularNums]}>{signedMs(offset)}</Text>
        </View>
        <Text style={sessionStyles.subtitle}>
          On Bluetooth and hearing it late? Slide right until it lines up.
        </Text>
        <Host
          matchContents={{ vertical: true }}
          style={styles.slider}
          colorScheme="dark"
          seedColor={colors.accent}
        >
          <Slider
            value={offset}
            onValueChange={(value) => setOffset(Math.round(value / 10) * 10)}
            min={-MAX_OFFSET_MS}
            max={MAX_OFFSET_MS}
          />
        </Host>
        <View style={styles.scale}>
          <Text style={styles.scaleText}>{signedMs(-MAX_OFFSET_MS)}</Text>
          <Text style={styles.scaleText}>0</Text>
          <Text style={styles.scaleText}>{signedMs(MAX_OFFSET_MS)}</Text>
        </View>
      </View>

      <View style={[sessionStyles.row, styles.buttons]}>
        <View style={styles.playHere}>
          <ThemedButton
            label="Play here instead"
            icon="playHere"
            variant="tonal"
            fill
            onPress={() => void playHereInstead()}
          />
        </View>
        <ThemedButton
          label="Leave"
          icon="leave"
          variant="destructive"
          onPress={() => void leaveSession()}
        />
      </View>
      <Text style={sessionStyles.caption}>
        Long-press any song and pick Request to send it to {host}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  noGap: {
    marginTop: 0,
  },
  gapTop: {
    marginTop: spacing.md,
  },
  offset: {
    padding: spacing.md,
    gap: spacing.xxs,
  },
  offsetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  offsetTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  offsetValue: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
  slider: {
    marginTop: spacing.xs,
  },
  scale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scaleText: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  buttons: {
    marginTop: spacing.lg,
  },
  playHere: {
    flex: 1,
  },
});

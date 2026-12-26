import { Share, StyleSheet, Text, Pressable, View } from 'react-native';
import type { ColorValue } from 'react-native';
import { useRouter } from 'expo-router';
import type { Song } from '@/types';
import { Artwork } from '@/components/Artwork';
import { AppIcon } from '@/components/app-icon';
import type { IconName } from '@/components/app-icon';
import { SheetModal } from '@/components/native/sheet/SheetModal';
import { downloadSong, removeDownload, useDownload } from '@/hooks/useDownloads';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useIsSessionGuest } from '@/hooks/useListenTogether';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { requestSong } from '@/services/listen-together';
import { addToUpNext, playNext } from '@/services/player';
import { showToast } from '@/components/Toast';
import { useSessionStore } from '@/store';
import { colors, radii, spacing, typography } from '@/theme';

type Props = {
  song: Song | null;
  onClose: () => void;
  onAddToPlaylist?: () => void;
};

type ActionRowProps = {
  icon: IconName;
  label: string;
  subtitle?: string;
  onPress: () => void;
  iconColor?: ColorValue;
  labelColor?: ColorValue;
};

function ActionRow({
  icon,
  label,
  subtitle,
  onPress,
  iconColor = colors.text,
  labelColor = colors.text,
}: ActionRowProps) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.surfaceHigh }}
      style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <AppIcon name={icon} size={20} color={iconColor} />
      {subtitle ? (
        <View style={styles.actionText}>
          <Text style={[styles.actionLabel, { color: labelColor }]}>{label}</Text>
          <Text style={styles.actionSubtitle}>{subtitle}</Text>
        </View>
      ) : (
        <Text style={[styles.actionLabel, { color: labelColor }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SongActionSheet({ song, onClose, onAddToPlaylist }: Props) {
  const router = useRouter();
  const { toggleLike, isLiked } = useLikedSongs();
  const download = useDownload(song?.id);

  const currentSongId = useCurrentSongId();
  const liked = song != null ? isLiked(song.id) : false;
  const canQueue = song != null && currentSongId != null && currentSongId !== song.id;
  // A Listen Together guest asks the host instead
  const isGuest = useIsSessionGuest();
  const host = useSessionStore((s) => s.hostName) ?? 'The host';

  function handlePlayNow() {
    if (song == null) return;
    void playSongs([song], 0);
    onClose();
  }

  function handlePlayNext() {
    if (song == null) return;
    void playNext(song).then(() => showToast(`${song.title} plays next`));
    onClose();
  }

  function handleRequest() {
    if (song == null) return;
    void requestSong(song).then(() => showToast(`Requested ${song.title}`));
    onClose();
  }

  function handleAddToQueue() {
    if (song == null) return;
    void addToUpNext(song).then(() => showToast(`Added ${song.title} to the queue`));
    onClose();
  }

  function handleAddToPlaylist() {
    // Dismiss this sheet first, then open the next one AFTER it finishes
    // animating out — React Native can't present a second Modal while the
    // first is still dismissing.
    onClose();
    setTimeout(() => onAddToPlaylist?.(), 350);
  }

  function handleToggleLike() {
    if (song == null) return;
    toggleLike(song);
    onClose();
  }

  function handleDownload() {
    if (song == null) return;
    downloadSong(song);
    onClose();
  }

  function handleRemoveDownload() {
    if (song == null) return;
    removeDownload(song.id);
    onClose();
  }

  function handleGoToAlbum() {
    if (song?.albumId == null) return;
    router.push(`/album/${song.albumId}`);
    onClose();
  }

  function handleGoToArtist() {
    if (!song?.artistId) return;
    router.push(`/artist/${song.artistId}`);
    onClose();
  }

  async function handleShare() {
    if (song == null) return;
    await Share.share({ message: `${song.title} - ${song.artistName}` });
    onClose();
  }

  return (
    <SheetModal visible={song != null} onClose={onClose}>
      {song != null && (
        <View>
          <View style={styles.songHeader}>
            <Artwork uri={song.artworkSmall} size={48} borderRadius={radii.sm} />
            <View style={styles.songText}>
              <Text style={styles.songTitle} numberOfLines={1}>
                {song.title}
              </Text>
              <Text style={styles.songArtist} numberOfLines={1}>
                {song.artistName}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          {isGuest ? (
            <ActionRow
              icon="request"
              label="Request"
              subtitle={`${host} decides when it plays`}
              iconColor={colors.accent}
              onPress={handleRequest}
            />
          ) : (
            <>
              <ActionRow icon="play" label="Play Now" onPress={handlePlayNow} />
              {canQueue && (
                <>
                  <ActionRow icon="playNext" label="Play Next" onPress={handlePlayNext} />
                  <ActionRow icon="addToQueue" label="Add to Queue" onPress={handleAddToQueue} />
                </>
              )}
            </>
          )}
          <ActionRow icon="playlistAdd" label="Add to Playlist" onPress={handleAddToPlaylist} />
          {download?.status === 'completed' ? (
            <ActionRow icon="trash" label="Remove Download" onPress={handleRemoveDownload} />
          ) : download?.status === 'queued' || download?.status === 'downloading' ? (
            <ActionRow
              icon="close"
              label={
                download.status === 'queued'
                  ? 'Cancel Download'
                  : `Cancel Download · ${Math.round(download.progress * 100)}%`
              }
              onPress={handleRemoveDownload}
            />
          ) : (
            <ActionRow icon="download" label="Download" onPress={handleDownload} />
          )}
          <ActionRow
            icon={liked ? 'heartFill' : 'heart'}
            label={liked ? 'Unlike' : 'Like'}
            onPress={handleToggleLike}
            iconColor={liked ? colors.like : colors.text}
            labelColor={liked ? colors.like : colors.text}
          />
          {song.albumId != null && (
            <ActionRow icon="album" label="Go to Album" onPress={handleGoToAlbum} />
          )}
          {/* Songs saved before ids round-tripped through the player have none. */}
          {song.artistId !== '' && (
            <ActionRow icon="artist" label="Go to Artist" onPress={handleGoToArtist} />
          )}
          <ActionRow icon="share" label="Share" onPress={handleShare} />
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  songHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  songText: {
    flex: 1,
    gap: spacing.xxs,
  },
  songTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  songArtist: {
    ...typography.metadata,
    color: colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.surfaceHighest,
    marginBottom: spacing.xxs,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  actionText: {
    flex: 1,
    gap: 2,
  },
  actionSubtitle: {
    ...typography.metadata,
    color: colors.textSecondary,
  },
  actionLabel: {
    ...typography.body,
    color: colors.text,
  },
});

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Artwork } from '@/components/Artwork';
import { DownloadAllButton } from '@/components/DownloadAllButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { AtmosphereGlow } from '@/components/ui/AtmosphereGlow';
import { useArtworkColors } from '@/hooks/useArtworkColors';
import { useDownloadCounts } from '@/hooks/useDownloads';
import { useOnline } from '@/hooks/useOnline';
import { colors, radii, screenPadding, spacing, typography, withAlpha } from '@/theme';
import type { DownloadCollectionInfo, Song } from '@/types';
import { CollectionStatusStrip } from './CollectionStatusStrip';

export const HERO_ART_SIZE = 224;

type Props = {
  topInset: number;
  artworkUrl: string;
  title: string;
  /** Artist line; a link when `onSubtitlePress` is set. */
  subtitle?: string | null;
  onSubtitlePress?: () => void;
  /** e.g. "Album · 2013 · Hindi · 12 songs · 51 min" (collectionMeta). */
  meta?: string;
  description?: string | null;
  songs: Song[];
  /** Download all; leave out for lists that can't be saved as a collection. */
  collection?: DownloadCollectionInfo;
  onAddAll?: () => void;
  onPlay: () => void;
  onShuffle: () => void;
  /** Extra controls after the add / download buttons. */
  actions?: ReactNode;
};

/** The hero shared by albums, playlists, liked songs and history. */
export function CollectionHeader({
  topInset,
  artworkUrl,
  title,
  subtitle,
  onSubtitlePress,
  meta,
  description,
  songs,
  collection,
  onAddAll,
  onPlay,
  onShuffle,
  actions,
}: Props) {
  const palette = useArtworkColors(artworkUrl || undefined);
  const online = useOnline();
  const { completed } = useDownloadCounts(songs.map((s) => s.id));
  // Offline, Play and Shuffle only reach downloaded songs.
  const canPlay = songs.length > 0 && (online || completed > 0);
  const shadow = withAlpha(palette?.background ?? '#000000', palette ? 0.55 : 0.45);

  return (
    <View style={[styles.header, { paddingTop: topInset + spacing.xxl + spacing.sm }]}>
      <AtmosphereGlow palette={palette} />
      <View
        style={[styles.art, { boxShadow: `0 24px 64px ${shadow}` }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Artwork uri={artworkUrl} size={HERO_ART_SIZE} borderRadius={radii.lg} />
      </View>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      {subtitle != null &&
        subtitle !== '' &&
        (onSubtitlePress ? (
          <Pressable onPress={onSubtitlePress} accessibilityRole="link" hitSlop={6}>
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </Pressable>
        ) : (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ))}
      {description != null && description !== '' && (
        <Text style={styles.description} numberOfLines={2}>
          {description}
        </Text>
      )}
      {meta != null && meta !== '' && <Text style={styles.meta}>{meta}</Text>}

      <View style={styles.actions}>
        {onAddAll != null && songs.length > 0 && (
          <ThemedIconButton
            icon="playlistAdd"
            label="Add all to playlist"
            onPress={onAddAll}
            variant="outlined"
            size={44}
            iconSize={20}
          />
        )}
        {collection != null && <DownloadAllButton collection={collection} songs={songs} />}
        {actions}
        <View style={styles.spacer} />
        <ThemedIconButton
          icon="shuffle"
          label="Shuffle"
          onPress={onShuffle}
          variant="tonal"
          size={48}
          iconSize={20}
          disabled={!canPlay}
        />
        <ThemedIconButton
          icon="play"
          label="Play"
          onPress={onPlay}
          variant="accent"
          size={60}
          iconSize={28}
          disabled={!canPlay}
        />
      </View>

      <CollectionStatusStrip songIds={songs.map((s) => s.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: screenPadding,
    paddingBottom: spacing.sm,
  },
  art: {
    alignSelf: 'center',
    borderRadius: radii.lg,
    marginBottom: spacing.ml,
  },
  title: {
    ...typography.heroTitle,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodyStrong,
    fontSize: 15,
    color: colors.text,
    marginTop: spacing.xxs,
  },
  description: {
    ...typography.metadata,
    color: colors.textSecondary,
    marginTop: spacing.xxs,
  },
  meta: {
    ...typography.metadata,
    color: colors.textSecondary,
    marginTop: spacing.xxs,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  spacer: { flex: 1 },
});

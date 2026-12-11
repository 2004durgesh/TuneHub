import { Host } from '@expo/ui';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { Playlist } from 'react-native-nitro-player';

import { AppIcon } from '@/components/app-icon';
import { PlaylistNameSheet, promptPlaylistName } from '@/components/collection/PlaylistNameSheet';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { ThemedList, ThemedListItem } from '@/components/native/list/ThemedList';
import { EmptyState } from '@/components/states/EmptyState';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { createPlaylist, getAllPlaylists } from '@/services/player/playerQueue';
import { colors } from '@/theme';

const songCount = (count: number) => `${count} ${count === 1 ? 'song' : 'songs'}`;

/** Your playlists. Delete lives on each playlist's ⋯ menu. */
export default function PlaylistsScreen() {
  const miniPlayerInset = useMiniPlayerInset();
  const router = useRouter();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [creating, setCreating] = useState(false);

  const refresh = () => setPlaylists(getAllPlaylists());
  useFocusEffect(useCallback(() => setPlaylists(getAllPlaylists()), []));

  const create = (name: string) => void createPlaylist(name).then(refresh);
  const handleCreate = () => {
    if (!promptPlaylistName('New playlist', '', create)) setCreating(true);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Your playlists',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerRight: () => (
            <ThemedIconButton icon="add" label="New playlist" onPress={handleCreate} size={44} />
          ),
        }}
      />

      {playlists.length === 0 ? (
        <EmptyState
          title="No playlists yet"
          subtitle="Make one here, or add a song from its ⋮ menu."
          action={{ label: 'New playlist', onPress: handleCreate }}
          invite
        />
      ) : (
        <Host style={[styles.listHost, { marginBottom: miniPlayerInset }]} colorScheme="dark">
          <ThemedList>
            {playlists.map((playlist) => (
              <ThemedListItem
                key={playlist.id}
                onPress={() => router.push(`/playlist-detail/${playlist.id}`)}
                leading={<AppIcon name="queue" size={20} color={colors.accent} />}
                trailing={<AppIcon name="chevronRight" size={16} color={colors.textTertiary} />}
                supportingText={songCount(playlist.tracks.length)}
              >
                {playlist.name}
              </ThemedListItem>
            ))}
          </ThemedList>
        </Host>
      )}

      <PlaylistNameSheet
        visible={creating}
        title="New playlist"
        confirmLabel="Create"
        onConfirm={create}
        onClose={() => setCreating(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  listHost: { flex: 1, backgroundColor: colors.background },
});

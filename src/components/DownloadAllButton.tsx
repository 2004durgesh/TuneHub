import type { StyleProp, ViewStyle } from 'react-native';

import { showAlert } from '@/components/native/alert/Alert';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import {
  cancelCollectionDownloads,
  downloadCollection,
  removeCollectionDownloads,
  useDownloadCounts,
  useHasDownloadCollection,
} from '@/hooks/useDownloads';
import { colors } from '@/theme';
import type { DownloadCollectionInfo, Song } from '@/types';

type Props = {
  collection: DownloadCollectionInfo;
  songs: Song[];
  style?: StyleProp<ViewStyle>;
};

/**
 * Download all → stop while it runs → remove once done. Progress shows in the header's strip
 * (CollectionStatusStrip), so the button itself stays a plain native icon button.
 */
export function DownloadAllButton({ collection, songs, style }: Props) {
  const ids = songs.map((s) => s.id);
  const { completed, active } = useDownloadCounts(ids);
  const saved = useHasDownloadCollection(collection.id);
  const total = songs.length;
  if (total === 0) return null;

  const downloading = saved && active > 0;
  const done = saved && completed === total;

  function handlePress() {
    if (downloading) {
      showAlert('Stop Downloading?', 'Songs that already finished stay on this device.', [
        { text: 'Keep Downloading', style: 'cancel' },
        {
          text: 'Stop',
          style: 'destructive',
          onPress: () => cancelCollectionDownloads(collection.id),
        },
      ]);
    } else if (done) {
      showAlert(
        'Remove Downloads?',
        `${collection.title} will be removed from this device. Songs you downloaded on their own stay.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () => removeCollectionDownloads(collection.id),
          },
        ],
      );
    } else {
      downloadCollection(collection, songs);
    }
  }

  if (downloading) {
    return (
      <ThemedIconButton
        icon="stop"
        label={`Stop downloading, ${completed} of ${total} done`}
        onPress={handlePress}
        variant="tonal"
        size={44}
        iconSize={16}
        color={colors.accent}
        style={style}
      />
    );
  }

  return (
    <ThemedIconButton
      icon={done ? 'downloaded' : 'download'}
      label={done ? 'Remove downloads' : 'Download all'}
      onPress={handlePress}
      variant="outlined"
      size={44}
      iconSize={20}
      color={done ? colors.success : colors.text}
      style={style}
    />
  );
}

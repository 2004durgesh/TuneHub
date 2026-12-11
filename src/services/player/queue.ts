import { useEffect, useState } from 'react';
import { TrackPlayer, useActualQueue } from 'react-native-nitro-player';
import type { Song } from '@/types';
import { trackToSong } from './trackAdapter';

/**
 * The live playback queue as domain Songs. `fromYou` counts the play-next / up-next songs, which
 * sit right after the current one.
 */
export function useQueue(): {
  queue: Song[];
  fromYou: number;
  refreshQueue: () => void;
  isLoading: boolean;
} {
  const { queue, refreshQueue, isLoading } = useActualQueue();
  const [fromYou, setFromYou] = useState(0);

  useEffect(() => {
    let live = true;
    void Promise.all([TrackPlayer.getPlayNextQueue(), TrackPlayer.getUpNextQueue()])
      .then(([playNext, upNext]) => {
        if (live) setFromYou(playNext.length + upNext.length);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [queue]);

  return { queue: queue.map(trackToSong), fromYou, refreshQueue, isLoading };
}

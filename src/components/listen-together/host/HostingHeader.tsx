import { Text, View } from 'react-native';

import { usePlayerStore, useSessionStore } from '@/store';

import { sessionStyles } from '../shared/sessionStyles';

const listeningLabel = (count: number) => (count === 1 ? '1 listening' : `${count} listening`);

/** The hosting view's title, pinned above what scrolls: what plays, how many listen, who waits */
export function HostingHeader() {
  const peers = useSessionStore((s) => s.peers);
  const song = usePlayerStore((s) => s.currentSong?.title);
  const listening = peers.filter((peer) => peer.status === 'listening').length;
  const waiting = peers.length - listening;
  const subtitle = [song, listeningLabel(listening), waiting > 0 && `${waiting} waiting`]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={sessionStyles.pinned}>
      <Text style={sessionStyles.title}>You&apos;re hosting</Text>
      <Text style={sessionStyles.subtitle}>{subtitle}</Text>
    </View>
  );
}

import { useEffect } from 'react';
import { Share, View } from 'react-native';

import { SheetModal } from '@/components/native/sheet/SheetModal';
import { inviteLink, startNearby, stopNearby } from '@/services/listen-together';
import { useSessionStore, useSettingsStore } from '@/store';
import { spacing } from '@/theme';

import { GuestSession } from './GuestSession';
import { HostingSession } from './HostingSession';
import { IdleSession } from './IdleSession';
import { JoiningSession } from './JoiningSession';

type Props = { visible: boolean; onClose: () => void };

// The share sheet can't present over this one: close it, then share once it has animated away
const SHEET_CLOSE_MS = 350;

/** Listen Together: start, join or run a session of phones playing in sync on the Wi-Fi */
export function ListenTogetherSheet({ visible, onClose }: Props) {
  const role = useSessionStore((s) => s.role);
  const invite = useSessionStore((s) => s.invite);
  const markUsed = useSettingsStore((s) => s.markListenTogetherUsed);

  // Looks for nearby sessions while open; the first open makes this device visible too (and is
  // when iOS asks for local network access)
  useEffect(() => {
    if (!visible) return;
    markUsed();
    void startNearby();
    return () => {
      void stopNearby();
    };
  }, [visible, markUsed]);

  const shareInvite = () => {
    if (!invite) return;
    onClose();
    setTimeout(() => {
      void Share.share({ message: `Listen with me on TuneHub: ${inviteLink(invite)}` });
    }, SHEET_CLOSE_MS);
  };

  return (
    <SheetModal visible={visible} onClose={onClose}>
      <View style={{ paddingBottom: spacing.md }}>
        {role === 'hosting' ? (
          <HostingSession onShareInvite={shareInvite} />
        ) : role === 'guest' ? (
          <GuestSession />
        ) : role === 'joining' || role === 'pending' ? (
          <JoiningSession />
        ) : (
          <IdleSession />
        )}
      </View>
    </SheetModal>
  );
}

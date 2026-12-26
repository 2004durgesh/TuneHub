import { useEffect, useState } from 'react';
import { ScrollView, Share, useWindowDimensions, View } from 'react-native';

import { SheetModal } from '@/components/native/sheet/SheetModal';
import {
  getRecentSession,
  inviteLink,
  joinCode,
  startNearby,
  stopNearby,
  type RecentSession,
} from '@/services/listen-together';
import { useSessionStore, useSettingsStore } from '@/store';
import { spacing } from '@/theme';

import { AskingSession } from './AskingSession';
import { GuestSession } from './GuestSession';
import { HostingSession } from './HostingSession';
import { IdleSession } from './IdleSession';
import { JoinWithCode } from './JoinWithCode';
import { sessionStyles } from './sessionStyles';

type Props = { visible: boolean; onClose: () => void };

// The share sheet can't present over this one: close it, then share once it has animated away
const SHEET_CLOSE_MS = 350;

/** Listen Together: start, join or run a session of phones playing in sync on the Wi-Fi */
export function ListenTogetherSheet({ visible, onClose }: Props) {
  const role = useSessionStore((s) => s.role);
  const invite = useSessionStore((s) => s.invite);
  const markUsed = useSettingsStore((s) => s.markListenTogetherUsed);
  const { height } = useWindowDimensions();
  const [view, setView] = useState<'main' | 'code'>('main');
  const [recent, setRecent] = useState<RecentSession | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setView('main');
      setRecent(getRecentSession());
    }
  }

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
    const code = joinCode(invite);
    onClose();
    setTimeout(() => {
      void Share.share({
        message: `Listen with me on TuneHub${code ? ` (code ${code})` : ''}: ${inviteLink(invite)}`,
      });
    }, SHEET_CLOSE_MS);
  };

  const content =
    role === 'hosting' ? (
      <HostingSession onShareInvite={shareInvite} />
    ) : role === 'guest' ? (
      <GuestSession />
    ) : role === 'joining' || role === 'pending' ? (
      <AskingSession />
    ) : view === 'code' ? (
      <JoinWithCode onBack={() => setView('main')} onJoined={() => setView('main')} />
    ) : (
      <IdleSession recent={recent} onJoinWithCode={() => setView('code')} />
    );

  return (
    <SheetModal visible={visible} onClose={onClose}>
      <ScrollView
        style={{ maxHeight: height * 0.85 }}
        contentContainerStyle={[sessionStyles.sheet, { paddingBottom: spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View>{content}</View>
      </ScrollView>
    </SheetModal>
  );
}

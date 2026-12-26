import { useEffect, useState } from 'react';
import { ScrollView, Share, useWindowDimensions, View } from 'react-native';

import { SheetModal } from '@/components/native/sheet/SheetModal';
import { showAlert } from '@/components/native/alert/Alert';
import {
  getRecentSession,
  inviteLink,
  joinCode,
  joinSession,
  scanForInvite,
  startNearby,
  stopNearby,
  type RecentSession,
} from '@/services/listen-together';
import { useSessionStore, useSettingsStore } from '@/store';
import { spacing } from '@/theme';

import { AskingSession } from './AskingSession';
import { GuestSession } from './GuestSession';
import { HostingHeader } from './HostingHeader';
import { HostingSession } from './HostingSession';
import { IdleSession } from './IdleSession';
import { JoinWithCode } from './JoinWithCode';
import { sessionStyles } from './sessionStyles';

type Props = { visible: boolean; onClose: () => void };

// The share sheet can't present over this one: close it, then share once it has animated away
const SHEET_CLOSE_MS = 350;
// Of the window: the sheet's handle and the system bars take the rest
const MAX_HEIGHT = 0.82;
// The hosting view's pinned title and subtitle, which the scrolling part makes room for
const PINNED_HEADER = 64;

/** Listen Together: start, join or run a session of phones playing in sync on the Wi-Fi */
export function ListenTogetherSheet({ visible, onClose }: Props) {
  const role = useSessionStore((s) => s.role);
  const invite = useSessionStore((s) => s.invite);
  const markUsed = useSettingsStore((s) => s.markListenTogetherUsed);
  const { height } = useWindowDimensions();
  const [view, setView] = useState<'main' | 'code'>('main');
  const [recent, setRecent] = useState<RecentSession | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  // A new sheet each time it opens: iOS keeps the height it last measured, and closing with the
  // keyboard up (Join with code) measured the squeezed content, so it reopened collapsed
  const [opening, setOpening] = useState(0);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setRecent(getRecentSession());
      setOpening((count) => count + 1);
    }
  }

  // Back to the main view once closed: changing what the sheet shows as it opens left iOS sizing
  // it from the half-swapped content (a collapsed sheet, just its handle)
  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(() => setView('main'), SHEET_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible]);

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
        title: `Join my TuneHub session${code ? ` · ${code}` : ''}`,
        message: `Join my TuneHub session${code ? ` · ${code}` : ''}\n${inviteLink(invite)}`,
      });
    }, SHEET_CLOSE_MS);
  };

  const scanCode = () => {
    void scanForInvite()
      .then((result) => {
        if (result === 'cancelled') return;
        if (result === 'other') {
          showAlert('Not a TuneHub code', 'Scan the code on the host’s Listen Together screen.');
          return;
        }
        setView('main');
        void joinSession(result);
      })
      .catch((error: unknown) => {
        const denied = error instanceof Error && error.message.includes('camera');
        showAlert(
          denied ? 'Camera is off for TuneHub' : 'Can’t scan here',
          denied
            ? 'Allow camera access for TuneHub in Settings, or type the code instead.'
            : 'Point your Camera app at the code, or type the code instead.',
        );
      });
  };

  const content =
    role === 'hosting' ? (
      <HostingSession onShareInvite={shareInvite} />
    ) : role === 'guest' ? (
      <GuestSession />
    ) : role === 'joining' || role === 'pending' ? (
      <AskingSession />
    ) : view === 'code' ? (
      <JoinWithCode onScanCode={scanCode} onJoined={() => setView('main')} />
    ) : (
      <IdleSession
        recent={recent}
        onJoinWithCode={() => setView('code')}
        onScanCode={scanCode}
        onMoved={onClose}
      />
    );

  return (
    <SheetModal key={opening} visible={visible} onClose={onClose}>
      {role === 'hosting' && <HostingHeader />}
      <ScrollView
        style={{ maxHeight: height * MAX_HEIGHT - (role === 'hosting' ? PINNED_HEADER : 0) }}
        contentContainerStyle={[sessionStyles.sheet, { paddingBottom: spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View>{content}</View>
      </ScrollView>
    </SheetModal>
  );
}

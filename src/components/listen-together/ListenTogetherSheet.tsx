import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, Share, useWindowDimensions, View } from 'react-native';

import { SheetModal } from '@/components/native/sheet/SheetModal';
import { showAlert } from '@/components/native/alert/Alert';
import {
  getRecentSession,
  inviteLink,
  joinCode,
  joinSession,
  ownLanAddress,
  ownerName,
  scanForInvite,
  startHosting,
  startHotspot,
  startNearby,
  stopHotspot,
  stopNearby,
  type RecentSession,
} from '@/services/listen-together';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import { colors, spacing } from '@/theme';
import type { SessionInvite } from '@/types';

import { AskingSession } from './join/AskingSession';
import { GuestSession } from './guest/GuestSession';
import { HostingHeader } from './host/HostingHeader';
import { HostingSession } from './host/HostingSession';
import { HotspotView } from './hotspot/HotspotView';
import { IdleSession } from './idle/IdleSession';
import { JoinWithCode } from './join/JoinWithCode';
import { LocalNetworkOff } from './problems/LocalNetworkOff';
import { NoWifi } from './hotspot/NoWifi';
import { PersonalHotspot } from './hotspot/PersonalHotspot';
import { sessionStyles } from './shared/sessionStyles';
import { VersionMismatch } from './problems/VersionMismatch';

type Props = { visible: boolean; onClose: () => void };

function hostWhatPlays() {
  void startHosting(usePlayerStore.getState().currentSong);
}

// The share sheet can't present over this one: close it, then share once it has animated away
const SHEET_CLOSE_MS = 350;
// Of the window: the sheet's handle and the system bars take the rest
const MAX_HEIGHT = 0.82;
// The hosting view's pinned title and subtitle, which the scrolling part makes room for
const PINNED_HEADER = 64;
// iOS's scanner card, in the app's colours (Google's scanner on Android draws its own)
const SCAN_COLORS = {
  accent: colors.accent,
  onAccent: colors.onAccent,
  surface: colors.surfaceHigh,
  text: colors.text,
  textSecondary: colors.textSecondary,
};

/** Listen Together: start, join or run a session of phones playing in sync on the Wi-Fi */
export function ListenTogetherSheet({ visible, onClose }: Props) {
  const role = useSessionStore((s) => s.role);
  const invite = useSessionStore((s) => s.invite);
  const markUsed = useSettingsStore((s) => s.markListenTogetherUsed);
  const { height } = useWindowDimensions();
  const [view, setView] = useState<'main' | 'code' | 'personalHotspot'>('main');
  const ended = useSessionStore((s) => s.ended);
  const clearEnded = useSessionStore((s) => s.clearEnded);
  const localNetworkDenied = useSessionStore((s) => s.localNetworkDenied);
  const router = useRouter();
  const onLan = useSessionStore((s) => s.onLan);
  const hotspot = useSessionStore((s) => s.hotspot);
  const setOnLan = useSessionStore((s) => s.setOnLan);
  const setHotspot = useSessionStore((s) => s.setHotspot);
  // A code being tried: when it finds no session, the sheet goes back to it with why
  const [codeAttempt, setCodeAttempt] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [failedCode, setFailedCode] = useState<{ ended: unknown; code: string } | null>(null);
  if (codeAttempt && ended && ended !== failedCode?.ended) {
    if (ended.reason === 'unreachable' || ended.reason === 'lost') {
      setFailedCode({ ended, code: codeAttempt });
      setCodeError(
        `No session found for ${codeAttempt}. Check the code, and that you’re on the same Wi-Fi as the host.`,
      );
      setView('code');
    }
    setCodeAttempt(null);
  }
  if (codeAttempt && role === 'guest') setCodeAttempt(null);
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
  // Leaving (or taking the session over) changes it while the sheet is open
  const [recentRole, setRecentRole] = useState(role);
  if (role !== recentRole) {
    setRecentRole(role);
    setRecent(getRecentSession());
  }

  // Back to the main view once closed: changing what the sheet shows as it opens left iOS sizing
  // it from the half-swapped content (a collapsed sheet, just its handle)
  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(() => {
      setView('main');
      clearEnded();
    }, SHEET_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible, clearEnded]);

  // Looks for nearby sessions while open; the first open makes this device visible too (and is
  // when iOS asks for local network access)
  useEffect(() => {
    if (!visible) return;
    markUsed();
    void startNearby();
    void ownLanAddress().then((address) => setOnLan(address !== null));
    return () => {
      void stopNearby();
    };
  }, [visible, markUsed, setOnLan]);

  const joinWithCode = (invite: SessionInvite, code: string) => {
    setCodeAttempt(code);
    setCodeError(null);
    setView('main');
    void joinSession(invite);
  };

  const makeHotspot = () => {
    if (Platform.OS === 'ios') {
      setView('personalHotspot');
      return;
    }
    void startHotspot()
      .then((made) => {
        setHotspot(made);
        setOnLan(true);
      })
      .catch((error: unknown) => {
        const denied = error instanceof Error && error.message.includes('permission');
        showAlert(
          'Couldn’t make a hotspot',
          denied
            ? 'Allow Nearby devices for TuneHub in Settings, then try again.'
            : 'Your phone didn’t start one. Turn on its hotspot in Settings, then come back.',
        );
      });
  };

  const turnOffHotspot = () => {
    void stopHotspot();
    setHotspot(null);
    void ownLanAddress().then((address) => setOnLan(address !== null));
  };

  const startSession = () => {
    setView('main');
    hostWhatPlays();
  };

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
    void scanForInvite(SCAN_COLORS)
      .then((result) => {
        if (result === 'cancelled') return;
        if (result === 'typeCode') {
          setView('code');
          return;
        }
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

  // Settings › About checks for a newer release; the player collapses as it opens
  const checkForUpdates = () => {
    onClose();
    setTimeout(() => router.push('/settings/about'), SHEET_CLOSE_MS);
  };

  const content =
    role === 'hosting' ? (
      <HostingSession onShareInvite={shareInvite} />
    ) : role === 'guest' ? (
      <GuestSession />
    ) : role === 'joining' || role === 'pending' ? (
      <AskingSession />
    ) : ended?.reason === 'version' ? (
      <VersionMismatch
        host={ended.hostName ? ownerName(ended.hostName) : 'The host'}
        onCheckUpdates={checkForUpdates}
        onDismiss={onClose}
      />
    ) : localNetworkDenied ? (
      <LocalNetworkOff onDismiss={onClose} />
    ) : view === 'code' ? (
      <JoinWithCode
        key={failedCode?.code ?? 'new'}
        onScanCode={scanCode}
        onJoin={joinWithCode}
        initialCode={failedCode?.code}
        initialError={codeError}
      />
    ) : view === 'personalHotspot' ? (
      <PersonalHotspot onStart={startSession} />
    ) : hotspot ? (
      <HotspotView hotspot={hotspot} onStart={startSession} onTurnOff={turnOffHotspot} />
    ) : onLan === false ? (
      <NoWifi onHotspot={makeHotspot} />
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

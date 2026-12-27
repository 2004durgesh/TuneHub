import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Share, useWindowDimensions, View } from 'react-native';

import { showAlert } from '@/components/native/alert/Alert';
import { afterSheetCloses } from '@/components/native/sheet/afterSheetCloses';
import { SheetModal } from '@/components/native/sheet/SheetModal';
import {
  canMakeHotspot,
  hostOwner,
  inviteLink,
  joinCode,
  joinSession,
  ownLanAddress,
  scanForInvite,
  startHosting,
  startHotspot,
  startNearby,
  stopHotspot,
  stopNearby,
  type ScanColors,
} from '@/services/listen-together';
import { useSessionStore, useSettingsStore } from '@/store';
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

// Of the window: the sheet's handle and the system bars take the rest
const MAX_HEIGHT = 0.82;
const SCAN_COLORS: ScanColors = {
  accent: colors.accent,
  onAccent: colors.onAccent,
  surface: colors.surfaceHigh,
  text: colors.text,
  textSecondary: colors.textSecondary,
};

function checkOnLan() {
  void ownLanAddress().then((address) => useSessionStore.getState().setOnLan(address !== null));
}

/** Listen Together: start, join or run a session of phones playing in sync on the Wi-Fi */
export function ListenTogetherSheet({ visible, onClose }: Props) {
  const role = useSessionStore((s) => s.role);
  const invite = useSessionStore((s) => s.invite);
  const ended = useSessionStore((s) => s.ended);
  const clearEnded = useSessionStore((s) => s.clearEnded);
  const localNetworkDenied = useSessionStore((s) => s.localNetworkDenied);
  const onLan = useSessionStore((s) => s.onLan);
  const hotspot = useSessionStore((s) => s.hotspot);
  const setOnLan = useSessionStore((s) => s.setOnLan);
  const setHotspot = useSessionStore((s) => s.setHotspot);
  const markUsed = useSettingsStore((s) => s.markListenTogetherUsed);
  const router = useRouter();
  const { height } = useWindowDimensions();
  const [view, setView] = useState<'main' | 'code' | 'personalHotspot'>('main');
  const [pinnedHeight, setPinnedHeight] = useState(0);

  // A code that found no session: the sheet goes back to it with why
  const [failedCode, setFailedCode] = useState<string | null>(null);

  // A new sheet each time it opens: iOS keeps the height it last measured, and closing with the
  // keyboard up (Join with code) measured the squeezed content, so it reopened collapsed
  const [opening, setOpening] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpening((count) => count + 1);
  }

  // Back to the main view once closed: changing what the sheet shows as it opens left iOS sizing
  // it from the half-swapped content (a collapsed sheet, just its handle)
  useEffect(() => {
    if (visible) return;
    return afterSheetCloses(() => {
      setView('main');
      setFailedCode(null);
      clearEnded();
    });
  }, [visible, clearEnded]);

  // Looks for nearby sessions while open; the first open makes this device visible too (and is
  // when iOS asks for local network access)
  useEffect(() => {
    if (!visible) return;
    markUsed();
    void startNearby();
    checkOnLan();
    return () => {
      void stopNearby();
    };
  }, [visible, markUsed]);

  const joinWithCode = (codeInvite: SessionInvite) => {
    const code = joinCode(codeInvite);
    setFailedCode(null);
    setView('main');
    void joinSession(codeInvite).then((outcome) => {
      if (outcome !== 'unreachable') return;
      setFailedCode(code);
      setView('code');
    });
  };

  const makeHotspot = () => {
    if (!canMakeHotspot) {
      setView('personalHotspot');
      return;
    }
    void startHotspot().then((result) => {
      if (typeof result === 'object') {
        setHotspot(result);
        setOnLan(true);
        return;
      }
      showAlert(
        'Couldn’t make a hotspot',
        result === 'denied'
          ? 'Allow Nearby devices for TuneHub in Settings, then try again.'
          : 'Your phone didn’t start one. Turn on its hotspot in Settings, then come back.',
      );
    });
  };

  const turnOffHotspot = () => {
    void stopHotspot();
    setHotspot(null);
    checkOnLan();
  };

  const startSession = () => {
    setView('main');
    void startHosting();
  };

  const shareInvite = () => {
    if (!invite) return;
    const code = joinCode(invite);
    const title = `Join my TuneHub session${code ? ` · ${code}` : ''}`;
    onClose();
    afterSheetCloses(() => void Share.share({ title, message: `${title}\n${inviteLink(invite)}` }));
  };

  const scanCode = () => {
    void scanForInvite(SCAN_COLORS).then((result) => {
      switch (result) {
        case 'cancelled':
          return;
        case 'typeCode':
          setView('code');
          return;
        case 'other':
          showAlert('Not a TuneHub code', 'Scan the code on the host’s Listen Together screen.');
          return;
        case 'cameraDenied':
          showAlert(
            'Camera is off for TuneHub',
            'Allow camera access for TuneHub in Settings, or type the code instead.',
          );
          return;
        case 'unavailable':
          showAlert(
            'Can’t scan here',
            'Point your Camera app at the code, or type the code instead.',
          );
          return;
        default:
          setView('main');
          void joinSession(result);
      }
    });
  };

  // Settings › About checks for a newer release; the player collapses as it opens
  const checkForUpdates = () => {
    onClose();
    afterSheetCloses(() => router.push('/settings/about'));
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
        host={hostOwner(ended.hostName)}
        onCheckUpdates={checkForUpdates}
        onDismiss={onClose}
      />
    ) : localNetworkDenied ? (
      <LocalNetworkOff onDismiss={onClose} />
    ) : view === 'code' ? (
      <JoinWithCode
        onScanCode={scanCode}
        onJoin={joinWithCode}
        initialCode={failedCode ?? undefined}
        initialError={
          failedCode &&
          `No session found for ${failedCode}. Check the code, and that you’re on the same Wi-Fi as the host.`
        }
      />
    ) : view === 'personalHotspot' ? (
      <PersonalHotspot onStart={startSession} />
    ) : hotspot ? (
      <HotspotView hotspot={hotspot} onStart={startSession} onTurnOff={turnOffHotspot} />
    ) : onLan === false ? (
      <NoWifi onHotspot={makeHotspot} />
    ) : (
      <IdleSession onJoinWithCode={() => setView('code')} onScanCode={scanCode} onMoved={onClose} />
    );

  return (
    <SheetModal key={opening} visible={visible} onClose={onClose}>
      {role === 'hosting' && (
        <View onLayout={(event) => setPinnedHeight(event.nativeEvent.layout.height)}>
          <HostingHeader />
        </View>
      )}
      <ScrollView
        style={{ maxHeight: height * MAX_HEIGHT - (role === 'hosting' ? pinnedHeight : 0) }}
        contentContainerStyle={[sessionStyles.sheet, { paddingBottom: spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View>{content}</View>
      </ScrollView>
    </SheetModal>
  );
}

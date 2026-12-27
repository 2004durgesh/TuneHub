import { useEffect } from 'react';
import { AppState } from 'react-native';
import { showToast } from '@/components/Toast';
import {
  acceptRequest,
  allowGuest,
  defaultDeviceName,
  getRecentSession,
  hostOwner,
  joinSession,
  listenTogetherAvailable,
  resetListenTogether,
  setVisible,
  subscribeSession,
  updateSessionConfig,
} from '@/services/listen-together';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import type { SessionEndReason, SessionEvent } from '@/types';

/**
 * Feeds Listen Together's events into `sessionStore` (and its toasts), keeps the session service's
 * config in step with the settings, and advertises this device while the app is open. Mount once,
 * in the root layout.
 */
export function useListenTogetherBridge() {
  useEffect(() => {
    if (!listenTogetherAvailable) return;
    const unsubscribe = subscribeSession(applySessionEvent);
    const stopConfig = syncConfig();
    let stopPresence = () => {};
    let mounted = true;
    void resetListenTogether().then(() => {
      if (mounted) stopPresence = keepPresence();
    });
    return () => {
      mounted = false;
      unsubscribe();
      stopConfig();
      stopPresence();
    };
  }, []);
}

const deviceNameOf = (setting: string | null) => setting ?? defaultDeviceName();

/** This device's name as others see it */
export function useDeviceName() {
  return deviceNameOf(useSettingsStore((s) => s.deviceName));
}

/** True while this device follows a host: its own transport controls are off */
export function useIsSessionGuest() {
  return useSessionStore((s) => s.role === 'guest');
}

/** In a session, hosting or joining one */
export function useInSession() {
  return useSessionStore((s) => s.role !== 'idle');
}

/** The session this device is in, as the mini bar says it; null outside one */
export function useSessionLabel(): string | null {
  return useSessionStore((s) => {
    if (s.role === 'hosting') {
      const listening = s.peers.filter((peer) => peer.status === 'listening').length;
      return `Hosting · ${listening} listening`;
    }
    if (s.role === 'guest') return `Listening with ${hostOwner(s.hostName)}`;
    return null;
  });
}

/** Whom the host's phone belongs to, joining or listening ("Riya" for "Riya's iPhone") */
export function useHostOwner(): string {
  return hostOwner(useSessionStore((s) => s.hostName));
}

/** The song the player shows: as a guest getting the host's copy of the next one, that one */
export function useShownSong() {
  const fetching = useSessionStore((s) => s.fetching?.song ?? null);
  const current = usePlayerStore((s) => s.currentSong);
  return fetching ?? current;
}

/** As a guest getting the host's copy of a song, how much has come (0–1); null otherwise */
export function useFetchProgress() {
  return useSessionStore((s) => s.fetching?.fraction ?? null);
}

function syncConfig() {
  const apply = () => {
    const settings = useSettingsStore.getState();
    updateSessionConfig({
      deviceName: deviceNameOf(settings.deviceName),
      syncOffsetMs: settings.syncOffsetMs,
      autoAccept: settings.autoAcceptRequests,
      inviteOnly: useSessionStore.getState().inviteOnly,
    });
  };
  apply();
  const stopSettings = useSettingsStore.subscribe(apply);
  const stopSession = useSessionStore.subscribe((state, prev) => {
    if (state.inviteOnly !== prev.inviteOnly) apply();
  });
  return () => {
    stopSettings();
    stopSession();
  };
}

// Visible once Listen Together was opened (so iOS asks for local network access in context), while
// the app is in the foreground and the setting is on. A session keeps its own advertisement.
function keepPresence() {
  let visible = false;
  const update = () => {
    const { listenTogetherUsed, visibleNearby } = useSettingsStore.getState();
    const next =
      listenTogetherUsed &&
      visibleNearby &&
      AppState.currentState === 'active' &&
      useSessionStore.getState().role === 'idle';
    if (next === visible) return;
    visible = next;
    void setVisible(next).catch(() => {});
  };
  update();
  const appState = AppState.addEventListener('change', update);
  const stopSettings = useSettingsStore.subscribe(update);
  const stopSession = useSessionStore.subscribe((state, prev) => {
    if (state.role !== prev.role) update();
  });
  return () => {
    appState.remove();
    stopSettings();
    stopSession();
  };
}

// `host` is whom the phone belongs to ("Riya")
const ENDED_COPY: Record<SessionEndReason, (host: string) => string> = {
  'host-ended': (host) => `${host} ended the session`,
  lost: (host) => `Lost connection to ${host}’s phone`,
  version: () => 'Update TuneHub on both phones to listen together',
  denied: (host) => `${host} didn't let you in`,
  unreachable: (host) => `Couldn't reach ${host}. Are you on the same Wi-Fi?`,
};

function applySessionEvent(event: SessionEvent) {
  const store = useSessionStore.getState();
  switch (event.type) {
    case 'hosting':
      store.setRole('hosting');
      store.setInvite(event.invite);
      return;
    case 'joining':
      store.setRole('joining', event.hostName);
      store.setListeners(event.listeners ?? 0);
      return;
    case 'pending':
      store.setRole('pending', event.hostName);
      return;
    case 'joined':
      store.setRole('guest', event.hostName);
      if (event.back) showToast(`Back with ${hostOwner(event.hostName)}`);
      else if (!event.moved) showToast(`Listening with ${hostOwner(event.hostName)}`);
      return;
    case 'left':
      store.setRole('idle');
      return;
    case 'ended':
      store.setEnded(event.reason, event.hostName);
      showToast(
        ENDED_COPY[event.reason](hostOwner(event.hostName)),
        event.reason === 'lost' ? { label: 'Rejoin', onPress: rejoin } : undefined,
      );
      return;
    case 'peer': {
      const known = store.peers.find((peer) => peer.peerId === event.peer.peerId);
      store.upsertPeer(event.peer);
      if (!known && event.peer.status === 'pending') {
        showToast(`${event.peer.name} wants to join`, {
          label: 'Allow',
          onPress: () => void allowGuest(event.peer.peerId),
        });
      } else if (event.peer.status === 'listening' && known?.status !== 'listening') {
        showToast(`${event.peer.name} joined`);
      }
      return;
    }
    case 'peerLeft':
      store.removePeer(event.peerId);
      return;
    case 'request': {
      const { request } = event;
      if (event.accepted) {
        showToast(`Added ${request.song.title} for ${request.from}`);
        return;
      }
      store.addRequest(request);
      showToast(`${request.from} requested ${request.song.title}`, {
        label: 'Add',
        onPress: () => void acceptRequest(request.id),
      });
      return;
    }
    case 'requestDone':
      store.removeRequest(event.id);
      return;
    case 'nearby':
      store.upsertNearby(event.device);
      return;
    case 'nearbyLost':
      store.removeNearby(event.id);
      return;
    case 'sync':
      store.setDrift(event.driftMs);
      return;
    case 'listeners':
      store.setListeners(event.count);
      return;
    case 'handoff':
      showToast(`Playing ${event.song} from ${event.from}`);
      return;
    case 'fetching':
      store.setFetching(event.song && { song: event.song, fraction: event.fraction });
      return;
    case 'migrated':
      store.setRole('guest', event.hostName);
      showToast(`${hostOwner(event.hostName)} is hosting now`);
      return;
    case 'tookOver':
      showToast(event.hosting ? 'You’re hosting now' : 'Playing here now');
      return;
    case 'takenOver':
      showToast(`Playing on ${event.by} now`);
      return;
    case 'localNetwork':
      store.setLocalNetworkDenied(event.denied);
      return;
    default:
      return event satisfies never;
  }
}

// The session just lost, with the address and token it saved
function rejoin() {
  const recent = getRecentSession();
  if (recent) void joinSession(recent);
}

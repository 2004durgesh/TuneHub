import { useEffect } from 'react';
import { AppState } from 'react-native';
import { showToast } from '@/components/Toast';
import {
  acceptRequest,
  allowGuest,
  listenTogetherAvailable,
  resetListenTogether,
  setVisible,
  subscribeSession,
  updateSessionConfig,
} from '@/services/listen-together';
import { defaultDeviceName } from '@/services/listen-together/identity';
import { useSessionStore, useSettingsStore } from '@/store';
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
    void resetListenTogether()
      .catch(() => {})
      .then(() => {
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

/** This device's name as others see it */
export function useDeviceName() {
  return useSettingsStore((s) => s.deviceName) ?? defaultDeviceName();
}

/** True while this device follows a host: its own transport controls are off */
export function useIsSessionGuest() {
  return useSessionStore((s) => s.role === 'guest');
}

/** The session this device is in, as the mini bar says it; null outside one */
export function useSessionLabel(): string | null {
  return useSessionStore((s) => {
    if (s.role === 'hosting') {
      const listening = s.peers.filter((peer) => peer.status === 'listening').length;
      return `Hosting · ${listening} listening`;
    }
    if (s.role === 'guest') return `Listening with ${s.hostName ?? 'the host'}`;
    return null;
  });
}

function syncConfig() {
  const apply = () => {
    const settings = useSettingsStore.getState();
    updateSessionConfig({
      deviceName: settings.deviceName ?? defaultDeviceName(),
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

const ENDED_COPY: Record<SessionEndReason, (host: string) => string> = {
  'host-ended': (host) => `${host} ended the session`,
  lost: (host) => `Lost connection to ${host}`,
  version: () => 'Update TuneHub on both phones to listen together',
  denied: (host) => `${host} didn't let you in`,
  unreachable: (host) => `Couldn't reach ${host}. Are you on the same Wi-Fi?`,
};

function applySessionEvent(event: SessionEvent) {
  const store = useSessionStore.getState();
  switch (event.type) {
    case 'hosting':
      store.setRole('hosting', event.invite?.hostName ?? null);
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
      showToast(`Listening with ${event.hostName}`);
      return;
    case 'left':
      store.setRole('idle');
      return;
    case 'ended':
      store.setEnded(event.reason, event.hostName);
      showToast(ENDED_COPY[event.reason](event.hostName ?? 'the host'));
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
    case 'reaction':
      showToast(`${event.from} ${event.emoji}`);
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
  }
}

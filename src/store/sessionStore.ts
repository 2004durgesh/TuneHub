import { create } from 'zustand';
import type {
  FetchingSong,
  Hotspot,
  NearbyDevice,
  SessionEndReason,
  SessionInvite,
  SessionPeer,
  SongRequest,
} from '@/types';

// Listen Together's live state. Pure: useListenTogetherBridge feeds it the session service's events,
// and the sheet what it checks itself (on a LAN, its hotspot) and the host's Invite only switch, which
// the bridge passes on to the service.

export type SessionRole = 'idle' | 'hosting' | 'joining' | 'pending' | 'guest';

type SessionState = {
  role: SessionRole;
  /** Joining or listening: the host's device name, once known */
  hostName: string | null;
  invite: SessionInvite | null;
  /** Hosting: no joins from Nearby, only with the invite's token */
  inviteOnly: boolean;
  peers: SessionPeer[];
  requests: SongRequest[];
  nearby: NearbyDevice[];
  /** As a guest: how far this device is from the host (+ ahead) */
  driftMs: number | null;
  /** As a guest: how many listen to the host, this device included */
  listeners: number;
  fetching: FetchingSong | null;
  ended: { reason: SessionEndReason; hostName: string | null } | null;
  /** On a local network (Wi-Fi or a hotspot) as the sheet last checked; null before it has */
  onLan: boolean | null;
  hotspot: Hotspot | null;
  /** iOS: Local Network access is off, so nothing on the Wi-Fi can be found or joined */
  localNetworkDenied: boolean;
};

type SessionStore = SessionState & {
  setRole: (role: SessionRole, hostName?: string | null) => void;
  setInvite: (invite: SessionInvite | null) => void;
  setInviteOnly: (inviteOnly: boolean) => void;
  upsertPeer: (peer: SessionPeer) => void;
  removePeer: (peerId: string) => void;
  addRequest: (request: SongRequest) => void;
  removeRequest: (id: string) => void;
  upsertNearby: (device: NearbyDevice) => void;
  removeNearby: (id: string) => void;
  setDrift: (driftMs: number | null) => void;
  setListeners: (listeners: number) => void;
  setFetching: (fetching: FetchingSong | null) => void;
  setEnded: (reason: SessionEndReason, hostName: string | null) => void;
  clearEnded: () => void;
  setOnLan: (onLan: boolean) => void;
  setHotspot: (hotspot: Hotspot | null) => void;
  setLocalNetworkDenied: (denied: boolean) => void;
};

const EMPTY_SESSION = {
  role: 'idle',
  hostName: null,
  invite: null,
  inviteOnly: false,
  peers: [],
  requests: [],
  driftMs: null,
  listeners: 0,
  fetching: null,
} as const satisfies Partial<SessionState>;

export const useSessionStore = create<SessionStore>((set) => ({
  ...EMPTY_SESSION,
  nearby: [],
  ended: null,
  onLan: null,
  hotspot: null,
  localNetworkDenied: false,

  setRole: (role, hostName = null) =>
    set(role === 'idle' ? { ...EMPTY_SESSION } : { role, hostName, ended: null }),
  setInvite: (invite) => set({ invite }),
  setInviteOnly: (inviteOnly) => set({ inviteOnly }),
  upsertPeer: (peer) =>
    set((s) => {
      const index = s.peers.findIndex((p) => p.peerId === peer.peerId);
      if (index < 0) return { peers: [...s.peers, peer] };
      const peers = s.peers.slice();
      peers[index] = peer;
      return { peers };
    }),
  removePeer: (peerId) => set((s) => ({ peers: s.peers.filter((p) => p.peerId !== peerId) })),
  addRequest: (request) => set((s) => ({ requests: [...s.requests, request] })),
  removeRequest: (id) => set((s) => ({ requests: s.requests.filter((r) => r.id !== id) })),
  upsertNearby: (device) =>
    set((s) => ({ nearby: [...s.nearby.filter((d) => d.id !== device.id), device] })),
  removeNearby: (id) => set((s) => ({ nearby: s.nearby.filter((d) => d.id !== id) })),
  setDrift: (driftMs) => set({ driftMs }),
  setListeners: (listeners) => set({ listeners }),
  setFetching: (fetching) => set({ fetching }),
  setEnded: (reason, hostName) => set({ ...EMPTY_SESSION, ended: { reason, hostName } }),
  clearEnded: () => set({ ended: null }),
  setOnLan: (onLan) => set({ onLan }),
  setHotspot: (hotspot) => set({ hotspot }),
  setLocalNetworkDenied: (localNetworkDenied) => set({ localNetworkDenied }),
}));

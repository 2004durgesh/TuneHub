import { create } from 'zustand';
import { storage } from '@/services/storage/mmkv';
import type { AudioQuality } from '@/types';

const STORAGE_KEY = 'settings';

type SettingsState = {
  audioQuality: AudioQuality;
  dynamicAtmosphere: boolean;
  reducedMotion: boolean;
  equalizerEnabled: boolean;
  equalizerPreset: string;
  /** Listen Together: plays this much ahead of the host, for Bluetooth speakers and headphones */
  syncOffsetMs: number;
  /** What other TuneHub devices call this one; null for the device's own name */
  deviceName: string | null;
  /** Advertised to TuneHub devices on the Wi-Fi while the app is open, once Listen Together was used */
  visibleNearby: boolean;
  listenTogetherUsed: boolean;
  autoAcceptRequests: boolean;
};

type SettingsStore = SettingsState & {
  setAudioQuality: (quality: AudioQuality) => void;
  toggleAtmosphere: () => void;
  toggleReducedMotion: () => void;
  setEqualizerEnabled: (enabled: boolean) => void;
  setEqualizerPreset: (preset: string) => void;
  setSyncOffsetMs: (offset: number) => void;
  setDeviceName: (name: string | null) => void;
  setVisibleNearby: (visible: boolean) => void;
  markListenTogetherUsed: () => void;
  setAutoAcceptRequests: (autoAccept: boolean) => void;
};

const defaults: SettingsState = {
  audioQuality: '320kbps',
  dynamicAtmosphere: true,
  reducedMotion: false,
  equalizerEnabled: false,
  equalizerPreset: 'Flat',
  syncOffsetMs: 0,
  deviceName: null,
  visibleNearby: true,
  listenTogetherUsed: false,
  autoAcceptRequests: false,
};

function hydrate(): SettingsState {
  const raw = storage.getString(STORAGE_KEY);
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<SettingsState>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

/** Persist the whole settings object back to MMKV under the 'settings' key. */
function persist(state: SettingsState): void {
  const snapshot: SettingsState = {
    audioQuality: state.audioQuality,
    dynamicAtmosphere: state.dynamicAtmosphere,
    reducedMotion: state.reducedMotion,
    equalizerEnabled: state.equalizerEnabled,
    equalizerPreset: state.equalizerPreset,
    syncOffsetMs: state.syncOffsetMs,
    deviceName: state.deviceName,
    visibleNearby: state.visibleNearby,
    listenTogetherUsed: state.listenTogetherUsed,
    autoAcceptRequests: state.autoAcceptRequests,
  };
  storage.set(STORAGE_KEY, JSON.stringify(snapshot));
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  ...hydrate(),

  setAudioQuality: (audioQuality) => {
    set({ audioQuality });
    persist(get());
  },
  toggleAtmosphere: () => {
    set({ dynamicAtmosphere: !get().dynamicAtmosphere });
    persist(get());
  },
  toggleReducedMotion: () => {
    set({ reducedMotion: !get().reducedMotion });
    persist(get());
  },
  setEqualizerEnabled: (equalizerEnabled) => {
    set({ equalizerEnabled });
    persist(get());
  },
  setEqualizerPreset: (equalizerPreset) => {
    set({ equalizerPreset });
    persist(get());
  },
  setSyncOffsetMs: (syncOffsetMs) => {
    set({ syncOffsetMs });
    persist(get());
  },
  setDeviceName: (deviceName) => {
    set({ deviceName });
    persist(get());
  },
  setVisibleNearby: (visibleNearby) => {
    set({ visibleNearby });
    persist(get());
  },
  markListenTogetherUsed: () => {
    if (get().listenTogetherUsed) return;
    set({ listenTogetherUsed: true });
    persist(get());
  },
  setAutoAcceptRequests: (autoAcceptRequests) => {
    set({ autoAcceptRequests });
    persist(get());
  },
}));

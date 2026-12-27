import { Platform } from 'react-native';
import { listenTogether } from '@/modules/listen-together/listenTogether';
import type { Hotspot } from '@/types';

/** Only Android lets an app make a hotspot; on iOS the sheet shows the way to Personal Hotspot */
export const canMakeHotspot = Platform.OS === 'android';

/**
 * A local-only Wi-Fi network from this phone, so phones with no Wi-Fi around can listen together:
 * `denied` without the Nearby devices permission, `failed` when the phone didn't start one.
 */
export async function startHotspot(): Promise<Hotspot | 'denied' | 'failed'> {
  try {
    return (await listenTogether().startLocalHotspot()) ?? 'denied';
  } catch {
    return 'failed';
  }
}

export function stopHotspot(): Promise<void> {
  return listenTogether().stopLocalHotspot();
}

export function copyText(text: string): Promise<void> {
  return listenTogether().copyText(text);
}

// The Wi-Fi QR format escapes these with a backslash
const escapeWifi = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');

/** What a QR code needs for a camera to join this Wi-Fi: WIFI:T:WPA;S:<name>;P:<password>;; */
export function wifiCode({ ssid, password }: Hotspot): string {
  return `WIFI:T:WPA;S:${escapeWifi(ssid)};P:${escapeWifi(password)};;`;
}

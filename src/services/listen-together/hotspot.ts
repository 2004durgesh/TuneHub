import { listenTogether } from '@/modules/listen-together/listenTogether';

export type Hotspot = { ssid: string; password: string };

function native() {
  if (!listenTogether) throw new Error('Listen Together needs a newer app build');
  return listenTogether;
}

/** Android: a local-only Wi-Fi network from this phone, so phones with no Wi-Fi around can listen together */
export function startHotspot(): Promise<Hotspot> {
  return native().startLocalHotspot();
}

export function stopHotspot(): Promise<void> {
  return native().stopLocalHotspot();
}

export function copyText(text: string): Promise<void> {
  return native().copyText(text);
}

// The Wi-Fi QR format escapes these with a backslash
const escapeWifi = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');

/** What a QR code needs for a camera to join this Wi-Fi: WIFI:T:WPA;S:<name>;P:<password>;; */
export function wifiCode({ ssid, password }: Hotspot): string {
  return `WIFI:T:WPA;S:${escapeWifi(ssid)};P:${escapeWifi(password)};;`;
}

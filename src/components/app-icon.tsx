import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { colors } from '@/theme';

// Platform name map: SF Symbol (iOS) → Material Symbol (Android/web).
export const APP_ICONS = {
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  next: { ios: 'forward.fill', android: 'skip_next', web: 'skip_next' },
  prev: { ios: 'backward.fill', android: 'skip_previous', web: 'skip_previous' },
  heart: { ios: 'heart', android: 'favorite', web: 'favorite' },
  heartFill: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  queue: { ios: 'list.bullet', android: 'queue_music', web: 'queue_music' },
  playNext: {
    ios: 'text.line.first.and.arrowtriangle.forward',
    android: 'queue_play_next',
    web: 'queue_play_next',
  },
  addToQueue: {
    ios: 'text.line.last.and.arrowtriangle.forward',
    android: 'playlist_play',
    web: 'playlist_play',
  },
  shuffle: { ios: 'shuffle', android: 'shuffle', web: 'shuffle' },
  repeat: { ios: 'repeat', android: 'repeat', web: 'repeat' },
  repeatOne: { ios: 'repeat.1', android: 'repeat_one', web: 'repeat_one' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  library: { ios: 'books.vertical.fill', android: 'library_music', web: 'library_music' },
  lyrics: { ios: 'text.bubble', android: 'lyrics', web: 'lyrics' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  playlistAdd: { ios: 'text.badge.plus', android: 'playlist_add', web: 'playlist_add' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  listenTogether: { ios: 'person.2.wave.2', android: 'devices', web: 'devices' },
  request: { ios: 'hand.raised', android: 'back_hand', web: 'back_hand' },
  wifi: { ios: 'wifi', android: 'wifi', web: 'wifi' },
  qrCode: { ios: 'qrcode', android: 'qr_code', web: 'qr_code' },
  scanCode: { ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' },
  hotspot: { ios: 'personalhotspot', android: 'wifi_tethering', web: 'wifi_tethering' },
  link: { ios: 'link', android: 'link', web: 'link' },
  rejoin: { ios: 'arrow.counterclockwise', android: 'history', web: 'history' },
  hash: { ios: 'number', android: 'tag', web: 'tag' },
  phone: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
  autoAccept: { ios: 'checklist', android: 'playlist_add_check', web: 'playlist_add_check' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  resetCode: { ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' },
  copy: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' },
  playHere: { ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' },
  leave: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  album: { ios: 'square.stack', android: 'album', web: 'album' },
  artist: { ios: 'music.mic', android: 'mic', web: 'mic' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  download: { ios: 'arrow.down.circle', android: 'download', web: 'download' },
  downloaded: { ios: 'arrow.down.circle.fill', android: 'download_done', web: 'download_done' },
  retry: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  update: { ios: 'arrow.triangle.2.circlepath', android: 'system_update', web: 'system_update' },
  newVersion: { ios: 'arrow.up.circle', android: 'arrow_circle_up', web: 'arrow_circle_up' },
  offline: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  reorder: { ios: 'line.3.horizontal', android: 'drag_handle', web: 'drag_handle' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  moreVertical: { ios: 'ellipsis', android: 'more_vert', web: 'more_vert' },
  code: {
    ios: 'chevron.left.forwardslash.chevron.right',
    android: 'code',
    web: 'code',
  },
} as const;

export type IconName = keyof typeof APP_ICONS;

type Props = {
  name: IconName;
  size?: number;
  color?: ColorValue;
};

export function AppIcon({ name, size = 24, color = colors.text }: Props) {
  return <SymbolView name={APP_ICONS[name]} size={size} tintColor={color} />;
}

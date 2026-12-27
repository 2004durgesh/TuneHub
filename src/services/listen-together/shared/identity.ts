import { Platform } from 'react-native';
import { storage } from '@/services/storage/mmkv';

const DEVICE_ID_KEY = 'listen_together_device_id';
const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

/** Random characters from an unambiguous alphabet, for ids and invite tokens */
export function randomId(length: number): string {
  let id = '';
  for (let i = 0; i < length; i++) id += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return id;
}

/** This install's id on the network, made once */
export function deviceId(): string {
  const saved = storage.getString(DEVICE_ID_KEY);
  if (saved) return saved;
  const created = randomId(16);
  storage.set(DEVICE_ID_KEY, created);
  return created;
}

/** What other devices call this one until it's renamed: the model on Android; iOS only says iPhone or iPad */
export function defaultDeviceName(): string {
  if (Platform.OS === 'ios') return Platform.isPad ? 'iPad' : 'iPhone';
  const { Model } = Platform.constants as { Model?: string };
  return Model || 'Android phone';
}

/**
 * Whom a host's phone belongs to, as the copy names it: "Riya" for "Riya's iPhone", other names whole,
 * "the host" before it has said
 */
export function hostOwner(hostName: string | null | undefined): string {
  if (!hostName) return 'the host';
  return /^(.+?)['’]s\s/.exec(hostName)?.[1] ?? hostName;
}

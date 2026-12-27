import { storage } from '@/services/storage/mmkv';
import type { SessionInvite } from '@/types';
import { SESSION_PORT } from '../shared/protocol';

// Crockford's base32: no I, L, O or U, so a code typed from a screen reads back one way.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TOKEN_BITS = 19;
const TOKEN_RANGE = 2 ** TOKEN_BITS;
const RECENT_KEY = 'listen_together_recent';
const RECENT_MAX_AGE_MS = 60 * 60 * 1000;

function toBase32(value: number, length: number): string {
  let out = '';
  for (let i = length - 1; i >= 0; i--) out += ALPHABET[Math.floor(value / 32 ** i) % 32];
  return out;
}

function fromBase32(text: string): number | null {
  let value = 0;
  for (const char of text) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) return null;
    value = value * 32 + digit;
  }
  return value;
}

/** A session's token: 19 random bits as 4 characters, so the join code stays 7 long */
export function newToken(): string {
  return toBase32(Math.floor(Math.random() * TOKEN_RANGE), 4);
}

/** The link every way of joining ends in: tunehub://join?h=<address>&p=<port>&t=<token>&n=<host name> */
export function inviteLink(invite: SessionInvite): string {
  const query = [
    `h=${encodeURIComponent(invite.address)}`,
    `p=${invite.port}`,
    `t=${encodeURIComponent(invite.token)}`,
    invite.hostName && `n=${encodeURIComponent(invite.hostName)}`,
  ];
  return `tunehub://join?${query.filter(Boolean).join('&')}`;
}

/** An invite from the join link's parameters, or null when they don't make one */
export function parseInvite(params: Record<string, string | undefined>): SessionInvite | null {
  const { h: address, t: token, n: hostName } = params;
  const port = Number(params.p);
  if (!address || !token || !Number.isInteger(port) || port <= 0 || port > 65535) return null;
  return { address, port, token, hostName: hostName || undefined };
}

/** The invite a scanned QR code or a pasted link holds, or null when it's something else */
export function inviteFromLink(text: string): SessionInvite | null {
  const match = /^tunehub:\/\/join\?(.*)$/.exec(text.trim());
  if (!match) return null;
  const params: Record<string, string> = {};
  for (const pair of match[1].split('&')) {
    const [key, value = ''] = pair.split('=');
    if (key) params[key] = decodeURIComponent(value);
  }
  return parseInvite(params);
}

/**
 * The code under the QR code in its parts, `K7Q` `2MX`: the last two parts of the host's address and
 * the token. A guest fills in the first two parts from its own address. A host that couldn't listen on
 * SESSION_PORT adds its port (`K7Q` `2MXA` `4DQ8`).
 */
export function joinCodeParts(invite: SessionInvite): string[] | null {
  const parts = invite.address.split('.').map(Number);
  const token = fromBase32(invite.token);
  if (parts.length !== 4 || parts.some((part) => !(part >= 0 && part <= 255))) return null;
  if (token === null || token >= TOKEN_RANGE) return null;
  const host = parts[2] * 256 + parts[3];
  if (invite.port === SESSION_PORT) {
    const code = toBase32(host * TOKEN_RANGE + token, 7);
    return [code.slice(0, 3), code.slice(3)];
  }
  const code = toBase32((host * 65536 + invite.port) * TOKEN_RANGE + token, 11);
  return [code.slice(0, 3), code.slice(3, 7), code.slice(7)];
}

/** The code as people read and type it: `K7Q·2MX` */
export function joinCode(invite: SessionInvite): string | null {
  return joinCodeParts(invite)?.join('·') ?? null;
}

/** What a typed code reads as: separators dropped, the letters people mix up mapped back */
export function normalizeCode(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

/** The invite a typed code stands for, on this device's network (`ownAddress`); null when it isn't one */
export function parseJoinCode(text: string, ownAddress: string | null): SessionInvite | null {
  const code = normalizeCode(text);
  const prefix = ownAddress?.split('.').slice(0, 2);
  if (!prefix || prefix.length !== 2 || (code.length !== 7 && code.length !== 11)) return null;
  const value = fromBase32(code);
  if (value === null) return null;
  const token = toBase32(value % TOKEN_RANGE, 4);
  const rest = Math.floor(value / TOKEN_RANGE);
  const [host, port] =
    code.length === 7 ? [rest, SESSION_PORT] : [Math.floor(rest / 65536), rest % 65536];
  if (host > 65535 || port === 0) return null;
  return { address: `${prefix.join('.')}.${Math.floor(host / 256)}.${host % 256}`, port, token };
}

/** A session this device listened to: Rejoin offers it for an hour after leaving */
export type RecentSession = Required<SessionInvite> & { leftAt: number | null };

export function getRecentSession(): RecentSession | null {
  const raw = storage.getString(RECENT_KEY);
  if (!raw) return null;
  try {
    const recent = JSON.parse(raw) as RecentSession;
    if (recent.leftAt !== null && Date.now() - recent.leftAt > RECENT_MAX_AGE_MS) return null;
    return recent;
  } catch {
    return null;
  }
}

export function rememberSession(invite: Required<SessionInvite>) {
  storage.set(RECENT_KEY, JSON.stringify({ ...invite, leftAt: null } satisfies RecentSession));
}

export function markSessionLeft() {
  const recent = getRecentSession();
  if (recent && recent.leftAt === null) {
    storage.set(RECENT_KEY, JSON.stringify({ ...recent, leftAt: Date.now() }));
  }
}

/** Forgets the last session, which is gone: this device took it over */
export function forgetSession() {
  storage.remove(RECENT_KEY);
}

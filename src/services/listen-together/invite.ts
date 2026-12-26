import type { SessionInvite } from '@/types';

/** The link every way of joining ends in: tunehub://join?h=<address>&p=<port>&t=<token>&n=<host name> */
export function inviteLink(invite: SessionInvite): string {
  const query = [
    `h=${encodeURIComponent(invite.address)}`,
    `p=${invite.port}`,
    `t=${encodeURIComponent(invite.token)}`,
    `n=${encodeURIComponent(invite.hostName)}`,
  ].join('&');
  return `tunehub://join?${query}`;
}

/** An invite from the join link's parameters, or null when they don't make one */
export function parseInvite(
  params: Record<string, string | string[] | undefined>,
): SessionInvite | null {
  const value = (key: string) => {
    const raw = params[key];
    return Array.isArray(raw) ? raw[0] : raw;
  };
  const address = value('h');
  const port = Number(value('p'));
  const token = value('t');
  if (!address || !token || !Number.isInteger(port) || port <= 0 || port > 65535) return null;
  return { address, port, token, hostName: value('n') || address };
}

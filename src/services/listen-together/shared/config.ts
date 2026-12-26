import { defaultDeviceName } from './identity';

/** The settings a session runs with; the bridge hook keeps them in step with the settings store */
export type SessionConfig = {
  deviceName: string;
  /** Plays this much ahead of the host, for a speaker or headphones that add delay */
  syncOffsetMs: number;
  autoAccept: boolean;
  inviteOnly: boolean;
};

export const sessionConfig: SessionConfig = {
  deviceName: defaultDeviceName(),
  syncOffsetMs: 0,
  autoAccept: false,
  inviteOnly: false,
};

export function configureSession(next: Partial<SessionConfig>) {
  Object.assign(sessionConfig, next);
}

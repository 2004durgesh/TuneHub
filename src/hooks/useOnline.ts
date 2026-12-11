import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => onlineManager.subscribe(listener);
const isOnline = () => onlineManager.isOnline();

/** Network reachability, fed into TanStack's onlineManager by src/services/query/client.ts. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline);
}

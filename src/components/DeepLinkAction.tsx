import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';

type Props = {
  /** What the link asks, with its query (a repeated key's first value) */
  onOpen: (params: Record<string, string>) => void;
  children?: ReactNode;
};

/** A deep link route that acts once, then steps back (or home, when the link opened the app) */
export function DeepLinkAction({ onOpen, children }: Props) {
  const params = useLocalSearchParams();
  const handled = useRef(false);

  // Once, for the link that opened this route
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (first !== undefined) query[key] = first;
    }
    onOpen(query);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [params, onOpen]);

  return children;
}

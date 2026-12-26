import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { LoadingState } from '@/components/states/LoadingState';
import { joinSession, parseInvite } from '@/services/listen-together';

/**
 * A Listen Together invite (tunehub://join?h=…&p=…&t=…&n=…), from a QR code scanned with the
 * camera, a shared link or a typed code. Joins, then steps back; toasts report how it went.
 */
export default function JoinRoute() {
  const params = useLocalSearchParams();

  useEffect(() => {
    const invite = parseInvite(params);
    if (invite) void joinSession(invite);
    if (router.canGoBack()) router.back();
    else router.replace('/');
    // Once, for the link that opened this route
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <LoadingState />;
}

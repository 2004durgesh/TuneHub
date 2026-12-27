import { DeepLinkAction } from '@/components/DeepLinkAction';
import { LoadingState } from '@/components/states/LoadingState';
import { showToast } from '@/components/Toast';
import { joinSession, parseInvite } from '@/services/listen-together';

function joinFromLink(params: Record<string, string>) {
  const invite = parseInvite(params);
  if (invite) void joinSession(invite);
  else showToast('That link isn’t a TuneHub invite');
}

/**
 * A Listen Together invite (tunehub://join?h=…&p=…&t=…&n=…), from a QR code scanned with the
 * camera, a shared link or a typed code. Joins, then steps back; toasts report how it went.
 */
export default function JoinRoute() {
  return (
    <DeepLinkAction onOpen={joinFromLink}>
      <LoadingState />
    </DeepLinkAction>
  );
}

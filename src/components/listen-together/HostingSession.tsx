import { Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import {
  acceptRequest,
  allowGuest,
  denyGuest,
  dismissRequest,
  endSession,
} from '@/services/listen-together';
import { useSessionStore, useSettingsStore } from '@/store';
import { colors } from '@/theme';

import { ReactionBar } from './ReactionBar';
import { SessionRow } from './SessionRow';
import { SessionSwitch } from './SessionSwitch';
import { sessionStyles } from './sessionStyles';
import { syncLabel } from './syncLabel';

const listeningLabel = (count: number) =>
  count === 0 ? 'Waiting for others to join' : `${count} listening`;

type Props = { onShareInvite: () => void };

/** This device hosts: invite, let people in, take requests, end it */
export function HostingSession({ onShareInvite }: Props) {
  const invite = useSessionStore((s) => s.invite);
  const peers = useSessionStore((s) => s.peers);
  const requests = useSessionStore((s) => s.requests);
  const inviteOnly = useSessionStore((s) => s.inviteOnly);
  const setInviteOnly = useSessionStore((s) => s.setInviteOnly);
  const autoAccept = useSettingsStore((s) => s.autoAcceptRequests);
  const setAutoAccept = useSettingsStore((s) => s.setAutoAcceptRequests);
  const pending = peers.filter((peer) => peer.status === 'pending');
  const listening = peers.filter((peer) => peer.status === 'listening');

  return (
    <View>
      <View style={sessionStyles.header}>
        <Text style={sessionStyles.title}>You&apos;re hosting</Text>
        <Text style={sessionStyles.subtitle}>{listeningLabel(listening.length)}</Text>
      </View>

      {invite ? (
        <SessionRow
          icon="share"
          title="Share invite link"
          subtitle="Anyone on this Wi-Fi with it joins"
          onPress={onShareInvite}
        />
      ) : (
        <Text style={sessionStyles.hint}>Connect to Wi-Fi so others can join</Text>
      )}

      {pending.map((peer) => (
        <SessionRow
          key={peer.peerId}
          icon="listenTogether"
          title={peer.name}
          subtitle="Wants to join"
          trailing={
            <>
              <ThemedButton
                label="Deny"
                variant="text"
                size="compact"
                color={colors.textSecondary}
                onPress={() => denyGuest(peer.peerId)}
              />
              <ThemedButton
                label="Allow"
                variant="tonal"
                size="compact"
                onPress={() => void allowGuest(peer.peerId)}
              />
            </>
          }
        />
      ))}

      {requests.length > 0 && <Text style={sessionStyles.section}>Requests</Text>}
      {requests.map((request) => (
        <SessionRow
          key={request.id}
          icon="request"
          title={request.song.title}
          subtitle={`From ${request.from}`}
          trailing={
            <>
              <ThemedButton
                label="Dismiss"
                variant="text"
                size="compact"
                color={colors.textSecondary}
                onPress={() => dismissRequest(request.id)}
              />
              <ThemedButton
                label="Add"
                variant="tonal"
                size="compact"
                onPress={() => void acceptRequest(request.id)}
              />
            </>
          }
        />
      ))}

      {listening.length > 0 && <Text style={sessionStyles.section}>Listening</Text>}
      {listening.map((peer) => (
        <SessionRow
          key={peer.peerId}
          icon="listenTogether"
          title={peer.name}
          subtitle={syncLabel(peer.driftMs, peer.buffering)}
        />
      ))}

      <ReactionBar />
      <View style={sessionStyles.divider} />
      <SessionRow
        icon="request"
        title="Add requests automatically"
        trailing={
          <SessionSwitch
            label="Add requests automatically"
            value={autoAccept}
            onValueChange={setAutoAccept}
          />
        }
      />
      <SessionRow
        icon="link"
        title="Invite only"
        subtitle="Nearby devices can't ask to join"
        trailing={
          <SessionSwitch label="Invite only" value={inviteOnly} onValueChange={setInviteOnly} />
        }
      />
      <View style={sessionStyles.actions}>
        <ThemedButton
          label="End session"
          variant="text"
          color={colors.error}
          onPress={() => void endSession()}
        />
      </View>
    </View>
  );
}

import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Artwork } from '@/components/Artwork';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { showAlert } from '@/components/native/alert/Alert';
import {
  acceptRequest,
  allowGuest,
  denyGuest,
  dismissRequest,
  endSession,
  inviteLink,
  joinCode,
  resetInviteToken,
} from '@/services/listen-together';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import { colors, fonts, radii, spacing } from '@/theme';
import type { SessionPeer } from '@/types';

import { Avatar } from '../shared/Avatar';
import { QrCode } from '../shared/QrCode';
import { SessionRow } from '../shared/SessionRow';
import { SessionSwitch } from '../shared/SessionSwitch';
import { SyncChip } from '../shared/SyncChip';
import { sessionStyles } from '../shared/sessionStyles';

type Props = { onShareInvite: () => void };

const QR_SIZE = 160;

function confirmEnd(listening: SessionPeer[], song: string | undefined) {
  const names = listening.map((peer) => peer.name);
  const who =
    names.length === 0
      ? 'Nobody is listening yet.'
      : `Music pauses for ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}.`;
  showAlert('End the session?', `${who}${song ? ` ${song} keeps playing here.` : ''}`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'End session', style: 'destructive', onPress: () => void endSession() },
  ]);
}

/** This device hosts: its code, who's listening, requests, the session's settings, the end */
export function HostingSession({ onShareInvite }: Props) {
  const invite = useSessionStore((s) => s.invite);
  const peers = useSessionStore((s) => s.peers);
  const requests = useSessionStore((s) => s.requests);
  const inviteOnly = useSessionStore((s) => s.inviteOnly);
  const setInviteOnly = useSessionStore((s) => s.setInviteOnly);
  const setInviteToken = useSessionStore((s) => s.setInviteToken);
  const autoAccept = useSettingsStore((s) => s.autoAcceptRequests);
  const setAutoAccept = useSettingsStore((s) => s.setAutoAcceptRequests);
  const song = usePlayerStore((s) => s.currentSong?.title);
  const pending = peers.filter((peer) => peer.status === 'pending');
  const listening = peers.filter((peer) => peer.status === 'listening');
  const code = invite ? joinCode(invite) : null;

  return (
    <View>
      {invite ? (
        <>
          <View style={styles.qrCard}>
            <QrCode value={inviteLink(invite)} size={QR_SIZE} color={colors.onAccent} />
          </View>
          {code && (
            <Text style={styles.code}>
              {code.split('·').map((part, index) => (
                <Text key={`${index}-${part}`}>
                  {index > 0 && <Text style={styles.codeDot}>·</Text>}
                  {part}
                </Text>
              ))}
            </Text>
          )}
          <Text style={[sessionStyles.subtitle, styles.center]}>
            Scan with any camera, or type this code
          </Text>
          <View style={sessionStyles.actions}>
            <ThemedButton
              label="Share invite"
              icon="share"
              variant="tonal"
              fill
              onPress={onShareInvite}
            />
          </View>
        </>
      ) : (
        <Text style={sessionStyles.subtitle}>Connect to Wi-Fi so others can join.</Text>
      )}

      {pending.map((peer) => (
        <View key={peer.peerId} style={styles.joinCard}>
          <View style={styles.joinHeader}>
            <Avatar name={peer.name} tone="accent" />
            <View style={styles.joinText}>
              <Text style={styles.joinTitle} numberOfLines={1}>
                {peer.name} wants to join
              </Text>
              <Text style={styles.joinSubtitle}>Found your session on Nearby</Text>
            </View>
          </View>
          <View style={styles.joinActions}>
            <ThemedButton
              label="Deny"
              variant="text"
              size="compact"
              color={colors.text}
              onPress={() => denyGuest(peer.peerId)}
            />
            <ThemedButton
              label="Allow"
              size="compact"
              onPress={() => void allowGuest(peer.peerId)}
            />
          </View>
        </View>
      ))}

      {listening.length > 0 && (
        <>
          <Text style={sessionStyles.sectionLabel}>Listening · {listening.length}</Text>
          <View style={sessionStyles.card}>
            {listening.map((peer, index) => (
              <SessionRow
                key={peer.peerId}
                leading={<Avatar name={peer.name} />}
                title={peer.name}
                divider={index < listening.length - 1}
                trailing={<SyncChip driftMs={peer.driftMs} buffering={peer.buffering} />}
              />
            ))}
          </View>
        </>
      )}

      {requests.length > 0 && (
        <>
          <Text style={sessionStyles.sectionLabel}>Requests · {requests.length}</Text>
          <View style={sessionStyles.card}>
            {requests.map((request, index) => (
              <SessionRow
                key={request.id}
                leading={
                  <Artwork uri={request.song.artworkSmall} size={44} borderRadius={radii.sm} />
                }
                title={request.song.title}
                subtitle={`From ${request.from}`}
                divider={index < requests.length - 1}
                trailing={
                  <>
                    <ThemedButton
                      label="Add"
                      variant="tonal"
                      size="compact"
                      onPress={() => void acceptRequest(request.id)}
                    />
                    <ThemedIconButton
                      icon="close"
                      label={`Dismiss ${request.song.title}`}
                      size={36}
                      color={colors.textSecondary}
                      onPress={() => dismissRequest(request.id)}
                    />
                  </>
                }
              />
            ))}
          </View>
        </>
      )}

      <Text style={sessionStyles.sectionLabel}>Session</Text>
      <View style={sessionStyles.card}>
        <SessionRow
          leading={<AppIcon name="autoAccept" size={22} color={colors.accent} />}
          title="Auto-accept requests"
          subtitle="Add requests to Up next right away"
          wrap
          divider
          trailing={
            <SessionSwitch
              label="Auto-accept requests"
              value={autoAccept}
              onValueChange={setAutoAccept}
            />
          }
        />
        <SessionRow
          leading={<AppIcon name="lock" size={22} color={colors.accent} />}
          title="Invite only"
          subtitle="No Nearby joins. Only your code, QR or link gets in"
          wrap
          divider
          trailing={
            <SessionSwitch label="Invite only" value={inviteOnly} onValueChange={setInviteOnly} />
          }
        />
        <SessionRow
          leading={<AppIcon name="resetCode" size={22} color={colors.accent} />}
          title="Reset code"
          subtitle={
            code ? `${code}, its QR and links stop working` : 'Old QR codes and links stop working'
          }
          wrap
          onPress={() => setInviteToken(resetInviteToken())}
        />
      </View>

      <View style={sessionStyles.actions}>
        <ThemedButton
          label="End session"
          variant="destructive"
          fill
          onPress={() => confirmEnd(listening, song)}
        />
      </View>
      <Text style={sessionStyles.caption}>Music pauses for everyone listening with you.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  qrCard: {
    alignSelf: 'center',
    marginTop: spacing.md,
    padding: spacing.ml,
    borderRadius: radii.lg,
    backgroundColor: colors.paper,
  },
  code: {
    marginTop: spacing.md,
    fontFamily: fonts.displayExtraBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: 4,
    color: colors.text,
    textAlign: 'center',
  },
  codeDot: {
    color: colors.accent,
  },
  center: {
    textAlign: 'center',
  },
  joinCard: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.warmContainer,
    gap: spacing.sm,
  },
  joinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  joinText: {
    flex: 1,
    gap: 2,
  },
  joinTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.onWarmContainer,
  },
  joinSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onWarmContainer,
  },
  joinActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
});

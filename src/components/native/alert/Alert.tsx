import { AlertDialog, Host, Text, TextButton } from '@expo/ui/jetpack-compose';
import { useSyncExternalStore } from 'react';
import { type AlertButton, StyleSheet } from 'react-native';

import { colors } from '@/theme';

export type { AlertButton } from 'react-native';

type AlertRequest = { id: number; title: string; message?: string; buttons: AlertButton[] };

let current: AlertRequest | null = null;
let nextId = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The app's alert, with `Alert.alert`'s arguments: a Material 3 dialog (Compose) on Android, the
 * system alert on iOS. `AlertHost` must be mounted once (root layout).
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  current = { id: nextId++, title, message, buttons: buttons ?? [{ text: 'OK' }] };
  emit();
}

// Closes first, so a button can open the next alert.
function choose(button?: AlertButton) {
  current = null;
  emit();
  button?.onPress?.();
}

function buttonColor(button: AlertButton) {
  if (button.style === 'destructive') return colors.error;
  if (button.style === 'cancel') return colors.text;
  return colors.accent;
}

/** Renders the current `showAlert` dialog. iOS: renders nothing (`Alert.ios.tsx`). */
export function AlertHost() {
  const alert = useSyncExternalStore(subscribe, () => current);
  if (!alert) return null;

  const cancel = alert.buttons.find((button) => button.style === 'cancel');
  const actions = alert.buttons.filter((button) => button !== cancel);
  const renderButton = (button: AlertButton) => (
    <TextButton
      key={button.text}
      onClick={() => choose(button)}
      colors={{ containerColor: colors.transparent, contentColor: buttonColor(button) }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700' }}>{button.text}</Text>
    </TextButton>
  );

  return (
    <Host key={alert.id} style={styles.host} pointerEvents="none">
      <AlertDialog
        onDismissRequest={() => choose(cancel)}
        colors={{
          containerColor: colors.surfaceHigh,
          titleContentColor: colors.text,
          textContentColor: colors.textSecondary,
        }}
      >
        <AlertDialog.Title>
          <Text>{alert.title}</Text>
        </AlertDialog.Title>
        {alert.message ? (
          <AlertDialog.Text>
            <Text>{alert.message}</Text>
          </AlertDialog.Text>
        ) : null}
        <AlertDialog.ConfirmButton>{actions.map(renderButton)}</AlertDialog.ConfirmButton>
        {cancel ? (
          <AlertDialog.DismissButton>{renderButton(cancel)}</AlertDialog.DismissButton>
        ) : null}
      </AlertDialog>
    </Host>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute' },
});

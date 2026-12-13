import { Alert, type AlertButton } from 'react-native';

export type { AlertButton } from 'react-native';

/** iOS: the system alert (SwiftUI's `Alert` renders the same UIAlertController). */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  Alert.alert(title, message, buttons);
}

export function AlertHost() {
  return null;
}

import { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { SheetModal } from '@/components/native/sheet/SheetModal';
import { ThemedTextInput } from '@/components/native/text-input/ThemedTextInput';
import { colors, radii, spacing, typography } from '@/theme';

type Props = {
  visible: boolean;
  title: string;
  initialName?: string;
  confirmLabel: string;
  onConfirm: (name: string) => void;
  onClose: () => void;
};

/** Android's name prompt for New playlist / Rename (iOS uses `promptPlaylistName`). */
export function PlaylistNameSheet({
  visible,
  title,
  initialName = '',
  confirmLabel,
  onConfirm,
  onClose,
}: Props) {
  const [name, setName] = useState(initialName);
  // Re-seed the field each time the sheet opens.
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  if (visible && openedWith !== initialName) {
    setOpenedWith(initialName);
    setName(initialName);
  }
  if (!visible && openedWith !== null) setOpenedWith(null);

  const confirm = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onClose();
    onConfirm(trimmed);
  };

  return (
    <SheetModal visible={visible} onClose={onClose}>
      <View style={styles.sheet}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.field}>
          <ThemedTextInput
            key={openedWith ?? 'closed'}
            defaultValue={initialName}
            onChangeText={setName}
            placeholder="Playlist name"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={confirm}
          />
        </View>
        <View style={styles.buttons}>
          <ThemedButton
            label="Cancel"
            onPress={onClose}
            variant="text"
            size="compact"
            color={colors.textSecondary}
          />
          <ThemedButton
            label={confirmLabel}
            onPress={confirm}
            size="compact"
            disabled={!name.trim()}
          />
        </View>
      </View>
    </SheetModal>
  );
}

/** iOS: the system text prompt. Android: show `PlaylistNameSheet` instead. */
export function promptPlaylistName(
  title: string,
  initialName: string,
  onConfirm: (name: string) => void,
): boolean {
  if (Platform.OS !== 'ios') return false;
  Alert.prompt(
    title,
    undefined,
    (value) => {
      if (value?.trim()) onConfirm(value.trim());
    },
    'plain-text',
    initialName,
  );
  return true;
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.md },
  title: { ...typography.sectionHeader, color: colors.text },
  field: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: radii.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xs },
});

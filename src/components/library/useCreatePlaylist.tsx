import { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { SheetModal } from '@/components/native/sheet/SheetModal';
import { ThemedTextInput } from '@/components/native/text-input/ThemedTextInput';
import { createPlaylist } from '@/services/player/playerQueue';
import { colors, radii, spacing, typography } from '@/theme';

/**
 * The New playlist prompt: iOS uses Alert.prompt; Android a sheet with a native field. Render
 * `sheet` somewhere in the screen and call `start()` from a button.
 */
export function useCreatePlaylist(onCreated: (id: string) => void) {
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState('');
  // Bumped on each open so the field remounts empty.
  const [fieldKey, setFieldKey] = useState(0);

  const create = (raw: string | undefined) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    void createPlaylist(trimmed).then(onCreated);
  };

  const start = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt('New Playlist', 'Name your playlist', create, 'plain-text', '');
      return;
    }
    setName('');
    setFieldKey((k) => k + 1);
    setVisible(true);
  };

  const confirm = () => {
    if (!name.trim()) return;
    setVisible(false);
    create(name);
  };

  const sheet = (
    <SheetModal visible={visible} onClose={() => setVisible(false)}>
      <View style={styles.sheet}>
        <Text style={styles.title}>New playlist</Text>
        <View style={styles.field}>
          <ThemedTextInput
            key={fieldKey}
            onChangeText={setName}
            placeholder="Playlist name"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={confirm}
          />
        </View>
        <View style={styles.actions}>
          <ThemedButton
            label="Cancel"
            onPress={() => setVisible(false)}
            variant="text"
            size="compact"
            color={colors.textSecondary}
          />
          <ThemedButton label="Create" onPress={confirm} size="compact" />
        </View>
      </View>
    </SheetModal>
  );

  return { start, sheet };
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  title: { ...typography.sectionHeader, color: colors.text },
  field: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: radii.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xs },
});

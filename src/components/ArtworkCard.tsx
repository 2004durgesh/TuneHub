import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

type Props = {
  imageUrl: string;
  title: string;
  subtitle?: string;
  width: number;
  onPress: () => void;
  /** Artists are round. */
  shape?: 'square' | 'circle';
  /** Offline and needs a connection. */
  dimmed?: boolean;
};

export default function ArtworkCard({
  imageUrl,
  title,
  subtitle,
  width,
  onPress,
  shape = 'square',
  dimmed = false,
}: Props) {
  const borderRadius = shape === 'circle' ? width / 2 : width >= 150 ? radii.lg : radii.card;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ width }, dimmed && styles.dimmed, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
    >
      <Image
        source={{ uri: imageUrl }}
        style={[styles.image, { width, height: width, borderRadius }]}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={200}
      />
      <View style={[styles.textContainer, shape === 'circle' && styles.centered]}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle != null ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.surfaceElevated },
  textContainer: { marginTop: spacing.xs, gap: 2 },
  centered: { alignItems: 'center' },
  title: { ...typography.label, color: colors.text },
  subtitle: { ...typography.metadata, fontSize: 12, lineHeight: 16, color: colors.textSecondary },
  pressed: { opacity: 0.8 },
  dimmed: { opacity: 0.45 },
});

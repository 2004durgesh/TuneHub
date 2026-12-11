import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { colors, radii, spacing, typography } from '@/theme';
import { type GlyphTone, type GlyphVariant, StateGlyph } from './StateGlyph';

export type StateAction = { label: string; onPress: () => void };

type Props = {
  /** broken = a failure · flat = nothing here · wave = start something. */
  glyph: GlyphVariant;
  tone?: GlyphTone;
  title: string;
  body?: string;
  primary?: StateAction;
  secondary?: StateAction;
  footnote?: string;
  /** screen: centred, fills the space · inline: a card inside a scrolling screen. */
  layout?: 'screen' | 'inline';
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Every empty and error state: the wave glyph, what happened, and the next step. */
export function StatePanel({
  glyph,
  tone = glyph === 'broken' ? 'error' : 'accent',
  title,
  body,
  primary,
  secondary,
  footnote,
  layout = 'screen',
  children,
  style,
}: Props) {
  if (layout === 'inline') {
    return (
      <View style={[styles.card, style]}>
        <StateGlyph variant={glyph} tone={tone} width={96} />
        <Text style={styles.cardTitle} accessibilityRole="header">
          {title}
        </Text>
        {body != null && <Text style={styles.cardBody}>{body}</Text>}
        {primary != null && (
          <ThemedButton
            label={primary.label}
            onPress={primary.onPress}
            size="compact"
            style={styles.cardAction}
          />
        )}
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.screen, style]}>
      <StateGlyph variant={glyph} tone={tone} breathe={glyph !== 'broken'} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {body != null && <Text style={styles.body}>{body}</Text>}
      {(primary != null || secondary != null) && (
        <View style={styles.actions}>
          {primary != null && <ThemedButton label={primary.label} onPress={primary.onPress} fill />}
          {secondary != null && (
            <ThemedButton
              label={secondary.label}
              onPress={secondary.onPress}
              variant="tonal"
              fill
            />
          )}
        </View>
      )}
      {footnote != null && <Text style={styles.footnote}>{footnote}</Text>}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  title: {
    ...typography.stateTitle,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.lg + spacing.xxs,
  },
  body: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
    marginTop: spacing.xs + 2,
  },
  actions: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.lg + spacing.xxs,
  },
  footnote: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.ml,
  },
  card: {
    alignItems: 'flex-start',
    gap: spacing.xxs + 2,
    padding: spacing.ml,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceElevated,
  },
  cardTitle: {
    ...typography.sectionHeader,
    color: colors.text,
    marginTop: spacing.xs,
  },
  cardBody: {
    ...typography.bodySmall,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  cardAction: {
    marginTop: spacing.xs + 2,
  },
});

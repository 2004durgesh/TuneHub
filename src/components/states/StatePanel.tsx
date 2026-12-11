import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { colors, radii, spacing, typography } from '@/theme';
import { DownloadBadge } from './DownloadBadge';
import { type GlyphTone, type GlyphVariant, StateGlyph } from './StateGlyph';

export type StateAction = { label: string; onPress: () => void; variant?: 'tonal' | 'text' };

type Props = {
  /** broken = a failure · flat = nothing here · wave = start something · download = Downloads. */
  glyph: GlyphVariant | 'download';
  tone?: GlyphTone;
  title: string;
  body?: string;
  primary?: StateAction;
  secondary?: StateAction;
  footnote?: string;
  /** screen: centred, fills the space · inline: a card inside a scrolling screen. */
  layout?: 'screen' | 'inline';
  /** screen layout, smaller: inside a panel (the player's lyrics). */
  compact?: boolean;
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
  compact = false,
  children,
  style,
}: Props) {
  if (layout === 'inline') {
    return (
      <View style={[styles.card, style]}>
        {glyph === 'download' ? (
          <DownloadBadge />
        ) : (
          <StateGlyph variant={glyph} tone={tone} width={96} />
        )}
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
      {glyph === 'download' ? (
        <DownloadBadge />
      ) : (
        <StateGlyph
          variant={glyph}
          tone={tone}
          width={compact ? 120 : undefined}
          breathe={glyph !== 'broken'}
        />
      )}
      <Text style={[styles.title, compact && styles.compactTitle]} accessibilityRole="header">
        {title}
      </Text>
      {body != null && <Text style={[styles.body, compact && styles.compactBody]}>{body}</Text>}
      {(primary != null || secondary != null) && (
        <View style={[styles.actions, compact && styles.compactActions]}>
          {primary != null && (
            <ThemedButton
              label={primary.label}
              onPress={primary.onPress}
              size={compact ? 'compact' : 'regular'}
              fill={!compact}
            />
          )}
          {secondary != null && (
            <ThemedButton
              label={secondary.label}
              onPress={secondary.onPress}
              variant={secondary.variant ?? 'tonal'}
              color={secondary.variant === 'text' ? colors.text : undefined}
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
  compactTitle: { fontSize: 22, lineHeight: 26, marginTop: spacing.md + 2 },
  compactBody: { fontSize: 15, lineHeight: 21, marginTop: spacing.xxs + 2 },
  compactActions: { marginTop: spacing.md + 2 },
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

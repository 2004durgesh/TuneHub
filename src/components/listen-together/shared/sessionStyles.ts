import { StyleSheet } from 'react-native';

import { colors, fonts, radii, spacing, typography } from '@/theme';

const secondaryText = {
  fontFamily: fonts.regular,
  fontSize: 14,
  lineHeight: 20,
  color: colors.textSecondary,
};

/** The Listen Together sheet's look (the design canvas's LTSheet boards) */
export const sessionStyles = StyleSheet.create({
  // The sheet itself insets its content 16 (SheetModal on Android, SwiftUI's margins on iOS): 20 in all
  sheet: {
    paddingHorizontal: spacing.xxs,
    paddingTop: spacing.xs,
  },
  pinned: {
    paddingHorizontal: spacing.xxs,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxs,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: colors.text,
  },
  secondaryText,
  subtitle: {
    ...secondaryText,
    marginTop: spacing.xxs,
  },
  label: {
    ...typography.overline,
    color: colors.textSecondary,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.textSecondary,
    marginTop: spacing.ml,
    marginBottom: spacing.xs,
  },
  caption: {
    ...typography.metadata,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  card: {
    borderRadius: radii.card,
    backgroundColor: colors.surfaceElevated,
    overflow: 'hidden',
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.ml,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  // A row of a card (SessionRow, and the rows drawn like it)
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 64,
    paddingVertical: 10,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceHighest,
  },
});

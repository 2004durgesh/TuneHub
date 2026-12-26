import { StyleSheet } from 'react-native';

import { colors, fonts, radii, spacing, typography } from '@/theme';

/** The Listen Together sheet's look (the design canvas's LTSheet boards) */
export const sessionStyles = StyleSheet.create({
  sheet: {
    paddingHorizontal: spacing.ml,
    paddingTop: spacing.xs,
  },
  pinned: {
    paddingHorizontal: spacing.ml,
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
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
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
});

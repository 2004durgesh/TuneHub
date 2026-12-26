import { StyleSheet } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

/** The Listen Together sheet's shared look, after the app's other sheets */
export const sessionStyles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.xxs,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  subtitle: {
    ...typography.metadata,
    color: colors.textSecondary,
  },
  section: {
    ...typography.overline,
    color: colors.textTertiary,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  hint: {
    ...typography.metadata,
    color: colors.textTertiary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actions: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  iconBox: {
    width: 40,
    height: 40,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

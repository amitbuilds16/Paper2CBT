import React, { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';
import { PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
};

export const AppHeader = ({ title, subtitle, onBack, rightLabel, onRightPress }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <View style={styles.leftGroup}>
          {onBack ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} style={({ hovered, pressed }: PressableStyleState) => [styles.backButton, (hovered || pressed) && styles.circleActive]}>
              <Icon icon={ArrowLeft} size={18} color={colors.ink} />
            </Pressable>
          ) : null}
          <View style={styles.titleGroup}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {subtitle ? (
              <View style={[commonStyles.chipRow, styles.chip]}>
                <View style={commonStyles.chipDot} />
                <Text style={commonStyles.chipText}>{subtitle}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.rightGroup}>
          <ThemeToggle />
          {rightLabel ? (
            <Pressable accessibilityRole="button" accessibilityLabel={rightLabel} onPress={onRightPress} style={({ hovered, pressed }: PressableStyleState) => [styles.rightPill, (hovered || pressed) && styles.rightPillActive, pressed && styles.pressed]}>
              <Text style={styles.rightLabel}>{rightLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  wrapper: {
    backgroundColor: colors.headerBg,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    width: '100%',
  },
  container: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    maxWidth: 1240,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    width: '100%',
  },
  leftGroup: { alignItems: 'center', flexDirection: 'row', flex: 1, minWidth: 0 },
  rightGroup: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  titleGroup: { flexShrink: 1 },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    marginRight: 12,
    width: 44,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  circleActive: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
  title: { color: colors.ink, fontFamily: tokens.font.display, fontSize: 19, letterSpacing: -0.4 },
  chip: { marginTop: 6 },
  rightPill: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  rightPillActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  rightLabel: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold, fontSize: 13 },
});

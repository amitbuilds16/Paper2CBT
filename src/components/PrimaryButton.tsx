import React, { useMemo } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { Icon } from './Icon';
import { glowShadow, PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
};

export const PrimaryButton = ({ label, onPress, icon, variant = 'primary', disabled, loading, style }: Props) => {
  const { colors, commonStyles, accentGradient } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const content = (
    <>
      {loading ? <ActivityIndicator color={variant === 'primary' ? colors.onPrimary : colors.primaryText} /> : null}
      {!loading && icon ? <Icon icon={icon} color={variant === 'primary' ? colors.onPrimary : colors.primaryText} size={17} /> : null}
      <Text style={[commonStyles.buttonText, variant !== 'primary' && styles.secondaryText]}>{label}</Text>
    </>
  );
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ hovered, pressed }: PressableStyleState) => [
        styles.wrap,
        variant === 'primary' && glowShadow,
        hovered && !pressed && (variant === 'primary' ? styles.primaryHovered : styles.secondaryHovered),
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {variant === 'primary'
        ? <LinearGradient colors={accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.base}>{content}</LinearGradient>
        : <View style={[styles.base, styles[variant]]}>{content}</View>}
    </Pressable>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
    borderRadius: tokens.radius.pill,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        userSelect: 'none',
        WebkitTapHighlightColor: 'transparent',
        transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.18s ease',
      } as any,
    }),
  },
  base: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: tokens.radius.pill,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 20,
  },
  secondary: { backgroundColor: 'transparent', borderColor: colors.borderStrong, borderWidth: 1 },
  ghost: { backgroundColor: 'transparent' },
  primaryHovered: {
    transform: [{ scale: 1.02 }],
    borderRadius: tokens.radius.pill,
    boxShadow: '0 16px 36px -6px rgba(163,40,59,0.50), 0 2px 12px rgba(163,40,59,0.28)',
  } as any,
  secondaryHovered: {
    transform: [{ scale: 1.02 }],
    borderRadius: tokens.radius.pill,
    backgroundColor: colors.elevated,
    borderColor: colors.borderStrong,
  } as any,
  pressed: { transform: [{ scale: 0.985 }], opacity: 0.92 },
  disabled: { opacity: 0.5 },
  secondaryText: { color: colors.primaryText },
});

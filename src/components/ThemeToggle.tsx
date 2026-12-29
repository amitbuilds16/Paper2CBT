import React, { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Moon, Sun } from 'lucide-react-native';
import { Icon } from './Icon';
import { useTheme } from '../themeContext';
import { PressableStyleState, ThemeColors, tokens } from '../theme';

type Props = {
  style?: ViewStyle;
};

export const ThemeToggle = ({ style }: Props) => {
  const { isDark, colors, toggleTheme } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      accessibilityHint="Toggles between dark and light appearance"
      onPress={toggleTheme}
      style={({ hovered, pressed }: PressableStyleState) => [
        styles.button,
        (hovered || pressed) && styles.buttonActive,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Icon icon={isDark ? Sun : Moon} size={18} color={colors.beige} />
    </Pressable>
  );
};

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      alignItems: 'center',
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderRadius: tokens.radius.pill,
      borderWidth: 1,
      height: 44,
      justifyContent: 'center',
      width: 44,
      ...Platform.select({
        web: {
          cursor: 'pointer',
          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          WebkitTapHighlightColor: 'transparent',
        } as any,
      }),
    },
    buttonActive: {
      backgroundColor: colors.elevated,
      borderColor: colors.borderStrong,
    },
    pressed: {
      opacity: 0.88,
      transform: [{ scale: 0.96 }],
    },
  });

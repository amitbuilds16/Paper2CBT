import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = { progress: number; color?: string };

export const ProgressBar = ({ progress, color }: Props) => {
  const { colors, accentGradient } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const clamped = Math.max(0, Math.min(100, progress));
  const width = `${clamped}%` as any;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={styles.track}
    >
      {color
        ? <View style={[styles.fill, { backgroundColor: color, width }]} />
        : <LinearGradient colors={accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width }]} />}
    </View>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  track: { backgroundColor: colors.elevated, borderRadius: tokens.radius.pill, height: 5, overflow: 'hidden', width: '100%' },
  fill: { borderRadius: tokens.radius.pill, height: '100%' },
});

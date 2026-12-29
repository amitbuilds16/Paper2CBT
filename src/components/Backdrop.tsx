import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Asterisk, Sparkle } from 'lucide-react-native';
import { useTheme } from '../themeContext';

// Decorative, non-interactive backdrop for the home screen: a soft warm glow
// behind the hero plus a few faint sparkles. Static views only — no blur, no animation.
const SPARKLES = [
  { Icon: Sparkle, size: 16, top: 132, left: '7%', opacity: 0.45, rotate: '0deg' },
  { Icon: Asterisk, size: 22, top: 84, left: '88%', opacity: 0.5, rotate: '12deg' },
  { Icon: Sparkle, size: 12, top: 330, left: '78%', opacity: 0.3, rotate: '-8deg' },
  { Icon: Asterisk, size: 15, top: 420, left: '12%', opacity: 0.25, rotate: '20deg' },
  { Icon: Sparkle, size: 13, top: 560, left: '60%', opacity: 0.2, rotate: '6deg' },
];

export const HomeBackdrop = () => {
  const { isDark, heroGlowGradient } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.container]}
    >
      <View style={[styles.haloOuter, !isDark && styles.haloOuterLight]} />
      <View style={[styles.haloInner, !isDark && styles.haloInnerLight]} />
      <LinearGradient colors={heroGlowGradient} style={styles.topWash} />
      {SPARKLES.map(({ Icon: SparkleIcon, size, top, left, opacity, rotate }, index) => (
        <View key={index} style={[styles.sparkle, { top, left, opacity: isDark ? opacity : opacity * 0.55, transform: [{ rotate }] }]}>
          <SparkleIcon color={isDark ? 'rgba(229,195,158,0.45)' : 'rgba(138,90,43,0.45)'} size={size} strokeWidth={1.6} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  haloOuter: { backgroundColor: 'rgba(147,30,48,0.35)', borderRadius: 999, height: 680, left: '50%', marginLeft: -340, position: 'absolute', top: -300, width: 680 },
  haloOuterLight: { backgroundColor: 'rgba(163,40,59,0.08)' },
  haloInner: { backgroundColor: 'rgba(196,61,82,0.18)', borderRadius: 999, height: 400, left: '50%', marginLeft: -200, position: 'absolute', top: -180, width: 400 },
  haloInnerLight: { backgroundColor: 'rgba(138,90,43,0.06)' },
  topWash: { height: 480, left: 0, position: 'absolute', right: 0, top: 0 },
  sparkle: { position: 'absolute' },
});

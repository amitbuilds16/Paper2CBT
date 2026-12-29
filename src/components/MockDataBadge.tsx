import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, Sparkles } from 'lucide-react-native';
import { Icon } from './Icon';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  visible: boolean;
  variant?: 'warning' | 'demo';
  label?: string;
};

export const MockDataBadge = ({ visible, variant = 'warning', label }: Props) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (!visible) return null;

  const isDemo = variant === 'demo';
  return (
    <View
      accessibilityRole={isDemo ? 'text' : 'alert'}
      style={[styles.badge, isDemo && styles.demoBadge]}
    >
      <Icon
        icon={isDemo ? Sparkles : AlertTriangle}
        color={isDemo ? colors.beige : colors.amber}
        size={15}
      />
      <Text style={[styles.text, isDemo && styles.demoText]}>
        {label || (isDemo ? 'DEMO PAPER · Pre-loaded sample with solutions' : 'MOCK DATA, not your paper')}
      </Text>
    </View>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  badge: { alignItems: 'center', backgroundColor: colors.amberSoft, borderColor: 'rgba(220,160,56,0.35)', borderRadius: tokens.radius.pill, borderWidth: 1, flexDirection: 'row', gap: 8, marginBottom: 18, paddingHorizontal: 14, paddingVertical: 8, alignSelf: 'flex-start' },
  demoBadge: { backgroundColor: colors.beigeSoft, borderColor: colors.borderStrong },
  text: { color: colors.amber, flexShrink: 1, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2 },
  demoText: { color: colors.beige },
});

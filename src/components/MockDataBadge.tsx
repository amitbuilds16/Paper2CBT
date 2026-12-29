import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { Icon } from './Icon';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

export const MockDataBadge = ({ visible }: { visible: boolean }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return visible ? (
    <View accessibilityRole="alert" style={styles.badge}>
      <Icon icon={AlertTriangle} color={colors.amber} size={16} />
      <Text style={styles.text}>MOCK DATA, not your paper</Text>
    </View>
  ) : null;
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  badge: { alignItems: 'center', backgroundColor: colors.amberSoft, borderColor: 'rgba(220,160,56,0.35)', borderRadius: tokens.radius.pill, borderWidth: 1, flexDirection: 'row', gap: 8, marginBottom: 18, paddingHorizontal: 14, paddingVertical: 9, alignSelf: 'flex-start' },
  text: { color: colors.amber, flexShrink: 1, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2 },
});

import React from 'react';
import { Text, View, ViewStyle } from 'react-native';
import { useTheme } from '../themeContext';

type Props = { label: string; dotColor?: string; style?: ViewStyle };

// Small pill with a colored dot and monospace uppercase text, e.g. "STEP 1 OF 3 · PROCESSING".
export const StatusChip = ({ label, dotColor, style }: Props) => {
  const { colors, commonStyles } = useTheme();
  return (
    <View style={[commonStyles.chipRow, style]}>
      <View style={[commonStyles.chipDot, { backgroundColor: dotColor ?? colors.green }]} />
      <Text style={commonStyles.chipText}>{label}</Text>
    </View>
  );
};

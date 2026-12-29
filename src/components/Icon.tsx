import React from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { colors } from '../theme';

type Props = { icon: LucideIcon; size?: number; color?: string; strokeWidth?: number };

export const Icon = ({ icon: IconComponent, size = 18, color = colors.ink, strokeWidth = 1.8 }: Props) => (
  <IconComponent color={color} size={size} strokeWidth={strokeWidth} />
);

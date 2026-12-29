import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type Props = {
  size?: number;
  color?: string;
  strokeWidth?: number;
};

// Crisp vector computer monitor + user silhouette mark for Paper2CBT.
export const BrandLogo = ({ size = 20, color = '#FFFFFF', strokeWidth = 1.9 }: Props) => (
  <Svg
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    fill="none"
    height={size}
    viewBox="0 0 24 24"
    width={size}
  >
    <Rect
      x={2.5}
      y={3.5}
      width={19}
      height={13.5}
      rx={2.4}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle
      cx={12}
      cy={8.7}
      r={2.2}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M8.3 14.3c.7-1.6 2-2.4 3.7-2.4s3 .8 3.7 2.4"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 17v3.2"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M8.5 20.5h7"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

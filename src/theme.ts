import { Platform, StyleSheet, ViewStyle } from 'react-native';
import { FONT_FAMILIES } from './fonts';

export type ThemeMode = 'dark' | 'light';

export type ThemeColors = {
  onPrimary: string;
  ink: string;
  muted: string;
  subtle: string;
  background: string;
  card: string;
  elevated: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  green: string;
  greenSoft: string;
  pillGreen: string;
  amber: string;
  amberSoft: string;
  red: string;
  redText: string;
  redSoft: string;
  pillRed: string;
  blueSoft: string;
  accentPink: string;
  accentViolet: string;
  accentIndigo: string;
  violet: string;
  violetText: string;
  violetSoft: string;
  glow: string;
  beige: string;
  beigeSoft: string;
  sand: string;
  headerBg: string;
  footerBg: string;
  inputBg: string;
  subtleSurface: string;
  focusRing: string;
};

// Royal Burgundy & Gilded Sand Beige (Dark Mode)
export const darkColors: ThemeColors = {
  onPrimary: '#FFFFFF',
  ink: '#FFFFFF',
  muted: '#A89A92',
  subtle: 'rgba(255,255,255,0.62)',
  background: '#1A090D',
  card: 'rgba(255,255,255,0.038)',
  elevated: 'rgba(255,255,255,0.065)',
  border: 'rgba(229,195,158,0.18)',
  borderStrong: 'rgba(229,195,158,0.32)',
  primary: '#C43D52',
  primaryText: '#F47C8E',
  primarySoft: 'rgba(196,61,82,0.18)',
  green: '#2EB875',
  greenSoft: 'rgba(46,184,117,0.14)',
  pillGreen: '#047857',
  amber: '#DCA038',
  amberSoft: 'rgba(220,160,56,0.14)',
  red: '#E04848',
  redText: '#FF7A7A',
  redSoft: 'rgba(224,72,72,0.14)',
  pillRed: '#B91C1C',
  blueSoft: 'rgba(196,61,82,0.14)',
  accentPink: '#C43D52',
  accentViolet: '#931E30',
  accentIndigo: '#6B1322',
  violet: '#B0546D',
  violetText: '#E08AA2',
  violetSoft: 'rgba(176,84,109,0.18)',
  glow: '#4A121C',
  beige: '#E5C39E',
  beigeSoft: 'rgba(229,195,158,0.16)',
  sand: '#E5C39E',
  headerBg: 'rgba(26,9,13,0.90)',
  footerBg: 'rgba(26,9,13,0.95)',
  inputBg: 'rgba(255,255,255,0.03)',
  subtleSurface: 'rgba(255,255,255,0.025)',
  focusRing: '#E5C39E',
};

// Warm Ivory Paper & Royal Burgundy (Light Mode — WCAG 2.1 AA verified)
export const lightColors: ThemeColors = {
  onPrimary: '#FFFFFF',
  ink: '#210D12',
  muted: '#5F4F48',
  subtle: 'rgba(33,13,18,0.62)',
  background: '#FBF7F2',
  card: '#FFFFFF',
  elevated: '#F3ECE4',
  border: 'rgba(74,18,28,0.14)',
  borderStrong: 'rgba(74,18,28,0.28)',
  primary: '#A3283B',
  primaryText: '#931E30',
  primarySoft: 'rgba(163,40,59,0.10)',
  green: '#047857',
  greenSoft: 'rgba(4,120,87,0.10)',
  pillGreen: '#047857',
  amber: '#92400E',
  amberSoft: 'rgba(180,83,9,0.10)',
  red: '#B91C1C',
  redText: '#B91C1C',
  redSoft: 'rgba(185,28,28,0.09)',
  pillRed: '#B91C1C',
  blueSoft: 'rgba(163,40,59,0.08)',
  accentPink: '#B82D42',
  accentViolet: '#8A1C2E',
  accentIndigo: '#5E101E',
  violet: '#8B2D4E',
  violetText: '#8B2D4E',
  violetSoft: 'rgba(139,45,78,0.11)',
  glow: 'rgba(163,40,59,0.10)',
  beige: '#8A5A2B',
  beigeSoft: 'rgba(138,90,43,0.12)',
  sand: '#8A5A2B',
  headerBg: 'rgba(251,247,242,0.92)',
  footerBg: 'rgba(251,247,242,0.96)',
  inputBg: '#FFFFFF',
  subtleSurface: 'rgba(33,13,18,0.03)',
  focusRing: '#931E30',
};

export const colors: ThemeColors = darkColors;

export const getPalette = (mode: ThemeMode): ThemeColors => (mode === 'light' ? lightColors : darkColors);

export const accentGradient = [colors.accentPink, colors.accentViolet, colors.accentIndigo] as const;
export const getAccentGradient = (palette: ThemeColors) =>
  [palette.accentPink, palette.accentViolet, palette.accentIndigo] as const;

export const heroGlowGradient = [
  'rgba(147,30,48,0.55)',
  'rgba(107,19,34,0.25)',
  'rgba(26,9,13,0.00)',
] as const;

export const lightHeroGlowGradient = [
  'rgba(163,40,59,0.14)',
  'rgba(138,90,43,0.07)',
  'rgba(251,247,242,0.00)',
] as const;

// Soft warm burgundy glow for primary buttons and highlighted elements
export const glowShadow = Platform.select<ViewStyle>({
  web: { borderRadius: 999, boxShadow: '0 12px 30px -6px rgba(147,30,48,0.45), 0 2px 10px rgba(147,30,48,0.25)' } as any,
  default: { shadowColor: colors.accentViolet, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.45, shadowRadius: 24, elevation: 8 },
}) as ViewStyle;

export const cardShadow = Platform.select<ViewStyle>({
  web: { boxShadow: '0 10px 30px rgba(0,0,0,0.35)' },
  default: { shadowColor: '#000000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 22, elevation: 4 },
}) as ViewStyle;

export const tokens = {
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 40 },
  radius: { sm: 10, md: 14, lg: 18, pill: 999 },
  type: { caption: 11, body: 15, label: 17, title: 22, display: 30, hero: 46 },
  motion: { fast: 150, normal: 220 },
  font: {
    display: FONT_FAMILIES.display,
    displayItalic: FONT_FAMILIES.displayItalic,
    body: FONT_FAMILIES.body,
    bodyItalic: FONT_FAMILIES.bodyItalic,
    bodyMedium: FONT_FAMILIES.bodyMedium,
    bodySemiBold: FONT_FAMILIES.bodySemiBold,
    bodyBold: FONT_FAMILIES.bodyBold,
    bodyExtraBold: FONT_FAMILIES.bodyExtraBold,
    light: FONT_FAMILIES.body,
    mono: FONT_FAMILIES.mono,
    monoMedium: FONT_FAMILIES.monoMedium,
    monoBold: FONT_FAMILIES.monoBold,
  },
  gradient: accentGradient,
};

// Pressable style callbacks receive `hovered` at runtime on web even though the
// core types omit it; use this wider param type where hover styling is needed.
export type PressableStyleState = { pressed: boolean; hovered?: boolean; focused?: boolean };

export const createCommonStyles = (palette: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  card: { backgroundColor: palette.card, borderColor: palette.border, borderRadius: tokens.radius.lg, borderWidth: 1, padding: 18 },
  eyebrow: { color: palette.primaryText, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 2.2, textTransform: 'uppercase' },
  h1: { color: palette.ink, fontFamily: tokens.font.display, fontSize: tokens.type.hero, letterSpacing: -1.6, lineHeight: 48 },
  h2: { color: palette.ink, fontFamily: tokens.font.display, fontSize: tokens.type.title, letterSpacing: -0.5 },
  body: { color: palette.muted, fontFamily: tokens.font.body, fontSize: tokens.type.body, lineHeight: 24 },
  buttonText: { color: palette.onPrimary, fontFamily: tokens.font.bodySemiBold, fontSize: tokens.type.body },
  // Status chip: small pill with a colored dot and monospace uppercase text.
  chipRow: { alignSelf: 'flex-start', alignItems: 'center', backgroundColor: palette.card, borderColor: palette.border, borderRadius: tokens.radius.pill, borderWidth: 1, flexDirection: 'row', gap: 7, paddingHorizontal: 12, paddingVertical: 6 },
  chipDot: { backgroundColor: palette.green, borderRadius: tokens.radius.pill, height: 6, width: 6 },
  chipText: { color: palette.muted, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase' },
});

export const commonStyles = createCommonStyles(darkColors);

import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileUp,
  FolderOpen,
  GraduationCap,
  KeyRound,
  Layers,
  Library,
  Play,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { Easing, FadeInUp, useReducedMotion, useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { HomeBackdrop } from '../components/Backdrop';
import { BrandLogo } from '../components/BrandLogo';
import { Icon } from '../components/Icon';
import { ThemeToggle } from '../components/ThemeToggle';
import { glowShadow, PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';
import { ProcessingSource, SavedTest } from '../models';

type Props = {
  onStart: (source: ProcessingSource) => void;
  onDemo: () => void;
  onLibrary: () => void;
  onOpenTest: (test: SavedTest) => void;
  hasResume: boolean;
  tests: SavedTest[];
};

export const HomeScreen = ({ onStart, onDemo, onLibrary, onOpenTest, hasResume, tests }: Props) => {
  const { isDark, colors, commonStyles, accentGradient } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const lineScale = useSharedValue(reducedMotion ? 1 : 0);
  const isDesktop = width >= 960;
  const isTablet = width >= 640 && width < 960;
  const padding = width >= 1400 ? 56 : width >= 900 ? 36 : 20;

  const [selectedPreset, setSelectedPreset] = useState<string>('jee');

  const entry = (delay: number) =>
    reducedMotion ? undefined : FadeInUp.duration(650).delay(delay).easing(Easing.bezier(0.22, 1, 0.36, 1));
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: lineScale.value }] }));

  useEffect(() => {
    if (!reducedMotion) {
      lineScale.value = withTiming(1, { duration: 700, easing: Easing.bezier(0.22, 1, 0.36, 1) });
    }
  }, [reducedMotion]);

  const EXAM_PRESETS = [
    {
      id: 'jee',
      name: 'JEE Main & Adv.',
      duration: '180 min',
      marking: '+4 / -1',
      pattern: 'Single & Numerical',
      icon: Award,
    },
    {
      id: 'neet',
      name: 'NEET UG',
      duration: '200 min',
      marking: '+4 / -1',
      pattern: 'Physics, Chem, Bio',
      icon: GraduationCap,
    },
    {
      id: 'gate',
      name: 'GATE / Tech',
      duration: '180 min',
      marking: '+1 / -0.33',
      pattern: 'MCQ, MSQ & NAT',
      icon: Sliders,
    },
    {
      id: 'practice',
      name: 'Untimed Practice',
      duration: 'Untimed',
      marking: '+1 / 0 penalty',
      pattern: 'Mistake tracking mode',
      icon: Clock,
    },
  ];

  return (
    <SafeAreaView style={commonStyles.screen}>
      <HomeBackdrop />
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: padding }]} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          {/* Top Bar Navigation */}
          <Animated.View entering={entry(0)} style={styles.topRow}>
            <View style={styles.wordmark}>
              <LinearGradient colors={accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mark}>
                <BrandLogo color={colors.onPrimary} size={20} strokeWidth={1.9} />
              </LinearGradient>
              <Text style={styles.wordmarkText}>Paper2CBT</Text>
            </View>

            <View style={styles.topNavRight}>
              <Pressable
                accessibilityRole="button"
                onPress={onDemo}
                style={({ hovered }: PressableStyleState) => [styles.demoPill, hovered && styles.demoPillHover]}
              >
                <Icon icon={Sparkles} size={14} color={colors.beige} />
                <Text style={styles.demoPillText}>Benchmark Test</Text>
              </Pressable>

              <ThemeToggle />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open test library"
                onPress={onLibrary}
                style={({ hovered }: PressableStyleState) => [styles.libraryButton, hovered && styles.libraryButtonHover]}
              >
                <Icon icon={Library} size={18} color={colors.ink} />
                {tests.length > 0 ? (
                  <View style={styles.libraryBadge}>
                    <Text style={styles.libraryBadgeText}>{tests.length}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          </Animated.View>

          {/* Hero Statement */}
          <View style={styles.hero}>
            <View style={styles.mask}>
              <Animated.Text entering={entry(80)} style={styles.headline}>
                Turn printed papers into
              </Animated.Text>
            </View>
            <View style={styles.mask}>
              <Animated.Text entering={entry(160)} style={styles.headline}>
                <Text style={styles.accentHeadline}>authentic CBT tests.</Text>
              </Animated.Text>
              <Animated.View style={[styles.underline, lineStyle]} />
            </View>
            <Animated.Text entering={entry(240)} style={styles.lede}>
              Scan question sheets or import PDFs. Auto-crops questions, detects complex formulas and diagrams, and simulates an authentic timed CBT test environment.
            </Animated.Text>
          </View>

          {/* SECTION 1: THE INTAKE SUITE */}
          <Animated.View entering={entry(320)} style={styles.bentoSection}>
            <View style={styles.sectionHeaderWrap}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Choose your intake method</Text>
            </View>

            {/* Featured Spotlight Card: Camera Scanner */}
            <View style={styles.featuredSpotlightCard}>
              <LinearGradient
                colors={
                  isDark
                    ? ['rgba(196, 61, 82, 0.24)', 'rgba(107, 19, 34, 0.10)', 'rgba(26, 9, 13, 0.95)']
                    : ['rgba(163, 40, 59, 0.10)', 'rgba(138, 90, 43, 0.05)', '#FFFFFF']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.spotlightGradient}
              >
                <View style={styles.spotlightHeader}>
                  <View style={styles.recommendedBadge}>
                    <Icon icon={Sparkles} size={12} color={colors.onPrimary} />
                    <Text style={styles.recommendedBadgeText}>RECOMMENDED</Text>
                  </View>
                  <Text style={styles.spotlightTitle}>Scan Paper or Question Booklet</Text>
                  <Text style={styles.spotlightDesc}>
                    Capture multi-page exam booklets directly. Advanced vision processing crops question boundaries, preserves diagrams, and converts chemical equations and math formulas cleanly.
                  </Text>
                </View>

                <View style={styles.spotlightFeaturesRow}>
                  <View style={styles.featureItem}>
                    <Icon icon={CheckCircle2} size={15} color={colors.green} />
                    <Text style={styles.featureItemText}>Multi-page camera scan</Text>
                  </View>
                  <View style={styles.featureItem}>
                    <Icon icon={CheckCircle2} size={15} color={colors.green} />
                    <Text style={styles.featureItemText}>LaTeX & Chemistry formula OCR</Text>
                  </View>
                  <View style={styles.featureItem}>
                    <Icon icon={CheckCircle2} size={15} color={colors.green} />
                    <Text style={styles.featureItemText}>Inline diagram preservation</Text>
                  </View>
                </View>

                <View style={styles.spotlightActionRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onStart('scan')}
                    style={({ hovered, pressed }: PressableStyleState) => [
                      styles.spotlightCta,
                      glowShadow,
                      hovered && styles.spotlightCtaHover,
                      pressed && styles.pressed,
                    ]}
                  >
                    <LinearGradient colors={accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.spotlightCtaInner}>
                      <Icon icon={ScanLine} color={colors.onPrimary} size={18} />
                      <Text style={styles.spotlightCtaText}>Start paper scan</Text>
                      <Icon icon={ArrowRight} color={colors.onPrimary} size={16} />
                    </LinearGradient>
                  </Pressable>
                </View>
              </LinearGradient>
            </View>

            {/* Companion Cards: PDF, Answer Key, Benchmark Demo */}
            <View style={[styles.companionGrid, isTablet && styles.companionGridTablet, isDesktop && styles.companionGridRow]}>
              {/* Card 2: PDF Document Upload */}
              <Pressable
                accessibilityRole="button"
                onPress={() => onStart('upload')}
                style={({ hovered }: PressableStyleState) => [
                  styles.companionCard,
                  isTablet && styles.companionCardTablet,
                  hovered && styles.companionCardHover,
                ]}
              >
                <View style={styles.companionTop}>
                  <View style={styles.companionIconBox}>
                    <Icon icon={FileUp} size={20} color={colors.primaryText} />
                  </View>
                </View>
                <Text style={styles.companionTitle}>Upload PDF Document</Text>
                <Text style={styles.companionText}>
                  Ideal for past papers, coaching institute test series, or multi-page PDF booklets.
                </Text>
                <View style={styles.companionFooter}>
                  <Text style={styles.companionActionText}>Select files</Text>
                  <Icon icon={ArrowUpRight} size={15} color={colors.primaryText} />
                </View>
              </Pressable>

              {/* Card 3: Attach Answer Key */}
              <Pressable
                accessibilityRole="button"
                onPress={() => onStart('answer-key')}
                style={({ hovered }: PressableStyleState) => [
                  styles.companionCard,
                  isTablet && styles.companionCardTablet,
                  hovered && styles.companionCardHover,
                ]}
              >
                <View style={styles.companionTop}>
                  <View style={styles.companionIconBox}>
                    <Icon icon={KeyRound} size={20} color={colors.beige} />
                  </View>
                </View>
                <Text style={styles.companionTitle}>Attach Answer Key / OMR</Text>
                <Text style={styles.companionText}>
                  Import official answer key images, text lists, or PDFs for automated instant scoring.
                </Text>
                <View style={styles.companionFooter}>
                  <Text style={styles.companionActionText}>Add scoring key</Text>
                  <Icon icon={ArrowUpRight} size={15} color={colors.beige} />
                </View>
              </Pressable>

              {/* Card 4: Benchmark Demo Exam */}
              <Pressable
                accessibilityRole="button"
                onPress={onDemo}
                style={({ hovered }: PressableStyleState) => [
                  styles.companionCard,
                  isTablet && styles.companionCardTablet,
                  styles.demoCardBorder,
                  hovered && styles.companionCardHover,
                ]}
              >
                <View style={styles.companionTop}>
                  <View style={[styles.companionIconBox, styles.demoIconBox]}>
                    <Icon icon={Play} size={18} color={colors.green} />
                  </View>
                </View>
                <Text style={styles.companionTitle}>Try 3 Demo Exams</Text>
                <Text style={styles.companionText}>
                  Pick from JEE Main, NEET UG, or Advanced problem sets with full step-by-step solutions — no setup required.
                </Text>
                <View style={styles.companionFooter}>
                  <Text style={[styles.companionActionText, { color: colors.green }]}>Browse demo exams</Text>
                  <Icon icon={ArrowUpRight} size={15} color={colors.green} />
                </View>
              </Pressable>
            </View>
          </Animated.View>

          {/* SECTION 2: STANDARDIZED EXAMINATION PRESETS */}
          <Animated.View entering={entry(400)} style={styles.sectionWrap}>
            <View style={styles.sectionHeaderWrap}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Simulate Official Testing Patterns</Text>
            </View>

            <View style={[styles.presetsGrid, isTablet && styles.presetsGridTablet, isDesktop && styles.presetsGridRow]}>
              {EXAM_PRESETS.map((preset) => {
                const isSelected = selectedPreset === preset.id;
                const PresetIcon = preset.icon;
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`${preset.name}, ${preset.duration}, ${preset.marking}`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => setSelectedPreset(preset.id)}
                    style={({ hovered }: PressableStyleState) => [
                      styles.presetCard,
                      isTablet && styles.presetCardTablet,
                      isSelected && styles.presetCardActive,
                      hovered && !isSelected && styles.presetCardHover,
                    ]}
                  >
                    <View style={styles.presetTop}>
                      <View style={[styles.presetIconWrap, isSelected && styles.presetIconWrapActive]}>
                        <Icon icon={PresetIcon} size={18} color={isSelected ? colors.primaryText : colors.muted} />
                      </View>
                    </View>
                    <Text numberOfLines={1} style={styles.presetName}>{preset.name}</Text>
                    
                    <View style={styles.presetMetaRow}>
                      <View style={styles.presetChip}>
                        <Icon icon={Clock} size={11} color={colors.beige} />
                        <Text style={styles.presetChipText}>{preset.duration}</Text>
                      </View>
                      <View style={styles.presetChip}>
                        <Text style={styles.presetChipText}>{preset.marking}</Text>
                      </View>
                    </View>

                    <Text numberOfLines={1} style={styles.presetDesc}>{preset.pattern}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>

          {/* SECTION 3: 3-STEP EDITORIAL WORKFLOW */}
          <Animated.View entering={entry(480)} style={styles.sectionWrap}>
            <View style={styles.sectionHeaderWrap}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>From Paper to CBT in Three Steps</Text>
            </View>

            <View style={[styles.workflowGrid, isDesktop && styles.workflowGridRow]}>
              <View style={styles.workflowStep}>
                <View style={styles.stepNumberBadge}>
                  <Text style={styles.stepNumberText}>01</Text>
                </View>
                <Text style={styles.stepTitle}>Scan & Segment</Text>
                <Text style={styles.stepDesc}>
                  Capture printed question papers or upload PDFs. Smart boundary cropping isolates questions, formulas, and diagrams cleanly.
                </Text>
              </View>

              <View style={[styles.workflowDivider, isDesktop && styles.workflowDividerHorizontal]} />

              <View style={styles.workflowStep}>
                <View style={styles.stepNumberBadge}>
                  <Text style={styles.stepNumberText}>02</Text>
                </View>
                <Text style={styles.stepTitle}>Verify & Refine</Text>
                <Text style={styles.stepDesc}>
                  AI parses options, question types, and chemical formulas. Review everything side-by-side with your original scan and edit freely.
                </Text>
              </View>

              <View style={[styles.workflowDivider, isDesktop && styles.workflowDividerHorizontal]} />

              <View style={styles.workflowStep}>
                <View style={styles.stepNumberBadge}>
                  <Text style={styles.stepNumberText}>03</Text>
                </View>
                <Text style={styles.stepTitle}>Authentic CBT Exam</Text>
                <Text style={styles.stepDesc}>
                  Practice under real exam pressure with a countdown clock, question palette, marked-for-review tags, and auto-generated revision notes.
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* SECTION 4: CORE CAPABILITIES HIGHLIGHT */}
          <Animated.View entering={entry(540)} style={styles.sectionWrap}>
            <View style={styles.sectionHeaderWrap}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Engineered for High-Stakes Practice</Text>
            </View>

            <View style={[styles.featuresGrid, (isDesktop || isTablet) && styles.featuresGrid3Col]}>
              <View style={styles.featureCard}>
                <View style={styles.featureCardIcon}>
                  <Icon icon={Layers} size={20} color={colors.primaryText} />
                </View>
                <Text style={styles.featureCardTitle}>Authentic CBT Palette</Text>
                <Text style={styles.featureCardText}>
                  Answered (green), marked for review (wine rose), and unanswered questions are clearly distinguished, identical to NTA and Prometric test centers.
                </Text>
              </View>

              <View style={styles.featureCard}>
                <View style={styles.featureCardIcon}>
                  <Icon icon={BookOpen} size={20} color={colors.beige} />
                </View>
                <Text style={styles.featureCardTitle}>Active Revision Notebook</Text>
                <Text style={styles.featureCardText}>
                  Every question you answer incorrectly or skip is automatically saved into a dedicated mistake notebook with full explanations for targeted re-testing.
                </Text>
              </View>

              <View style={styles.featureCard}>
                <View style={styles.featureCardIcon}>
                  <Icon icon={ShieldCheck} size={20} color={colors.green} />
                </View>
                <Text style={styles.featureCardTitle}>Private & Local Storage</Text>
                <Text style={styles.featureCardText}>
                  Your imported questions, answer keys, and test history are persisted securely on your device. You can practice without external cloud lock-in.
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* SECTION 5: RECENT PAPERS / SAVED ASSESSMENTS */}
          <Animated.View entering={entry(600)} style={[styles.sectionWrap, styles.recentSectionWrap]}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.recentSectionTitle}>Recent Tests & Papers</Text>
              <Pressable accessibilityRole="button" onPress={onLibrary} style={styles.viewLibraryLink}>
                <Text style={styles.sectionAction}>View all ({tests.length})</Text>
                <Icon icon={ArrowRight} size={14} color={colors.primaryText} />
              </Pressable>
            </View>

            {hasResume ? (
              <Pressable
                accessibilityRole="button"
                onPress={onDemo}
                style={({ hovered }: PressableStyleState) => [styles.resumeCard, hovered && styles.resumeCardHover]}
              >
                <View style={styles.resumeIconWrap}>
                  <Icon icon={RotateCw} size={18} color={colors.onPrimary} />
                </View>
                <View style={styles.resumeCopy}>
                  <Text style={styles.resumeTitle}>Resume previous examination in progress</Text>
                  <Text style={styles.resumeMeta}>Your answers and remaining timer state are saved safely on this device.</Text>
                </View>
                <Icon icon={ArrowRight} size={18} color={colors.primaryText} />
              </Pressable>
            ) : null}

            {tests.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconBox}>
                  <Icon icon={FolderOpen} color={colors.subtle} size={24} />
                </View>
                <Text style={styles.emptyTitle}>No saved test papers yet</Text>
                <Text style={styles.emptySubtitle}>
                  Scan a paper, upload a PDF, or run our sample benchmark exam to populate your library.
                </Text>
                <Pressable accessibilityRole="button" onPress={onDemo} style={styles.emptyButton}>
                  <Text style={styles.emptyButtonText}>Try benchmark demo paper</Text>
                  <Icon icon={ArrowRight} size={14} color={colors.primaryText} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.recentList}>
                {tests.slice(0, 4).map((test, index) => (
                  <Pressable
                    key={test.id}
                    accessibilityRole="button"
                    onPress={() => onOpenTest(test)}
                    style={({ hovered }: PressableStyleState) => [styles.testRow, hovered && styles.testRowHover]}
                  >
                    <Text style={styles.testIndex}>{String(index + 1).padStart(2, '0')}</Text>
                    <View style={styles.testCopy}>
                      <Text numberOfLines={1} style={styles.testTitle}>
                        {test.title}
                      </Text>
                      <View style={styles.testDetailsRow}>
                        <Text style={styles.testMeta}>{test.questions.length} questions</Text>
                        <Text style={styles.testMetaDot}>·</Text>
                        <Text style={[styles.testModeBadge, test.mode === 'graded' && styles.testModeBadgeGraded]}>
                          {test.mode === 'graded' ? 'Scored' : 'Practice'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.testActionPill}>
                      <Text style={styles.testActionPillText}>Open</Text>
                      <Icon icon={ArrowUpRight} color={colors.muted} size={14} />
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </Animated.View>

          {/* Academic Footer */}
          <View style={styles.footerWrap}>
            <View style={styles.footerTop}>
              <View style={styles.wordmark}>
                <LinearGradient colors={accentGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.markSmall}>
                  <BrandLogo color={colors.onPrimary} size={16} strokeWidth={2} />
                </LinearGradient>
                <Text style={styles.footerBrand}>Paper2CBT</Text>
              </View>
              <Text style={styles.footerCopy}>All assessment data is stored locally on your device.</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingBottom: 64, paddingTop: 20 },
  container: { alignSelf: 'center', maxWidth: 1240, width: '100%' },

  // Top Nav
  topRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 48 },
  wordmark: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  mark: { alignItems: 'center', borderRadius: 9, height: 32, justifyContent: 'center', width: 32 },
  markSmall: { alignItems: 'center', borderRadius: 8, height: 26, justifyContent: 'center', width: 26 },
  markText: { color: colors.onPrimary, fontFamily: tokens.font.bodyBold, fontSize: 16 },
  markTextSmall: { color: colors.onPrimary, fontFamily: tokens.font.bodyBold, fontSize: 13 },
  wordmarkText: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 17, letterSpacing: -0.3 },
  topNavRight: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  demoPill: {
    alignItems: 'center',
    backgroundColor: colors.beigeSoft,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  demoPillHover: {
    backgroundColor: colors.elevated,
    borderColor: colors.beige,
  },
  demoPillText: { color: colors.beige, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  libraryButton: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    position: 'relative',
    width: 44,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  libraryButtonHover: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
  libraryBadge: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    height: 16,
    justifyContent: 'center',
    minWidth: 16,
    paddingHorizontal: 4,
    position: 'absolute',
    right: -4,
    top: -4,
  },
  libraryBadgeText: { color: colors.onPrimary, fontFamily: tokens.font.monoBold, fontSize: 9 },

  // Hero Section
  hero: { maxWidth: 860, paddingBottom: 40 },
  mask: { overflow: 'hidden', position: 'relative' },
  headline: {
    color: colors.ink,
    fontFamily: tokens.font.display,
    fontSize: Platform.OS === 'web' ? ('clamp(38px, 5.2vw, 76px)' as any) : 40,
    letterSpacing: Platform.OS === 'web' ? ('-0.035em' as any) : -1.6,
    lineHeight: Platform.OS === 'web' ? ('1.06' as any) : 44,
  },
  accentHeadline: { color: colors.beige, fontFamily: tokens.font.display },
  underline: {
    backgroundColor: colors.beige,
    bottom: 4,
    height: 2,
    left: 0,
    position: 'absolute',
    transformOrigin: 'left',
    width: Platform.OS === 'web' ? ('min(220px, 52vw)' as any) : 180,
  },
  lede: {
    color: colors.muted,
    fontFamily: tokens.font.body,
    fontSize: 16,
    lineHeight: 25,
    marginTop: 20,
    maxWidth: 620,
  },

  // Bento Intake Section
  bentoSection: { marginVertical: 12 },
  sectionHeaderWrap: { marginBottom: 18 },
  sectionTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 22, letterSpacing: -0.4 },

  featuredSpotlightCard: {
    backgroundColor: colors.card,
    borderColor: 'rgba(163, 40, 59, 0.3)',
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    marginBottom: 14,
    overflow: 'hidden',
  },
  spotlightGradient: { padding: 26 },
  spotlightHeader: { maxWidth: 740 },
  recommendedBadge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: tokens.radius.pill,
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  recommendedBadgeText: { color: colors.onPrimary, fontFamily: tokens.font.monoBold, fontSize: 10, letterSpacing: 1 },
  spotlightTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 24, letterSpacing: -0.4 },
  spotlightDesc: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 14, lineHeight: 22, marginTop: 8 },
  spotlightFeaturesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginVertical: 20 },
  featureItem: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  featureItemText: { color: colors.ink, fontFamily: tokens.font.bodyMedium, fontSize: 13 },
  spotlightActionRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  spotlightCta: {
    borderRadius: tokens.radius.pill,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        userSelect: 'none',
        transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.22s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  spotlightCtaInner: {
    alignItems: 'center',
    borderRadius: tokens.radius.pill,
    flexDirection: 'row',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 24,
  },
  spotlightCtaText: { color: colors.onPrimary, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  spotlightCtaHover: { transform: [{ scale: 1.02 }] },
  pressed: { transform: [{ scale: 0.98 }] },

  // Companion Cards Grid
  companionGrid: { gap: 12 },
  companionGridTablet: { flexDirection: 'row', flexWrap: 'wrap' },
  companionGridRow: { flexDirection: 'row' },
  companionCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'space-between',
    minHeight: 160,
    padding: 20,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  companionCardTablet: { flexBasis: '48%', minWidth: 260 },
  companionCardHover: {
    backgroundColor: 'rgba(245, 239, 235, 0.05)',
    borderColor: colors.borderStrong,
    transform: [{ translateY: -2 }],
  },
  demoCardBorder: { borderColor: 'rgba(46, 184, 117, 0.25)' },
  companionTop: { alignItems: 'center', flexDirection: 'row', marginBottom: 12 },
  companionIconBox: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: tokens.radius.sm,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  demoIconBox: { backgroundColor: colors.greenSoft },
  companionTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 16, letterSpacing: -0.2 },
  companionText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 18, marginTop: 6 },
  companionFooter: { alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 16 },
  companionActionText: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold, fontSize: 13 },

  // Presets Section
  sectionWrap: { borderTopColor: colors.border, borderTopWidth: 1, marginTop: 36, paddingTop: 30 },
  presetsGrid: { gap: 12 },
  presetsGridTablet: { flexDirection: 'row', flexWrap: 'wrap' },
  presetsGridRow: { flexDirection: 'row' },
  presetCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    padding: 16,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  presetCardTablet: { flexBasis: '48%', minWidth: 240 },
  presetCardActive: {
    backgroundColor: 'rgba(163, 40, 59, 0.1)',
    borderColor: colors.primary,
  },
  presetCardHover: {
    backgroundColor: colors.elevated,
    borderColor: colors.borderStrong,
  },
  presetTop: { alignItems: 'center', flexDirection: 'row', marginBottom: 10 },
  presetIconWrap: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.05)',
    borderRadius: tokens.radius.sm,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  presetIconWrapActive: { backgroundColor: colors.primarySoft },
  presetName: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 15 },
  presetMetaRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 },
  presetChip: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  presetChipText: { color: colors.beige, fontFamily: tokens.font.mono, fontSize: 11 },
  presetDesc: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12 },

  // Workflow Pipeline Section
  workflowGrid: { gap: 14 },
  workflowGridRow: { alignItems: 'center', flexDirection: 'row' },
  workflowStep: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flex: 1,
    padding: 20,
  },
  stepNumberBadge: {
    alignItems: 'center',
    backgroundColor: 'rgba(229, 195, 158, 0.12)',
    borderColor: 'rgba(229, 195, 158, 0.28)',
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    height: 28,
    justifyContent: 'center',
    marginBottom: 12,
    width: 34,
  },
  stepNumberText: { color: colors.beige, fontFamily: tokens.font.monoBold, fontSize: 11 },
  stepTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 15 },
  stepDesc: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 19, marginTop: 6 },
  workflowDivider: { backgroundColor: colors.border, height: 1, width: '100%' },
  workflowDividerHorizontal: { height: 50, width: 1 },

  // Features Grid
  featuresGrid: { gap: 12 },
  featuresGrid3Col: { flexDirection: 'row' },
  featureCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flex: 1,
    padding: 18,
  },
  featureCardIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderRadius: tokens.radius.sm,
    height: 36,
    justifyContent: 'center',
    marginBottom: 12,
    width: 36,
  },
  featureCardTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 15 },
  featureCardText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 18, marginTop: 5 },

  // Recent Section
  recentSectionWrap: { marginTop: 36 },
  sectionHeader: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  recentSectionTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 20, letterSpacing: -0.3 },
  viewLibraryLink: { alignItems: 'center', flexDirection: 'row', gap: 5, minHeight: 44, paddingHorizontal: 4 },
  sectionAction: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold, fontSize: 13 },

  resumeCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(163, 40, 59, 0.12)',
    borderColor: 'rgba(163, 40, 59, 0.35)',
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    padding: 16,
  },
  resumeCardHover: { backgroundColor: 'rgba(163, 40, 59, 0.18)' },
  resumeIconWrap: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: tokens.radius.pill,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  resumeCopy: { flex: 1 },
  resumeTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 14 },
  resumeMeta: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginTop: 2 },

  emptyCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    padding: 32,
  },
  emptyIconBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderRadius: tokens.radius.pill,
    height: 48,
    justifyContent: 'center',
    marginBottom: 12,
    width: 48,
  },
  emptyTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 15 },
  emptySubtitle: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 18, marginTop: 5, textAlign: 'center', maxWidth: 420 },
  emptyButton: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyButtonText: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold, fontSize: 12 },

  recentList: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  testRow: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    minHeight: 64,
    paddingHorizontal: 18,
    paddingVertical: 12,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'background-color 0.15s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  testRowHover: { backgroundColor: 'rgba(245, 239, 235, 0.04)' },
  testIndex: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 12, width: 32 },
  testCopy: { flex: 1, marginRight: 10 },
  testTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 14 },
  testDetailsRow: { alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 3 },
  testMeta: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 11 },
  testMetaDot: { color: colors.subtle, fontSize: 12 },
  testModeBadge: { color: colors.beige, fontFamily: tokens.font.mono, fontSize: 10 },
  testModeBadgeGraded: { color: colors.green },
  testActionPill: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  testActionPillText: { color: colors.muted, fontFamily: tokens.font.bodyMedium, fontSize: 11 },

  // Academic Footer
  footerWrap: { borderTopColor: colors.border, borderTopWidth: 1, marginTop: 48, paddingTop: 24 },
  footerTop: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  footerBrand: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  footerCopy: { color: colors.subtle, fontFamily: tokens.font.body, fontSize: 12 },
});

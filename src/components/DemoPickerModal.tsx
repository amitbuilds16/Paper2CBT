import React, { useMemo } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Clock, Sparkles, X } from 'lucide-react-native';
import { DemoTest } from '../data/sampleTest';
import { Icon } from './Icon';
import { PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  visible: boolean;
  tests: DemoTest[];
  onClose: () => void;
  onSelect: (demo: DemoTest) => void;
};

export const DemoPickerModal = ({ visible, tests, onClose, onSelect }: Props) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Close demo picker" onPress={onClose} style={styles.backdrop}>
        <Pressable onPress={(event) => event.stopPropagation()} style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <View style={styles.eyebrowRow}>
                <Icon icon={Sparkles} size={13} color={colors.beige} />
                <Text style={styles.eyebrow}>OFFLINE LIVE DEMOS</Text>
              </View>
              <Text accessibilityRole="header" style={styles.title}>Choose a Demo Exam</Text>
              <Text style={styles.subtitle}>
                No API key or setup needed. Every demo includes pre-filled step-by-step solutions.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close demo picker"
              onPress={onClose}
              style={({ hovered, pressed }: PressableStyleState) => [
                styles.closeButton,
                (hovered || pressed) && styles.closeButtonActive,
              ]}
            >
              <Icon icon={X} size={18} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {tests.map((demo) => (
              <Pressable
                key={demo.id}
                accessibilityRole="button"
                accessibilityLabel={`Launch ${demo.title}, ${demo.questions.length} questions, ${demo.durationMinutes} minutes`}
                onPress={() => onSelect(demo)}
                style={({ hovered, pressed }: PressableStyleState) => [
                  styles.card,
                  (hovered || pressed) && styles.cardHover,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.tagPill}>
                    <Text style={styles.tagText}>{demo.shortTag}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Icon icon={Clock} size={12} color={colors.muted} />
                    <Text style={styles.metaText}>{demo.durationMinutes} min · {demo.markingLabel}</Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{demo.title}</Text>
                <Text style={styles.cardDesc}>{demo.description}</Text>

                <View style={styles.cardFooter}>
                  <View style={styles.highlights}>
                    {demo.highlights.map((item) => (
                      <View key={item} style={styles.highlightChip}>
                        <Text style={styles.highlightText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.launchRow}>
                    <Text style={styles.launchText}>Start</Text>
                    <Icon icon={ArrowRight} size={14} color={colors.primaryText} />
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      alignItems: 'center',
      backgroundColor: 'rgba(10, 4, 6, 0.72)',
      flex: 1,
      justifyContent: 'center',
      padding: 16,
    },
    sheet: {
      backgroundColor: colors.background,
      borderColor: colors.borderStrong,
      borderRadius: tokens.radius.lg,
      borderWidth: 1,
      maxHeight: '90%',
      maxWidth: 680,
      padding: 20,
      width: '100%',
    },
    header: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: 12,
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    headerCopy: { flex: 1, minWidth: 0 },
    eyebrowRow: { alignItems: 'center', flexDirection: 'row', gap: 6, marginBottom: 6 },
    eyebrow: { color: colors.beige, fontFamily: tokens.font.monoBold, fontSize: 10, letterSpacing: 1.4 },
    title: { color: colors.ink, fontFamily: tokens.font.display, fontSize: 22, letterSpacing: -0.4 },
    subtitle: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 13, lineHeight: 19, marginTop: 4 },
    closeButton: {
      alignItems: 'center',
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderRadius: tokens.radius.pill,
      borderWidth: 1,
      height: 44,
      justifyContent: 'center',
      width: 44,
      ...Platform.select({
        web: { cursor: 'pointer', transition: 'all 0.16s ease' } as any,
      }),
    },
    closeButtonActive: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
    list: { gap: 12, paddingBottom: 4 },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderRadius: tokens.radius.md,
      borderWidth: 1,
      gap: 8,
      padding: 16,
      ...Platform.select({
        web: { cursor: 'pointer', transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)' } as any,
      }),
    },
    cardHover: {
      backgroundColor: colors.elevated,
      borderColor: colors.primary,
    },
    pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
    cardTop: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
    tagPill: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.borderStrong,
      borderRadius: tokens.radius.pill,
      borderWidth: 1,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    tagText: { color: colors.primaryText, fontFamily: tokens.font.monoBold, fontSize: 10, letterSpacing: 1 },
    metaRow: { alignItems: 'center', flexDirection: 'row', gap: 5 },
    metaText: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 11 },
    cardTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 16, letterSpacing: -0.2 },
    cardDesc: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 13, lineHeight: 19 },
    cardFooter: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginTop: 4 },
    highlights: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    highlightChip: {
      backgroundColor: colors.beigeSoft,
      borderRadius: tokens.radius.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    highlightText: { color: colors.beige, fontFamily: tokens.font.monoMedium, fontSize: 10 },
    launchRow: { alignItems: 'center', flexDirection: 'row', gap: 4 },
    launchText: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold, fontSize: 13 },
  });

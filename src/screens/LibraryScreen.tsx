import React, { useMemo } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowUpRight, BookOpen, FileText, FolderOpen } from 'lucide-react-native';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { PrimaryButton } from '../components/PrimaryButton';
import { SavedTest } from '../models';
import { PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = { tests: SavedTest[]; onBack: () => void; onOpen: (test: SavedTest) => void; onDemo: () => void };

export const LibraryScreen = ({ tests, onBack, onOpen, onDemo }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader onBack={onBack} subtitle={`${tests.length} SAVED TESTS`} title="Test library" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.container}>
          <View style={styles.header}><View><Text style={commonStyles.eyebrow}>Your workspace</Text><Text accessibilityRole="header" style={styles.title}>Saved tests</Text></View><Text style={styles.count}>{tests.length.toString().padStart(2, '0')}</Text></View>
          {tests.length === 0 ? <View style={styles.empty}><Icon icon={FolderOpen} color={colors.subtle} size={28} /><Text style={styles.emptyTitle}>Your library is quiet</Text><Text style={styles.emptyText}>Imported tests and the demo are saved locally on this device.</Text><PrimaryButton label="Try demo test" onPress={onDemo} style={styles.emptyButton} /></View> : tests.map((test) => <Pressable key={test.id} accessibilityRole="button" accessibilityLabel={`Open ${test.title}, ${test.questions.length} questions`} onPress={() => onOpen(test)} style={({ hovered }: PressableStyleState) => [styles.card, hovered && styles.cardHover]}><View style={styles.icon}><Icon icon={test.source === 'demo' ? BookOpen : FileText} color={colors.primaryText} size={18} /></View><View style={styles.copy}><Text numberOfLines={1} style={styles.cardTitle}>{test.title}</Text><Text style={styles.meta}>{test.questions.length} questions · {test.mode === 'graded' ? 'Scored' : 'Practice'}</Text><Text style={styles.date}>{new Date(test.updatedAt).toLocaleDateString()}</Text></View><Icon icon={ArrowUpRight} color={colors.subtle} size={17} /></Pressable>)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { padding: 20, paddingBottom: 36 },
  container: { alignSelf: 'center', maxWidth: 840, width: '100%' },
  header: { alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  title: { color: colors.ink, fontFamily: tokens.font.display, fontSize: 26, letterSpacing: -0.6, marginTop: 8 },
  count: { color: colors.subtle, fontFamily: tokens.font.monoMedium, fontSize: 22, fontVariant: ['tabular-nums'] },
  card: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.md, borderWidth: 1, flexDirection: 'row', marginBottom: 10, minHeight: 76, paddingHorizontal: 14, paddingVertical: 10 },
  cardHover: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
  icon: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: tokens.radius.sm, height: 38, justifyContent: 'center', width: 38 },
  copy: { flex: 1, marginHorizontal: 11 },
  cardTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 14 },
  meta: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 4 },
  date: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, marginTop: 4 },
  empty: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, padding: 30 },
  emptyTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 16, marginTop: 11, textAlign: 'center' },
  emptyText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 19, marginTop: 7, textAlign: 'center' },
  emptyButton: { marginTop: 18 },
});

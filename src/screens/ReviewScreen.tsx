import React, { useMemo, useState } from 'react';
import { Image, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { AlertCircle, CheckCircle2, Clock, FileText, Gauge, ScanLine } from 'lucide-react-native';
import { AppHeader } from '../components/AppHeader';
import { MockDataBadge } from '../components/MockDataBadge';
import { hasMockQuestions } from '../services/mockData';
import { Icon } from '../components/Icon';
import { PrimaryButton } from '../components/PrimaryButton';
import { ProgressBar } from '../components/ProgressBar';
import { QuestionEditor } from '../components/QuestionEditor';
import { AnswerKeyData, AnswerKeyStatus, Question } from '../models';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  questions: Question[];
  answerKey?: AnswerKeyData;
  onAnswerKeyChange: (answerKey: AnswerKeyData) => void;
  onChange: (questions: Question[]) => void;
  onStartTest: (scored?: boolean, durationMinutes?: number) => void;
  onBack: () => void;
  hasAnswerKey: boolean;
  isDemo?: boolean;
};

export const ReviewScreen = ({ questions, answerKey, onAnswerKeyChange, onChange, onStartTest, onBack, hasAnswerKey, isDemo = false }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const isNarrow = width < 480;
  const [selectedDuration, setSelectedDuration] = useState(20);
  const [selectedScheme, setSelectedScheme] = useState<'jee' | 'neet' | 'gate' | 'practice'>('jee');

  const applyScheme = (scheme: 'jee' | 'neet' | 'gate' | 'practice') => {
    setSelectedScheme(scheme);
    const marks = scheme === 'gate' ? 1 : scheme === 'practice' ? 1 : 4;
    const penalty = scheme === 'gate' ? 0.25 : scheme === 'practice' ? 0 : 1;
    onChange(questions.map((q) => ({
      ...q,
      marks,
      negative: q.type === 'integer' ? 0 : penalty,
    })));
  };

  const reviewedCount = questions.filter((question) => question.confidence >= 75).length;
  const updateQuestion = (updated: Question) => onChange(questions.map((question) => question.id === updated.id ? updated : question));
  const sourceUri = questions.flatMap((question) => question.images || []).find((image) => image.uri)?.uri;
  const keyStatus = (question: Question, status?: AnswerKeyStatus, value?: string): AnswerKeyStatus => {
    if (!value?.trim()) return 'missing';
    if (status === 'conflict') return 'conflict';
    const expected: 'integer' | 'option' = question.type === 'integer' ? 'integer' : 'option';
    const entryKind = answerKey?.answers.find((entry) => entry.q === question.number)?.kind;
    return status === 'type_mismatch' || (entryKind !== undefined && entryKind !== expected) ? 'type_mismatch' : 'ok';
  };
  const unresolvedItems = answerKey
    ? questions.flatMap((question) => {
        const entry = answerKey.answers.find((item) => item.q === question.number);
        const status = keyStatus(question, entry?.status, entry?.value);
        return status === 'ok' ? [] : [{ number: question.number, status }];
      })
    : [];
  const unresolved = unresolvedItems.length > 0;
  const unresolvedSummary = unresolvedItems.map((item) => `Q${item.number} (${item.status.replace('_', ' ')})`).join(', ');
  const updateKey = (question: Question, value: string) => {
    if (!answerKey) return;
    const expected: 'integer' | 'option' = question.type === 'integer' ? 'integer' : 'option';
    const answers = answerKey.answers.some((entry) => entry.q === question.number)
      ? answerKey.answers.map((entry) => entry.q === question.number ? { ...entry, value, kind: expected, status: value.trim() ? 'ok' as const : 'missing' as const } : entry)
      : [...answerKey.answers, { q: question.number, value, kind: expected, confidence: 1, status: value.trim() ? 'ok' as const : 'missing' as const }];
    onAnswerKeyChange({ ...answerKey, answers, keyCount: answers.filter((entry) => entry.value.trim()).length });
  };
  const updateConfidence = (question: Question, value: string) => {
    if (!answerKey) return;
    const confidence = Math.max(0, Math.min(1, (Number(value) || 0) / 100));
    const answers = answerKey.answers.map((entry) => entry.q === question.number ? { ...entry, confidence } : entry);
    onAnswerKeyChange({ ...answerKey, answers });
  };
  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader onBack={onBack} subtitle="STEP 2 OF 3 · REVIEW" title="Review paper" />
      <View style={styles.progress}><View style={styles.progressInner}><ProgressBar progress={66} /><Text style={styles.progressText}>Review the structure before you practice</Text></View></View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <MockDataBadge variant={isDemo ? 'demo' : 'warning'} visible={hasMockQuestions(questions)} />
          <View style={styles.summary}><View style={styles.summaryIcon}><Icon icon={CheckCircle2} color={colors.green} size={19} /></View><View style={styles.summaryCopy}><Text style={styles.summaryTitle}>{questions.length} questions parsed</Text><Text style={styles.summarySubtitle}>{reviewedCount} high confidence · {questions.length - reviewedCount} to check</Text></View><Text style={styles.summaryMode}>{hasAnswerKey ? 'SCORED' : 'PRACTICE'}</Text></View>
          <Text style={styles.helper}>{hasAnswerKey ? 'The imported answer key is shown with a green check. Edit anything that does not match the source.' : 'No answer key was supplied. This test will run in practice mode without scoring.'}</Text>
          {answerKey ? <View style={styles.keyCard}><View style={styles.keyHeader}><View style={styles.keyHeaderCopy}><Text style={styles.columnLabel}>ANSWER KEY REVIEW</Text><Text style={styles.keyTitle}>{answerKey.keyCount}/{questions.length} key entries</Text></View><Text style={styles.keySource}>{answerKey.source || 'uploaded'}</Text></View><Text style={styles.keyHint}>Resolve missing, conflicting, or type-mismatched answers before starting a scored test.</Text>{questions.map((question) => { const entry = answerKey.answers.find((item) => item.q === question.number); const status = keyStatus(question, entry?.status, entry?.value); return <View key={`key-${question.id}`} style={[styles.keyRow, isNarrow && styles.keyRowWrap]}><Text style={styles.keyNumber}>Q{question.number}</Text><Text style={styles.keyType}>{question.type === 'integer' ? 'integer' : question.type === 'multiple' || question.type === 'multiple_choice' ? 'multiple' : 'single'}</Text><TextInput accessibilityLabel={`Answer key for question ${question.number}`} onChangeText={(value) => updateKey(question, value)} placeholder="Missing" placeholderTextColor={colors.subtle} style={[styles.keyInput, isNarrow && styles.keyInputNarrow, status === 'missing' && styles.missingInput, status === 'conflict' && styles.conflictInput]} value={entry?.value || ''} /><TextInput accessibilityLabel={`Confidence percentage for question ${question.number}`} keyboardType="numeric" onChangeText={(value) => updateConfidence(question, value)} style={styles.confidenceInput} value={entry ? String(Math.round(entry.confidence * 100)) : '0'} /><Text style={[styles.keyStatus, status === 'ok' ? styles.okStatus : status === 'conflict' ? styles.conflictStatus : styles.missingStatus]}>{status.replace('_', ' ')}</Text></View>; })}</View> : null}
          <View style={[styles.reviewLayout, isWide && styles.reviewLayoutWide]}>
            <View style={[styles.sourcePanel, isWide && styles.sourcePanelWide]}><View style={styles.panelHeader}><View><Text style={styles.panelKicker}>ORIGINAL</Text><Text accessibilityRole="header" style={styles.panelTitle}>Source paper</Text></View><Icon icon={ScanLine} color={colors.subtle} size={18} /></View><View style={styles.paperPreview}>{sourceUri ? <Image accessibilityLabel="Original source paper page preview" source={{ uri: sourceUri }} resizeMode="contain" style={styles.paperImage} /> : <><Icon icon={FileText} color={colors.subtle} size={28} /><Text style={styles.paperPreviewTitle}>Page preview</Text><Text style={styles.paperPreviewText}>The original page preview will appear here when the backend returns page images.</Text></>}</View><Text style={styles.sourceNote}>Keep the scan nearby while correcting low-confidence text.</Text></View>
            <View style={styles.questionsColumn}><Text accessibilityRole="header" style={styles.columnLabel}>PARSED QUESTIONS</Text>{questions.map((question) => <QuestionEditor key={question.id} onChange={updateQuestion} question={question} />)}</View>
          </View>

          {/* Exam Configuration Card */}
          <View style={styles.configCard}>
            <View style={styles.configHeader}>
              <View style={styles.configIconWrap}><Icon icon={Gauge} color={colors.primaryText} size={18} /></View>
              <View style={styles.configHeaderCopy}>
                <Text accessibilityRole="header" style={styles.configTitle}>Exam Configuration</Text>
                <Text style={styles.configSubtitle}>Select your desired timer duration and marking rules before starting</Text>
              </View>
            </View>

            <View style={styles.configSection}>
              <View style={styles.configLabelRow}>
                <Icon icon={Clock} color={colors.subtle} size={14} />
                <Text style={styles.configLabel}>TIMER DURATION</Text>
              </View>
              <View style={styles.pillRow}>
                {[
                  { label: '15 Mins', value: 15 },
                  { label: '20 Mins', value: 20 },
                  { label: '30 Mins', value: 30 },
                  { label: '1 Hour', value: 60 },
                  { label: '3 Hours', value: 180 },
                  { label: 'Untimed', value: 0 },
                ].map((preset) => {
                  const active = selectedDuration === preset.value;
                  return (
                    <Pressable
                      key={preset.value}
                      accessibilityRole="radio"
                      accessibilityLabel={`Timer duration ${preset.label}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedDuration(preset.value)}
                      style={[styles.presetPill, active && styles.activePill]}
                    >
                      <Text style={[styles.presetText, active && styles.activePresetText]}>
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.configSection, { marginTop: 14 }]}>
              <Text style={styles.configLabel}>MARKING SCHEME PRESET</Text>
              <View style={styles.pillRow}>
                {[
                  { id: 'jee', label: 'JEE (+4 / -1)' },
                  { id: 'neet', label: 'NEET (+4 / -1)' },
                  { id: 'gate', label: 'GATE (+1 / -0.25)' },
                  { id: 'practice', label: 'Practice (+1 / 0)' },
                ].map((scheme) => {
                  const active = selectedScheme === scheme.id;
                  return (
                    <Pressable
                      key={scheme.id}
                      accessibilityRole="radio"
                      accessibilityLabel={`Marking scheme ${scheme.label}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => applyScheme(scheme.id as any)}
                      style={[styles.presetPill, active && styles.activePill]}
                    >
                      <Text style={[styles.presetText, active && styles.activePresetText]}>
                        {scheme.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {answerKey && unresolved ? <Text style={styles.unresolvedNotice}>Needs check: {unresolvedSummary}</Text> : null}
          <PrimaryButton disabled={Boolean(answerKey && unresolved)} label={unresolved ? `Resolve ${unresolvedItems.length} key item${unresolvedItems.length > 1 ? 's' : ''} to start` : 'Looks right — start test'} onPress={() => onStartTest(true, selectedDuration)} style={styles.startButton} />
          {answerKey && unresolved ? <PrimaryButton label="Practice without scoring" onPress={() => onStartTest(false, selectedDuration)} variant="secondary" style={styles.practiceButton} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  progress: { paddingHorizontal: 20, paddingTop: 10 },
  progressInner: { alignSelf: 'center', maxWidth: 1240, width: '100%' },
  progressText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 8 },
  content: { padding: 20, paddingBottom: 36 },
  container: { alignSelf: 'center', maxWidth: 1240, width: '100%' },
  summary: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, flexDirection: 'row', padding: 14 },
  summaryIcon: { alignItems: 'center', backgroundColor: colors.greenSoft, borderRadius: tokens.radius.pill, height: 36, justifyContent: 'center', width: 36 },
  summaryCopy: { flex: 1, marginLeft: 11 },
  summaryTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 14 },
  summarySubtitle: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 4 },
  summaryMode: { color: colors.primaryText, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.4 },
  helper: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 19, marginBottom: 18, marginTop: 14 },
  reviewLayout: { flexDirection: 'column', gap: 18 },
  reviewLayoutWide: { flexDirection: 'row' },
  sourcePanel: { width: '100%' },
  sourcePanelWide: { flex: 0.8, minWidth: 260, width: undefined },
  panelHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  panelKicker: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 2 },
  panelTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 16, marginTop: 4 },
  paperPreview: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, minHeight: 260, justifyContent: 'center', padding: 24 },
  paperImage: { height: 280, width: '100%' },
  paperPreviewTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 14, marginTop: 12 },
  paperPreviewText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 19, marginTop: 7, textAlign: 'center' },
  sourceNote: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, lineHeight: 17, marginTop: 9 },
  questionsColumn: { flex: 1.2, minWidth: 0 },
  columnLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 2, marginBottom: 10 },
  startButton: { marginTop: 8 },
  unresolvedNotice: { color: colors.amber, fontFamily: tokens.font.bodyMedium, fontSize: 12, lineHeight: 18, marginBottom: 6 },
  practiceButton: { marginTop: 8 },
  keyCard: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, marginBottom: 18, padding: 14 },
  keyHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  keyHeaderCopy: { flex: 1, minWidth: 0 },
  keyTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 16, marginTop: 4 },
  keySource: { color: colors.primaryText, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase' },
  keyHint: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 17, marginTop: 8 },
  keyRow: { alignItems: 'center', borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', gap: 7, marginTop: 9, paddingTop: 9 },
  keyRowWrap: { flexWrap: 'wrap' },
  keyNumber: { color: colors.ink, fontFamily: tokens.font.monoMedium, fontSize: 12, width: 30 },
  keyType: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, textTransform: 'capitalize', width: 58 },
  keyInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, color: colors.ink, flex: 1, fontFamily: tokens.font.monoMedium, fontSize: 12, minWidth: 72, paddingHorizontal: 9, paddingVertical: 8 },
  keyInputNarrow: { minWidth: 120 },
  confidenceInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, color: colors.ink, fontFamily: tokens.font.monoMedium, fontSize: 11, paddingHorizontal: 6, paddingVertical: 8, textAlign: 'center', width: 44 },
  missingInput: { borderColor: colors.red },
  conflictInput: { borderColor: colors.amber },
  keyStatus: { fontFamily: tokens.font.monoMedium, fontSize: 10, textTransform: 'capitalize', width: 75 },
  okStatus: { color: colors.green },
  missingStatus: { color: colors.redText },
  conflictStatus: { color: colors.amber },
  configCard: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, marginVertical: 18, padding: 16 },
  configHeader: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 16 },
  configIconWrap: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: tokens.radius.pill, height: 36, justifyContent: 'center', width: 36 },
  configHeaderCopy: { flex: 1, minWidth: 0 },
  configTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  configSubtitle: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginTop: 2 },
  configSection: {},
  configLabelRow: { alignItems: 'center', flexDirection: 'row', gap: 6, marginBottom: 8 },
  configLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.4, marginBottom: 8 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetPill: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  activePill: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  presetText: { color: colors.muted, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  activePresetText: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold },
});

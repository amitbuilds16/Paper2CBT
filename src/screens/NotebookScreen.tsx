import React, { useMemo, useState } from 'react';
import { Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { AlertCircle, BookOpen, CheckCircle2, CircleAlert, Flame, Lightbulb, RotateCcw, Sparkles } from 'lucide-react-native';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { MathText } from '../components/MathText';
import { PrimaryButton } from '../components/PrimaryButton';
import { MistakeCategory, Question } from '../models';
import { PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';
import {
  answerLabel,
  getOptionReviewStatus,
  getSelectedOptionsList,
  hasCorrectAnswer,
  isQuestionAnswered,
  isQuestionCorrect,
  MISTAKE_CONFIG,
  questionMarks,
  questionPenalty,
} from '../services/scoring';
import { fetchExplanation } from '../services/api';

type Props = {
  questions: Question[];
  onBack: () => void;
  hasAnswerKey: boolean;
  onChangeQuestions?: (questions: Question[]) => void;
  onReattempt?: (targetQuestions: Question[]) => void;
};

export const NotebookScreen = ({ questions, onBack, hasAnswerKey, onChangeQuestions, onReattempt }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const isCompact = width < 560;
  // Collect all questions that were answered incorrectly or skipped
  const mistakes = useMemo(() => {
    return questions.filter(
      (question) => hasAnswerKey && (!isQuestionAnswered(question) || (hasCorrectAnswer(question) && !isQuestionCorrect(question)))
    );
  }, [questions, hasAnswerKey]);

  const subjects = ['All', ...Array.from(new Set(mistakes.map((question) => question.subject)))];
  const [subject, setSubject] = useState('All');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [generatingExplId, setGeneratingExplId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return mistakes.filter((q) => {
      const matchSubject = subject === 'All' || q.subject === subject;
      const matchTag = tagFilter === 'all' || q.mistakeType === tagFilter;
      return matchSubject && matchTag;
    });
  }, [mistakes, subject, tagFilter]);

  // Analytics on lost marks
  const lostMarksToPenalties = useMemo(() => {
    return mistakes
      .filter((q) => isQuestionAnswered(q) && hasCorrectAnswer(q) && !isQuestionCorrect(q))
      .reduce((sum, q) => sum + questionPenalty(q), 0);
  }, [mistakes]);

  const sillyMistakesCount = mistakes.filter((q) => q.mistakeType === 'silly').length;
  const conceptCount = mistakes.filter((q) => q.mistakeType === 'concept').length;
  const trapCount = mistakes.filter((q) => q.mistakeType === 'trap').length;
  const guessCount = mistakes.filter((q) => q.mistakeType === 'guess').length;

  const updateMistakeType = (questionId: number, type: MistakeCategory) => {
    if (!onChangeQuestions) return;
    const nextQuestions = questions.map((q) =>
      q.id === questionId ? { ...q, mistakeType: q.mistakeType === type ? null : type } : q
    );
    onChangeQuestions(nextQuestions);
  };

  const updateStudentNote = (questionId: number, note: string) => {
    if (!onChangeQuestions) return;
    const nextQuestions = questions.map((q) => (q.id === questionId ? { ...q, studentNote: note } : q));
    onChangeQuestions(nextQuestions);
  };

  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader
        onBack={onBack}
        subtitle={hasAnswerKey ? `${mistakes.length} QUESTIONS TO REVISIT` : 'PRACTICE NOTES'}
        title="Mistake Autopsy Notebook"
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          {/* Executive Summary: Marks Drain Analysis */}
          {hasAnswerKey && mistakes.length > 0 ? (
            <View style={styles.autopsyHeaderCard}>
              <View style={styles.autopsyTop}>
                <View style={styles.autopsyIconWrap}>
                  <Icon icon={Flame} color={colors.primaryText} size={22} />
                </View>
                <View style={styles.autopsyCopy}>
                  <Text accessibilityRole="header" style={styles.autopsyTitle}>Ranker's Mistake Autopsy</Text>
                  <Text style={styles.autopsySub}>
                    Categorize why you dropped marks. Eliminating unforced errors is the fastest path to rank improvement.
                  </Text>
                </View>
              </View>

              {/* Metrics Pill Row */}
              <View style={[styles.metricTiles, isCompact && styles.metricTilesCompact]}>
                <View style={[styles.metricTile, isCompact && styles.metricTileCompact]}>
                  <Text style={styles.metricTileVal}>-{lostMarksToPenalties}</Text>
                  <Text style={styles.metricTileLabel}>Penalty Marks Lost</Text>
                </View>
                {!isCompact ? <View style={styles.metricTileDivider} /> : null}
                <View style={[styles.metricTile, isCompact && styles.metricTileCompact]}>
                  <Text style={styles.metricTileVal}>{sillyMistakesCount}</Text>
                  <Text style={styles.metricTileLabel}>Silly Slips</Text>
                </View>
                {!isCompact ? <View style={styles.metricTileDivider} /> : null}
                <View style={[styles.metricTile, isCompact && styles.metricTileCompact]}>
                  <Text style={styles.metricTileVal}>{conceptCount}</Text>
                  <Text style={styles.metricTileLabel}>Concept Gaps</Text>
                </View>
                {!isCompact ? <View style={styles.metricTileDivider} /> : null}
                <View style={[styles.metricTile, isCompact && styles.metricTileCompact]}>
                  <Text style={styles.metricTileVal}>{trapCount}</Text>
                  <Text style={styles.metricTileLabel}>Reading Traps</Text>
                </View>
              </View>

              {/* Targeted Re-Test CTA */}
              <View style={styles.retestCtaRow}>
                <PrimaryButton
                  icon={RotateCcw}
                  label={`Launch Targeted Re-Test (${filtered.length} Questions)`}
                  onPress={() => onReattempt?.(filtered)}
                  style={styles.retestButton}
                />
              </View>
            </View>
          ) : null}

          {/* Subject Filter Pills */}
          {hasAnswerKey && mistakes.length > 0 ? (
            <View style={styles.filterSection}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {subjects.map((value) => (
                  <Pressable
                    key={value}
                    accessibilityRole="tab"
                    accessibilityLabel={`Filter subject: ${value}`}
                    accessibilityState={{ selected: subject === value }}
                    onPress={() => setSubject(value)}
                    style={[styles.filterPill, subject === value && styles.activeFilterPill]}
                  >
                    <Text style={[styles.filterPillText, subject === value && styles.activeFilterPillText]}>
                      {value}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Root Cause Filter Pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagFilterRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Filter root cause: All Types"
                  accessibilityState={{ selected: tagFilter === 'all' }}
                  onPress={() => setTagFilter('all')}
                  style={[styles.tagPill, tagFilter === 'all' && styles.activeTagPill]}
                >
                  <Text style={[styles.tagPillText, tagFilter === 'all' && styles.activeTagPillText]}>All Types</Text>
                </Pressable>
                {(['silly', 'concept', 'trap', 'guess'] as MistakeCategory[]).map((cat) => {
                  const cfg = MISTAKE_CONFIG[cat];
                  const isActive = tagFilter === cat;
                  return (
                    <Pressable
                      key={cat}
                      accessibilityRole="button"
                      accessibilityLabel={`Filter root cause: ${cfg.label}`}
                      accessibilityState={{ selected: isActive }}
                      onPress={() => setTagFilter(isActive ? 'all' : cat)}
                      style={[
                        styles.tagPill,
                        isActive && { backgroundColor: cfg.softColor, borderColor: cfg.color },
                      ]}
                    >
                      <View style={[styles.tagDot, { backgroundColor: cfg.color }]} />
                      <Text style={[styles.tagPillText, isActive && { color: cfg.color, fontFamily: tokens.font.bodyBold }]}>
                        {cfg.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Empty State */}
          {!hasAnswerKey || filtered.length === 0 ? (
            <View style={styles.empty}>
              <Icon
                icon={hasAnswerKey ? CheckCircle2 : BookOpen}
                color={hasAnswerKey ? colors.green : colors.primaryText}
                size={32}
              />
              <Text style={styles.emptyTitle}>
                {hasAnswerKey ? 'No matching mistakes found' : 'No scored notes yet'}
              </Text>
              <Text style={styles.emptyText}>
                {hasAnswerKey
                  ? 'All questions in this view were solved accurately without negative penalties.'
                  : 'Import an official answer key to enable automatic mistake categorization and targeted re-testing.'}
              </Text>
            </View>
          ) : (
            /* Mistake Autopsy List */
            filtered.map((question) => {
              const isSkipped = !isQuestionAnswered(question);
              const lostMarks = isSkipped ? 0 : questionPenalty(question);
              return (
                <View key={question.id} style={styles.autopsyCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderLeft}>
                      <Text style={styles.questionNum}>Q{question.number}</Text>
                      <Text style={styles.questionSubject}>{question.subject}</Text>
                      {question.section ? (
                        <View style={styles.sectionBadge}>
                          <Text style={styles.sectionBadgeText}>Sec {question.section}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={[styles.penaltyBadge, isSkipped && styles.skippedBadge]}>
                      <Icon icon={isSkipped ? CircleAlert : AlertCircle} color={isSkipped ? colors.muted : colors.redText} size={13} />
                      <Text style={[styles.penaltyBadgeText, isSkipped && styles.skippedBadgeText]}>
                        {isSkipped ? 'Skipped (0)' : `-${lostMarks} Mark Penalty`}
                      </Text>
                    </View>
                  </View>

                  {/* Question Prompt */}
                  <MathText text={question.prompt} style={styles.promptText} />

                  {/* ExamSIDE-style Option Review Cards */}
                  {question.options && question.options.length > 0 ? (
                    <View style={styles.optionsReviewList}>
                      {question.options.map((option, optIdx) => {
                        const status = getOptionReviewStatus(question, optIdx);
                        const isCorrect = status === 'correct';
                        const isWrong = status === 'wrong';
                        const letter = String.fromCharCode(65 + optIdx);

                        return (
                          <View
                            key={optIdx}
                            style={[
                              styles.optionReviewCard,
                              isCorrect && styles.optionReviewCardCorrect,
                              isWrong && styles.optionReviewCardWrong,
                            ]}
                          >
                            <View style={styles.optionReviewLeft}>
                              <View
                                style={[
                                  styles.optionLetterBox,
                                  isCorrect && styles.optionLetterBoxCorrect,
                                  isWrong && styles.optionLetterBoxWrong,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.optionLetterText,
                                    isCorrect && styles.optionLetterTextCorrect,
                                    isWrong && styles.optionLetterTextWrong,
                                  ]}
                                >
                                  {letter}
                                </Text>
                              </View>
                              <View style={styles.optionPromptWrap}>
                                <MathText
                                  text={option}
                                  style={[
                                    styles.optionMathText,
                                    isCorrect && styles.optionMathTextCorrect,
                                    isWrong && styles.optionMathTextWrong,
                                  ]}
                                />
                              </View>
                            </View>

                            {isCorrect ? (
                              <View style={styles.correctPill}>
                                <Text style={styles.correctPillText}>Correct</Text>
                              </View>
                            ) : isWrong ? (
                              <View style={styles.wrongPill}>
                                <Text style={styles.wrongPillText}>Your answer</Text>
                              </View>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    /* Numerical Question Comparison Fallback */
                    <View style={styles.answerRow}>
                      <View style={styles.answerBox}>
                        <Text style={styles.answerLabel}>YOUR ANSWER</Text>
                        <MathText
                          text={isSkipped ? 'Not Attempted' : answerLabel(question, true)}
                          style={[styles.answerText, isSkipped && styles.skippedAnswerText]}
                        />
                      </View>
                      <View style={[styles.answerBox, styles.correctAnswerBox]}>
                        <Text style={[styles.answerLabel, { color: colors.green }]}>CORRECT ANSWER</Text>
                        <MathText
                          text={answerLabel(question, false)}
                          style={[styles.answerText, styles.correctAnswerText]}
                        />
                      </View>
                    </View>
                  )}

                  {/* Step-by-Step Mathematical & Conceptual Solution */}
                  <View style={styles.explanationSection}>
                    <View style={styles.explanationHeader}>
                      <Icon icon={Sparkles} size={14} color={colors.beige} />
                      <Text style={styles.explanationTitle}>EXPLANATION</Text>
                    </View>
                    {question.explanation ? (
                      <MathText text={question.explanation} style={styles.explanationBody} />
                    ) : (
                      <View style={styles.noExplWrap}>
                        <Text style={styles.noExplText}>No printed explanation found in source paper.</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Generate step-by-step derivation for question ${question.number}`}
                          onPress={async () => {
                            if (generatingExplId === question.id) return;
                            setGeneratingExplId(question.id);
                            try {
                              const expl = await fetchExplanation(
                                question.prompt,
                                question.options,
                                answerLabel(question, false),
                                question.subject
                              );
                              if (expl && onChangeQuestions) {
                                const nextQuestions = questions.map((q) => (q.id === question.id ? { ...q, explanation: expl } : q));
                                onChangeQuestions(nextQuestions);
                              }
                            } finally {
                              setGeneratingExplId(null);
                            }
                          }}
                          style={styles.generateBtn}
                        >
                          <Icon icon={Sparkles} size={13} color={colors.sand} />
                          <Text style={styles.generateBtnText}>
                            {generatingExplId === question.id ? 'Deriving solution...' : 'Generate Step-by-Step Derivation'}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>

                  {/* Autopsy Tag Selector */}
                  <View style={styles.rootCauseWrap}>
                    <Text style={styles.rootCauseHeading}>ROOT CAUSE AUTOPSY (Why did you drop marks?)</Text>
                    <View style={styles.rootCauseRow}>
                      {(['silly', 'concept', 'trap', 'guess'] as MistakeCategory[]).map((cat) => {
                        const cfg = MISTAKE_CONFIG[cat];
                        const isSelected = question.mistakeType === cat;
                        return (
                          <Pressable
                            key={cat}
                            accessibilityRole="button"
                            accessibilityLabel={`Tag question ${question.number} as ${cfg.label}`}
                            accessibilityState={{ selected: isSelected }}
                            onPress={() => updateMistakeType(question.id, cat)}
                            style={[
                              styles.causeChip,
                              isSelected && { backgroundColor: cfg.softColor, borderColor: cfg.color },
                            ]}
                          >
                            <View style={[styles.causeDot, { backgroundColor: cfg.color }]} />
                            <Text style={[styles.causeChipText, isSelected && { color: cfg.color, fontFamily: tokens.font.bodyBold }]}>
                              {cfg.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {/* Student Personal Takeaway Note */}
                  <View style={styles.studentNoteWrap}>
                    <View style={styles.studentNoteHeader}>
                      <Icon icon={Lightbulb} size={14} color={colors.beige} />
                      <Text style={styles.studentNoteLabel}>PERSONAL LEARNING NOTE</Text>
                    </View>
                    <TextInput
                      accessibilityLabel={`Personal learning note for question ${question.number}`}
                      defaultValue={question.studentNote || ''}
                      onChangeText={(text) => updateStudentNote(question.id, text)}
                      placeholder="Add personal formula takeaway, trap warning, or calculation tip..."
                      placeholderTextColor={colors.subtle}
                      style={styles.studentNoteInput}
                      multiline
                    />
                  </View>
                </View>
              );
            })
          )}

          <PrimaryButton label="Back to result" onPress={onBack} variant="secondary" style={styles.backButton} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  container: { alignSelf: 'center', maxWidth: 860, width: '100%' },

  // Executive Header
  autopsyHeaderCard: {
    backgroundColor: colors.card,
    borderColor: 'rgba(163, 40, 59, 0.3)',
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    marginBottom: 20,
    padding: 20,
  },
  autopsyTop: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  autopsyIconWrap: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  autopsyCopy: { flex: 1 },
  autopsyTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 17 },
  autopsySub: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 18, marginTop: 4 },

  metricTiles: {
    alignItems: 'center',
    backgroundColor: colors.elevated,
    borderRadius: tokens.radius.md,
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 16,
    paddingVertical: 12,
  },
  metricTilesCompact: {
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  metricTile: { alignItems: 'center', flex: 1 },
  metricTileCompact: { flexBasis: '46%', paddingVertical: 6 },
  metricTileVal: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 18, fontVariant: ['tabular-nums'] },
  metricTileLabel: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1, marginTop: 4, textAlign: 'center', textTransform: 'uppercase' },
  metricTileDivider: { backgroundColor: colors.border, height: 26, width: 1 },

  retestCtaRow: { marginTop: 4 },
  retestButton: { width: '100%' },

  // Filters
  filterSection: { marginBottom: 16 },
  filterRow: { gap: 8, paddingBottom: 10 },
  filterPill: {
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.16s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  activeFilterPill: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  filterPillText: { color: colors.muted, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  activeFilterPillText: { color: colors.primaryText, fontFamily: tokens.font.bodyBold },

  tagFilterRow: { gap: 8, paddingBottom: 6 },
  tagPill: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.16s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  activeTagPill: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
  tagDot: { borderRadius: tokens.radius.pill, height: 7, width: 7 },
  tagPillText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12 },
  activeTagPillText: { color: colors.ink, fontFamily: tokens.font.bodyBold },

  // Autopsy Card
  autopsyCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    marginBottom: 16,
    padding: 18,
  },
  cardHeader: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginBottom: 12 },
  cardHeaderLeft: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  questionNum: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 16 },
  questionSubject: { color: colors.primaryText, fontFamily: tokens.font.monoBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  sectionBadge: {
    backgroundColor: 'rgba(229, 195, 158, 0.12)',
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  sectionBadgeText: { color: colors.beige, fontFamily: tokens.font.mono, fontSize: 10 },

  penaltyBadge: {
    alignItems: 'center',
    backgroundColor: colors.redSoft,
    borderColor: 'rgba(224, 72, 72, 0.32)',
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  skippedBadge: { backgroundColor: colors.elevated, borderColor: colors.border },
  penaltyBadgeText: { color: colors.redText, fontFamily: tokens.font.monoBold, fontSize: 10 },
  skippedBadgeText: { color: colors.muted },

  promptText: { color: colors.ink, fontFamily: tokens.font.bodyMedium, fontSize: 14, lineHeight: 22, marginBottom: 14 },

  // ExamSIDE Option Cards
  optionsReviewList: {
    gap: 8,
    marginBottom: 16,
  },
  optionReviewCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionReviewCardCorrect: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: '#10B981',
  },
  optionReviewCardWrong: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: '#EF4444',
  },
  optionReviewLeft: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    minWidth: 0,
  },
  optionLetterBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  optionLetterBoxCorrect: {
    backgroundColor: colors.pillGreen,
    borderColor: colors.pillGreen,
  },
  optionLetterBoxWrong: {
    backgroundColor: colors.pillRed,
    borderColor: colors.pillRed,
  },
  optionLetterText: {
    color: colors.muted,
    fontFamily: tokens.font.monoBold,
    fontSize: 12,
  },
  optionLetterTextCorrect: {
    color: '#FFFFFF',
  },
  optionLetterTextWrong: {
    color: '#FFFFFF',
  },
  optionPromptWrap: {
    flex: 1,
    minWidth: 0,
  },
  optionMathText: {
    color: colors.ink,
    fontFamily: tokens.font.body,
    fontSize: 13,
    lineHeight: 19,
  },
  optionMathTextCorrect: {
    color: colors.ink,
    fontFamily: tokens.font.bodyMedium,
  },
  optionMathTextWrong: {
    color: colors.ink,
    fontFamily: tokens.font.bodyMedium,
  },
  correctPill: {
    backgroundColor: colors.pillGreen,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  correctPillText: {
    color: '#FFFFFF',
    fontFamily: tokens.font.bodyBold,
    fontSize: 11,
  },
  wrongPill: {
    backgroundColor: colors.pillRed,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  wrongPillText: {
    color: '#FFFFFF',
    fontFamily: tokens.font.bodyBold,
    fontSize: 11,
  },

  // Integer Answer Fallback
  answerRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  answerBox: {
    backgroundColor: colors.elevated,
    borderRadius: tokens.radius.md,
    flex: 1,
    padding: 12,
  },
  correctAnswerBox: {
    backgroundColor: colors.greenSoft,
    borderColor: 'rgba(46, 184, 117, 0.25)',
    borderWidth: 1,
  },
  answerLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2 },
  answerText: { color: colors.redText, fontFamily: tokens.font.bodyMedium, fontSize: 13, marginTop: 4 },
  skippedAnswerText: { color: colors.muted },
  correctAnswerText: { color: colors.green, fontFamily: tokens.font.bodyBold },

  // Explanation Section
  explanationSection: {
    backgroundColor: colors.elevated,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    marginBottom: 14,
    padding: 14,
  },
  explanationHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    marginBottom: 8,
  },
  explanationTitle: {
    color: colors.sand,
    fontFamily: tokens.font.monoBold,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  explanationBody: {
    color: colors.ink,
    fontFamily: tokens.font.body,
    fontSize: 13,
    lineHeight: 22,
  },
  noExplWrap: {
    alignItems: 'flex-start',
    gap: 8,
  },
  noExplText: {
    color: colors.muted,
    fontFamily: tokens.font.body,
    fontSize: 12,
  },
  generateBtn: {
    alignItems: 'center',
    backgroundColor: 'rgba(229, 195, 158, 0.1)',
    borderColor: colors.sand,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.16s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  generateBtnText: {
    color: colors.sand,
    fontFamily: tokens.font.bodyMedium,
    fontSize: 11,
  },

  // Root Cause Tags
  rootCauseWrap: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  rootCauseHeading: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2, marginBottom: 8 },
  rootCauseRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  causeChip: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.16s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  causeDot: { borderRadius: tokens.radius.pill, height: 6, width: 6 },
  causeChipText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11 },

  // Student Note
  studentNoteWrap: {
    backgroundColor: 'rgba(229, 195, 158, 0.05)',
    borderColor: 'rgba(229, 195, 158, 0.22)',
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    marginTop: 12,
    padding: 12,
  },
  studentNoteHeader: { alignItems: 'center', flexDirection: 'row', gap: 6, marginBottom: 6 },
  studentNoteLabel: { color: colors.beige, fontFamily: tokens.font.monoBold, fontSize: 9, letterSpacing: 1 },
  studentNoteInput: {
    color: colors.ink,
    fontFamily: tokens.font.body,
    fontSize: 12,
    lineHeight: 18,
    minHeight: 36,
  },

  // Explanation
  explanationWrap: {
    backgroundColor: colors.greenSoft,
    borderColor: 'rgba(46, 184, 117, 0.25)',
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    marginTop: 12,
    padding: 12,
  },
  explanationHeading: { color: colors.green, fontFamily: tokens.font.monoBold, fontSize: 9, letterSpacing: 1.2, marginBottom: 6 },
  explanationText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 19 },

  empty: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    marginTop: 16,
    padding: 36,
  },
  emptyTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 17, marginTop: 12 },
  emptyText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 13, lineHeight: 20, marginTop: 8, textAlign: 'center' },

  backButton: { marginTop: 20 },
});

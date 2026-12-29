import React, { useMemo, useState } from 'react';
import { Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Clock3,
  Flame,
  Hourglass,
  MinusCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react-native';
import { AppHeader } from '../components/AppHeader';
import { MathText } from '../components/MathText';
import { MockDataBadge } from '../components/MockDataBadge';
import { hasMockQuestions } from '../services/mockData';
import { Icon } from '../components/Icon';
import { PrimaryButton } from '../components/PrimaryButton';
import { ProgressBar } from '../components/ProgressBar';
import { Question, SectionSummary } from '../models';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';
import {
  answerLabel,
  calculateQuestionScore,
  getOptionReviewStatus,
  hasCorrectAnswer,
  isQuestionAnswered,
  isQuestionCorrect,
  isQuestionPartial,
  questionMarks,
  questionPenalty,
} from '../services/scoring';
import { fetchExplanation } from '../services/api';

type Props = {
  questions: Question[];
  summaries: SectionSummary[];
  onNotebook: () => void;
  onHome: () => void;
  hasAnswerKey: boolean;
  isDemo?: boolean;
  onChangeQuestions?: (questions: Question[]) => void;
  onReattempt?: (targetQuestions: Question[]) => void;
};

type Filter = 'all' | 'wrong' | 'skipped';

export const ResultScreen = ({ questions, summaries, onNotebook, onHome, hasAnswerKey, isDemo = false, onChangeQuestions, onReattempt }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const isCompact = width < 560;
  const [filter, setFilter] = useState<Filter>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [generatingExplId, setGeneratingExplId] = useState<number | null>(null);

  const correct = hasAnswerKey ? questions.filter((q) => isQuestionAnswered(q) && isQuestionCorrect(q)).length : 0;
  const attempted = questions.filter(isQuestionAnswered).length;
  const skipped = questions.length - attempted;
  const wrong = questions.length - correct - skipped;
  const accuracy = hasAnswerKey && attempted ? Math.round((correct / attempted) * 100) : 0;

  // Accurate scoring supporting multi-correct partial marking
  const score = hasAnswerKey ? questions.reduce((total, q) => total + calculateQuestionScore(q), 0) : 0;
  const maxScore = questions.reduce((sum, q) => sum + questionMarks(q), 0);

  const wrongPenalty = questions
    .filter((q) => isQuestionAnswered(q) && hasCorrectAnswer(q) && !isQuestionCorrect(q))
    .reduce((sum, q) => sum + questionPenalty(q), 0);

  const correctMarks = questions
    .filter((q) => isQuestionAnswered(q) && hasCorrectAnswer(q) && isQuestionCorrect(q))
    .reduce((sum, q) => sum + questionMarks(q), 0);

  const missedQuestions = useMemo(() => {
    return questions.filter((q) => !isQuestionAnswered(q) || (hasCorrectAnswer(q) && !isQuestionCorrect(q)));
  }, [questions]);

  // Competitive exam time-sink questions (>3.5 minutes spent and incorrect/skipped)
  const timeSinks = useMemo(() => {
    return questions.filter((q) => (q.timeSpentMs || 0) >= 210000 && !isQuestionCorrect(q));
  }, [questions]);

  const reviewQuestions = useMemo(
    () =>
      questions.filter((question) =>
        filter === 'wrong'
          ? isQuestionAnswered(question) && hasCorrectAnswer(question) && !isQuestionCorrect(question)
          : filter === 'skipped'
          ? !isQuestionAnswered(question)
          : true
      ),
    [filter, questions]
  );

  const totalTimeMs = questions.reduce((sum, question) => sum + (question.timeSpentMs || 0), 0);
  const averageTime = questions.length ? Math.round(totalTimeMs / questions.length / 1000) : 0;
  const formatTime = (milliseconds: number) =>
    `${Math.floor(milliseconds / 60000)}:${(Math.floor(milliseconds / 1000) % 60).toString().padStart(2, '0')}`;

  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader
        title="Result"
        rightLabel="Done"
        onRightPress={onHome}
        subtitle={hasAnswerKey ? 'SCORED CBT ASSESSMENT COMPLETE' : 'PRACTICE COMPLETE'}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <MockDataBadge variant={isDemo ? 'demo' : 'warning'} visible={hasMockQuestions(questions)} />

          {/* Primary Score Board */}
          <View style={styles.scoreHeader}>
            <View>
              <Text style={commonStyles.eyebrow}>{hasAnswerKey ? 'Final score' : 'Practice mode'}</Text>
              <Text style={styles.score}>
                {hasAnswerKey ? score : '—'}
                <Text style={styles.scoreMax}>{hasAnswerKey ? ` / ${maxScore}` : ''}</Text>
              </Text>
              <Text style={styles.scoreNote}>
                {hasAnswerKey
                  ? `${correct} correct from ${questions.length} questions`
                  : `${attempted} questions answered without an imported key`}
              </Text>
              {hasAnswerKey ? (
                <Text style={styles.breakdown}>
                  (+{correctMarks} marks) - ({wrongPenalty} penalty) = {score} / {maxScore}
                </Text>
              ) : null}
            </View>
            <View style={styles.resultIcon}>
              <Icon icon={hasAnswerKey ? CheckCircle2 : Clock3} color={colors.primaryText} size={28} />
            </View>
          </View>

          {/* Segmented Attempt Bar */}
          <View style={styles.segmented}>
            {correct > 0 ? <View style={[styles.segment, styles.correctSegment, { flex: correct }]} /> : null}
            {wrong > 0 ? <View style={[styles.segment, styles.wrongSegment, { flex: wrong }]} /> : null}
            {skipped > 0 ? <View style={[styles.segment, styles.skippedSegment, { flex: skipped }]} /> : null}
          </View>
          <View style={styles.segmentLegend}>
            <Text style={styles.segmentLabel}>
              <Text style={styles.correctNumber}>{correct}</Text> Correct
            </Text>
            <Text style={styles.segmentLabel}>
              <Text style={styles.wrongNumber}>{wrong}</Text> Wrong
            </Text>
            <Text style={styles.segmentLabel}>
              <Text style={styles.skippedNumber}>{skipped}</Text> Skipped
            </Text>
          </View>

          {/* High-Performance Metrics */}
          <View style={[styles.metrics, isCompact && styles.metricsCompact]}>
            <View style={[styles.metric, isCompact && styles.metricCompact]}>
              <Text style={styles.metricValue}>{hasAnswerKey ? `${accuracy}%` : '—'}</Text>
              <Text style={styles.metricLabel}>Accuracy</Text>
            </View>
            {!isCompact ? <View style={styles.metricDivider} /> : null}
            <View style={[styles.metric, isCompact && styles.metricCompact]}>
              <Text style={styles.metricValue}>{attempted}</Text>
              <Text style={styles.metricLabel}>Attempted</Text>
            </View>
            {!isCompact ? <View style={styles.metricDivider} /> : null}
            <View style={[styles.metric, isCompact && styles.metricCompact]}>
              <Text style={styles.metricValue}>{formatTime(averageTime * 1000)}</Text>
              <Text style={styles.metricLabel}>Avg. Pace</Text>
            </View>
            {!isCompact ? <View style={styles.metricDivider} /> : null}
            <View style={[styles.metric, isCompact && styles.metricCompact]}>
              <Text style={[styles.metricValue, { color: colors.redText }]}>-{wrongPenalty}</Text>
              <Text style={styles.metricLabel}>Marks Drain</Text>
            </View>
          </View>

          {/* Time Sinks Alert for Rankers */}
          {timeSinks.length > 0 ? (
            <View style={styles.timeSinkCard}>
              <View style={styles.timeSinkHeader}>
                <Icon icon={Hourglass} color={colors.amber} size={18} />
                <Text style={styles.timeSinkTitle}>
                  {timeSinks.length} Calculation Time-Sink{timeSinks.length > 1 ? 's' : ''} Detected
                </Text>
              </View>
              <Text style={styles.timeSinkDesc}>
                You spent over 3.5 minutes on Q{timeSinks.map((q) => q.number).join(', Q')} without securing marks. In high-stakes CBTs, skipping calculation traps saves crucial minutes for easy pickings.
              </Text>
            </View>
          ) : null}

          {/* Quick Targeted Re-Test CTA */}
          {hasAnswerKey && missedQuestions.length > 0 ? (
            <View style={styles.retestBanner}>
              <View style={styles.retestBannerCopy}>
                <Text style={styles.retestBannerTitle}>Spaced Repetition & Error Elimination</Text>
                <Text style={styles.retestBannerSub}>
                  Re-test the {missedQuestions.length} missed questions under a fresh timer to lock in your learnings.
                </Text>
              </View>
              <PrimaryButton
                icon={RotateCcw}
                label={`Re-Test Missed (${missedQuestions.length})`}
                onPress={() => onReattempt?.(missedQuestions)}
                style={styles.retestAction}
              />
            </View>
          ) : null}

          {/* Sectional Performance */}
          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={commonStyles.h2}>Section performance</Text>
            <Text style={styles.sectionSubtext}>Correct / total</Text>
          </View>
          <View style={styles.sectionGrid}>
            {summaries.map((summary) => {
              const percentage = summary.total ? Math.round((summary.correct / summary.total) * 100) : 0;
              return (
                <View key={summary.subject} style={styles.sectionCard}>
                  <View style={styles.sectionTop}>
                    <Text style={styles.sectionName}>{summary.subject}</Text>
                    <Text style={styles.sectionScore}>
                      {summary.correct}/{summary.total}
                    </Text>
                  </View>
                  <ProgressBar color={summary.color} progress={percentage} />
                  <Text style={styles.sectionMeta}>{percentage}% of questions correct</Text>
                </View>
              );
            })}
          </View>

          {/* Review Question Ledger */}
          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={commonStyles.h2}>Review answers</Text>
            <Text style={styles.sectionSubtext}>{reviewQuestions.length} questions</Text>
          </View>
          <View style={styles.filters}>
            {(['all', 'wrong', 'skipped'] as Filter[]).map((value) => (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityLabel={`Filter: ${value}`}
                accessibilityState={{ selected: filter === value }}
                onPress={() => setFilter(value)}
                style={[styles.filter, filter === value && styles.activeFilter]}
              >
                <Text style={[styles.filterText, filter === value && styles.activeFilterText]}>
                  {value === 'all' ? 'All' : value === 'wrong' ? 'Wrong' : 'Skipped'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.reviewList}>
            {reviewQuestions.map((question) => {
              const isSkipped = !isQuestionAnswered(question);
              const questionCorrect = isQuestionCorrect(question);
              const isPartial = isQuestionPartial(question);
              const isExpanded = expandedId === question.id;

              return (
                <View key={question.id} style={[styles.reviewRow, isExpanded && styles.reviewRowExpanded]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Question ${question.number}, ${question.subject}`}
                    accessibilityState={{ expanded: isExpanded }}
                    onPress={() => setExpandedId(isExpanded ? null : question.id)}
                    style={styles.reviewHeaderPressable}
                  >
                    <View
                      style={[
                        styles.reviewStatus,
                        isSkipped
                          ? styles.skippedStatus
                          : questionCorrect
                          ? styles.correctStatus
                          : isPartial
                          ? styles.partialStatus
                          : styles.wrongStatus,
                      ]}
                    >
                      <Icon
                        icon={isSkipped ? MinusCircle : questionCorrect ? CheckCircle2 : isPartial ? Flame : CircleAlert}
                        color={isSkipped ? colors.subtle : questionCorrect ? colors.green : isPartial ? colors.amber : colors.redText}
                        size={16}
                      />
                    </View>
                    <View style={styles.reviewCopy}>
                      <Text style={styles.reviewQuestion}>
                        Q{question.number} · {question.subject} {question.section ? `· Sec ${question.section}` : ''} · {formatTime(question.timeSpentMs || 0)}
                      </Text>
                      <MathText text={question.prompt} style={styles.reviewPrompt} />
                      {!isExpanded ? (
                        <MathText text={answerLabel(question, true)} style={styles.reviewAnswer} />
                      ) : null}
                    </View>
                    <Icon icon={isExpanded ? ChevronUp : ChevronDown} color={colors.sand} size={18} />
                  </Pressable>

                  {/* Expanded ExamSIDE Detailed Options & Explanation */}
                  {isExpanded ? (
                    <View style={[styles.expandedContent, isCompact && styles.expandedContentCompact]}>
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

                      {/* Explanation Block */}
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
                              accessibilityLabel="Generate step-by-step derivation"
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
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          {/* Footer Actions */}
          <View style={styles.footerActions}>
            <PrimaryButton label="Open Mistake Autopsy Notebook" onPress={onNotebook} style={styles.notebookButton} />
            <PrimaryButton label="Back to home" onPress={onHome} variant="ghost" />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  container: { alignSelf: 'center', maxWidth: 900, width: '100%' },

  scoreHeader: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 18,
  },
  score: { color: colors.ink, fontFamily: tokens.font.display, fontSize: 36, fontVariant: ['tabular-nums'], letterSpacing: -1, marginTop: 10 },
  scoreMax: { color: colors.muted, fontFamily: tokens.font.bodySemiBold, fontSize: 18 },
  scoreNote: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginTop: 5 },
  breakdown: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 10, marginTop: 7 },
  resultIcon: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    height: 58,
    justifyContent: 'center',
    width: 58,
  },

  segmented: { flexDirection: 'row', gap: 4, marginTop: 18 },
  segment: { borderRadius: 5, height: 10 },
  correctSegment: { backgroundColor: colors.green },
  wrongSegment: { backgroundColor: colors.red },
  skippedSegment: { backgroundColor: colors.borderStrong },
  segmentLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 9 },
  segmentLabel: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11 },
  correctNumber: { color: colors.green, fontFamily: tokens.font.bodyBold },
  wrongNumber: { color: colors.redText, fontFamily: tokens.font.bodyBold },
  skippedNumber: { color: colors.subtle, fontFamily: tokens.font.bodyBold },

  metrics: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingVertical: 15,
  },
  metricsCompact: {
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  metric: { alignItems: 'center', flex: 1 },
  metricCompact: { flexBasis: '46%', paddingVertical: 6 },
  metricValue: { color: colors.ink, fontFamily: tokens.font.bodyExtraBold, fontSize: 19, fontVariant: ['tabular-nums'] },
  metricLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2, marginTop: 6, textTransform: 'uppercase' },
  metricDivider: { backgroundColor: colors.border, height: 28, width: 1 },

  timeSinkCard: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    marginTop: 16,
    padding: 14,
  },
  timeSinkHeader: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  timeSinkTitle: { color: colors.amber, fontFamily: tokens.font.bodyBold, fontSize: 13 },
  timeSinkDesc: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 18, marginTop: 6 },

  retestBanner: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: 'rgba(163, 40, 59, 0.3)',
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    justifyContent: 'space-between',
    marginTop: 16,
    padding: 16,
  },
  retestBannerCopy: { flex: 1, minWidth: 240 },
  retestBannerTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  retestBannerSub: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, lineHeight: 17, marginTop: 4 },
  retestAction: { minWidth: 200 },

  sectionHeader: { alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 11, marginTop: 28 },
  sectionSubtext: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11 },
  sectionGrid: { gap: 10 },
  sectionCard: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.md, borderWidth: 1, padding: 14 },
  sectionTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  sectionName: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 13 },
  sectionScore: { color: colors.ink, fontFamily: tokens.font.monoMedium, fontSize: 13, fontVariant: ['tabular-nums'] },
  sectionMeta: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 8 },

  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 9 },
  filter: {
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
        transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  activeFilter: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  filterText: { color: colors.muted, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  activeFilterText: { color: colors.primaryText },

  reviewList: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, paddingHorizontal: 14 },
  reviewRow: { borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'column' },
  reviewRowExpanded: { backgroundColor: 'rgba(255, 255, 255, 0.02)', paddingBottom: 16 },
  reviewHeaderPressable: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 74,
    paddingVertical: 12,
    width: '100%',
    ...Platform.select({
      web: {
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  reviewStatus: { alignItems: 'center', borderRadius: tokens.radius.pill, height: 32, justifyContent: 'center', width: 32 },
  correctStatus: { backgroundColor: colors.greenSoft },
  partialStatus: { backgroundColor: colors.amberSoft },
  wrongStatus: { backgroundColor: colors.redSoft },
  skippedStatus: { backgroundColor: colors.elevated },
  reviewCopy: { flex: 1, marginHorizontal: 10, minWidth: 0 },
  reviewQuestion: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 0.8 },
  reviewPrompt: { color: colors.ink, fontFamily: tokens.font.bodyMedium, fontSize: 13, lineHeight: 19, marginTop: 4 },
  reviewAnswer: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 4 },

  expandedContent: {
    marginTop: 6,
    paddingLeft: 42,
    paddingRight: 6,
    width: '100%',
  },
  expandedContentCompact: {
    paddingLeft: 0,
    paddingRight: 0,
  },

  // ExamSIDE Option Cards in Result Screen
  optionsReviewList: {
    gap: 8,
    marginBottom: 14,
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
    paddingVertical: 11,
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
    height: 25,
    justifyContent: 'center',
    width: 25,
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

  // Integer Fallback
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

  // Explanation in Result
  explanationSection: {
    backgroundColor: colors.elevated,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    marginBottom: 6,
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

  footerActions: { marginTop: 20 },
  notebookButton: { marginBottom: 10 },
});

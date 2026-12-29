import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { AlertCircle, ArrowLeft, ArrowRight, Check, CheckSquare, ChevronDown, Flag, RotateCcw, Sparkles, Square } from 'lucide-react-native';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { MathText } from '../components/MathText';
import { PrimaryButton } from '../components/PrimaryButton';
import { Question, Subject } from '../models';
import { PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';
import {
  canAttemptSectionB,
  getSectionBAnsweredCount,
  isAssertionReasonQuestion,
  isCompleteNumericInput,
  isIntegerQuestion,
  isMultipleCorrectQuestion,
  isQuestionAnswered,
  sanitizeNumericInput,
  SECTION_B_MAX_ATTEMPTS,
} from '../services/scoring';

type Props = {
  questions: Question[];
  onChange: (questions: Question[]) => void;
  onFinish: () => void;
  onBack: () => void;
  hasAnswerKey: boolean;
  durationMinutes?: number;
};

export const TestScreen = ({ questions, onChange, onFinish, onBack, hasAnswerKey, durationMinutes = 20 }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const isWidePalette = width >= 900;
  const subjects = useMemo(() => Array.from(new Set(questions.map((question) => question.subject))), [questions]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeSubject, setActiveSubject] = useState<Subject>(questions[0]?.subject || 'Physics');
  const isUntimed = durationMinutes === 0;
  const [secondsLeft, setSecondsLeft] = useState(durationMinutes > 0 ? durationMinutes * 60 : 0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const current = questions[currentIndex];
  const activeTime = useRef<{ id?: number; startedAt: number }>({ id: current?.id, startedAt: Date.now() });

  useEffect(() => {
    const timer = setInterval(() => {
      if (isUntimed) {
        setElapsedSeconds((sec) => sec + 1);
      } else {
        setSecondsLeft((seconds) => Math.max(0, seconds - 1));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isUntimed]);

  const commitCurrentTime = () => {
    const active = activeTime.current;
    if (!active.id) return;
    const elapsed = Math.max(0, Date.now() - active.startedAt);
    if (!elapsed) return;
    onChange(questions.map((question) => (question.id === active.id ? { ...question, timeSpentMs: (question.timeSpentMs || 0) + elapsed } : question)));
    active.startedAt = Date.now();
  };

  const finish = () => {
    commitCurrentTime();
    onFinish();
  };

  useEffect(() => {
    if (!isUntimed && secondsLeft === 0) finish();
  }, [secondsLeft, isUntimed]);

  useEffect(() => {
    activeTime.current = { id: current?.id, startedAt: Date.now() };
  }, [current?.id]);

  useEffect(() => {
    if (subjects.length && !subjects.includes(activeSubject)) setActiveSubject(subjects[0]);
  }, [activeSubject, subjects]);

  const bySubject = useMemo(() => questions.filter((question) => question.subject === activeSubject), [questions, activeSubject]);
  const answered = questions.filter(isQuestionAnswered).length;
  const displaySeconds = isUntimed ? elapsedSeconds : secondsLeft;
  const minutes = Math.floor(displaySeconds / 60).toString().padStart(2, '0');
  const seconds = (displaySeconds % 60).toString().padStart(2, '0');
  const timerColor = isUntimed ? colors.green : secondsLeft < 120 ? colors.redText : secondsLeft < 600 ? colors.amber : colors.ink;

  // Section B checks
  const isSectionB = current?.section === 'B';
  const sectionBCount = current ? getSectionBAnsweredCount(questions, current.subject) : 0;
  const isSectionBLocked = isSectionB && !isQuestionAnswered(current) && sectionBCount >= SECTION_B_MAX_ATTEMPTS;

  const selectQuestion = (question: Question) => {
    commitCurrentTime();
    setCurrentIndex(questions.findIndex((item) => item.id === question.id));
    setActiveSubject(question.subject);
  };

  const selectSubject = (subject: Subject) => {
    commitCurrentTime();
    setActiveSubject(subject);
    const firstQuestionIndex = questions.findIndex((question) => question.subject === subject);
    if (firstQuestionIndex >= 0) setCurrentIndex(firstQuestionIndex);
  };

  // Single choice answer
  const setAnswer = (option: number | null) => {
    if (isSectionBLocked) return;
    onChange(
      questions.map((question) =>
        question.id === current.id
          ? {
              ...question,
              selectedOption: option,
              status: option === null ? 'unanswered' : question.status === 'review' ? 'review' : 'answered',
            }
          : question
      )
    );
  };

  // Multi-correct answer toggling
  const toggleMultiOption = (optionIndex: number) => {
    if (isSectionBLocked) return;
    const currentList = current.selectedOptions || (current.selectedOption !== null ? [current.selectedOption] : []);
    const nextList = currentList.includes(optionIndex)
      ? currentList.filter((idx) => idx !== optionIndex)
      : [...currentList, optionIndex].sort((a, b) => a - b);
    const answeredNow = nextList.length > 0;
    onChange(
      questions.map((question) =>
        question.id === current.id
          ? {
              ...question,
              selectedOptions: nextList,
              selectedOption: nextList.length > 0 ? nextList[0] : null,
              status: answeredNow ? (question.status === 'review' ? 'review' : 'answered') : 'unanswered',
            }
          : question
      )
    );
  };

  // Numerical / integer answer
  const setIntegerAnswer = (value: string) => {
    if (isSectionBLocked && value.length > 0) return;
    const selectedAnswer = sanitizeNumericInput(value);
    const answeredNow = isCompleteNumericInput(selectedAnswer);
    onChange(
      questions.map((question) =>
        question.id === current.id
          ? {
              ...question,
              selectedAnswer: selectedAnswer || null,
              status: answeredNow ? (question.status === 'review' ? 'review' : 'answered') : 'unanswered',
            }
          : question
      )
    );
  };

  const pressKey = (key: string) => {
    if (isSectionBLocked && key !== 'clear' && key !== 'backspace') return;
    const value = current.selectedAnswer || '';
    setIntegerAnswer(key === 'backspace' ? value.slice(0, -1) : key === 'clear' ? '' : value + key);
  };

  // Clear current response
  const clearCurrentResponse = () => {
    onChange(
      questions.map((question) =>
        question.id === current.id
          ? {
              ...question,
              selectedOption: null,
              selectedOptions: [],
              selectedAnswer: null,
              status: 'unanswered',
            }
          : question
      )
    );
  };

  // Mark for review toggle
  const toggleReview = () => {
    onChange(
      questions.map((question) =>
        question.id === current.id
          ? {
              ...question,
              status: question.status === 'review' ? (isQuestionAnswered(question) ? 'answered' : 'unanswered') : 'review',
            }
          : question
      )
    );
  };

  // Round 1 / Round 2 flag toggle
  const toggleRoundFlag = () => {
    const nextRound = current.roundFlag === 2 ? 1 : 2;
    onChange(questions.map((q) => (q.id === current.id ? { ...q, roundFlag: nextRound } : q)));
  };

  const goNext = () => {
    commitCurrentTime();
    currentIndex === questions.length - 1 ? onFinish() : setCurrentIndex((index) => index + 1);
  };

  const goPrevious = () => {
    commitCurrentTime();
    setCurrentIndex((index) => Math.max(0, index - 1));
  };

  if (!current) return null;

  // Split Assertion & Reason text if present
  const parseAssertionReason = (text: string) => {
    const assertionMatch = text.match(/Assertion\s*\(A\)\s*:?\s*([\s\S]*?)(?=Reason\s*\(R\)\s*:?|$)/i);
    const reasonMatch = text.match(/Reason\s*\(R\)\s*:?\s*([\s\S]*)/i);
    if (assertionMatch && reasonMatch) {
      const prefix = text.substring(0, text.indexOf(assertionMatch[0])).trim();
      return {
        prefix,
        assertion: assertionMatch[1]?.trim() || '',
        reason: reasonMatch[1]?.trim() || '',
      };
    }
    return null;
  };
  const arData = isAssertionReasonQuestion(current) ? parseAssertionReason(current.prompt) : null;

  // Split Statement I & Statement II text if present
  const parseStatementQuestion = (text: string) => {
    if (!text) return null;
    const s1Regex = /(?:Statement\s*(?:-|–)?\s*(?:I|1|\(I\)|\(1\))|S-(?:I|1))\s*[:.\-]\s*([\s\S]*?)(?=(?:Statement\s*(?:-|–)?\s*(?:II|2|\(II\)|\(2\))|S-(?:II|2))\s*[:.\-]|$)/i;
    const s2Regex = /(?:Statement\s*(?:-|–)?\s*(?:II|2|\(II\)|\(2\))|S-(?:II|2))\s*[:.\-]\s*([\s\S]*)/i;

    const m1 = text.match(s1Regex);
    const m2 = text.match(s2Regex);

    if (m1 && m2) {
      const prefix = text.substring(0, text.indexOf(m1[0])).trim();
      let statement1 = m1[1]?.trim() || '';
      let statement2Raw = m2[1]?.trim() || '';

      const suffixRegex = /(In the light of the above statements[\s\S]*|Choose the correct[\s\S]*)/i;
      const suffixMatch = statement2Raw.match(suffixRegex);
      let statement2 = statement2Raw;
      let suffix = '';

      if (suffixMatch && suffixMatch.index !== undefined) {
        statement2 = statement2Raw.substring(0, suffixMatch.index).trim();
        suffix = suffixMatch[0].trim();
      }

      return {
        prefix,
        statement1,
        statement2,
        suffix,
      };
    }
    return null;
  };
  const statementData = !arData ? parseStatementQuestion(current.prompt) : null;

  const isMulti = isMultipleCorrectQuestion(current);
  const selectedMultiList = current.selectedOptions || (current.selectedOption !== null ? [current.selectedOption] : []);

  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader
        onBack={onBack}
        rightLabel="Finish"
        onRightPress={finish}
        subtitle={hasAnswerKey ? 'SCORED EXAM · OFFICIAL CBT SIMULATOR' : 'PRACTICE MODE'}
        title="Take test"
      />

      {/* Top Status & Timer Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topLabel}>{isUntimed ? 'TIME ELAPSED' : 'TIME LEFT'}</Text>
          <Text style={[styles.timer, { color: timerColor }]}>
            {minutes}:{seconds}
          </Text>
        </View>
        <View style={styles.topDivider} />
        <View>
          <Text style={styles.topLabel}>PROGRESS</Text>
          <Text style={styles.progressValue}>
            {answered}/{questions.length} answered
          </Text>
        </View>

        {/* Section B Indicator pill if in Section B */}
        {isSectionB ? (
          <View style={[styles.sectionBIndicator, sectionBCount >= SECTION_B_MAX_ATTEMPTS && styles.sectionBIndicatorFull]}>
            <Text style={styles.sectionBIndicatorText}>
              Sec B: {sectionBCount}/{SECTION_B_MAX_ATTEMPTS} attempted
            </Text>
          </View>
        ) : null}

        <View style={[styles.modeBadge, hasAnswerKey && styles.modeBadgeScored]}>
          <View style={[styles.modeDot, hasAnswerKey && styles.modeDotScored]} />
          <Text style={styles.modeText}>{hasAnswerKey ? 'SCORED' : 'PRACTICE'}</Text>
        </View>
      </View>

      {/* Subject Tabs Navigation */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subjectTabs} contentContainerStyle={styles.subjectTabsContent}>
        {subjects.map((subject) => {
          const subjectQuestions = questions.filter((q) => q.subject === subject);
          const subjectAnswered = subjectQuestions.filter(isQuestionAnswered).length;
          return (
            <Pressable
              key={subject}
              accessibilityRole="tab"
              accessibilityLabel={`${subject}, ${subjectAnswered} of ${subjectQuestions.length} answered`}
              accessibilityState={{ selected: activeSubject === subject }}
              onPress={() => selectSubject(subject)}
              style={[styles.subjectTab, activeSubject === subject && styles.activeSubjectTab]}
            >
              <Text style={[styles.subjectText, activeSubject === subject && styles.activeSubjectText]}>
                {subject} <Text style={styles.subjectCount}>({subjectAnswered}/{subjectQuestions.length})</Text>
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.testLayout}>
        <ScrollView style={styles.questionScroll} contentContainerStyle={styles.questionPane} showsVerticalScrollIndicator={false}>
          {/* Section & Question Header */}
          <View style={styles.questionTop}>
            <View style={styles.questionTopLeft}>
              <Text accessibilityRole="header" style={styles.questionCount}>
                Question {current.number}
                <Text style={styles.questionTotal}> of {questions.length}</Text>
              </Text>

              {/* Section Tag */}
              {current.section ? (
                <View style={[styles.sectionTag, current.section === 'B' && styles.sectionTagB]}>
                  <Text style={[styles.sectionTagText, current.section === 'B' && styles.sectionTagTextB]}>
                    SECTION {current.section} {current.section === 'B' ? '· NUMERICAL (MAX 5)' : '· MCQ'}
                  </Text>
                </View>
              ) : null}

              {/* Question Format Badge */}
              {isMulti ? (
                <View style={styles.multiTag}>
                  <Text style={styles.multiTagText}>MULTI-CORRECT (+4 / -2)</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.questionTopRight}>
              {/* Round 2 Strategy Flag */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={current.roundFlag === 2 ? 'Unflag Round 2' : 'Flag for Round 2'}
                accessibilityState={{ selected: current.roundFlag === 2 }}
                onPress={toggleRoundFlag}
                style={[styles.roundButton, current.roundFlag === 2 && styles.roundButtonActive]}
              >
                <Icon icon={Sparkles} color={current.roundFlag === 2 ? colors.amber : colors.subtle} size={14} />
                <Text style={[styles.roundButtonText, current.roundFlag === 2 && styles.roundButtonTextActive]}>
                  {current.roundFlag === 2 ? 'Round 2' : 'Flag R2'}
                </Text>
              </Pressable>

              {/* Mark for review */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={current.status === 'review' ? 'Remove review mark' : 'Mark for review'}
                accessibilityState={{ selected: current.status === 'review' }}
                onPress={toggleReview}
                style={styles.markButton}
              >
                <Icon icon={Flag} color={current.status === 'review' ? colors.violetText : colors.subtle} size={15} />
                <Text style={[styles.markText, current.status === 'review' && styles.markedText]}>
                  {current.status === 'review' ? 'Marked' : 'Review'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Section B Locked Notice */}
          {isSectionBLocked ? (
            <View accessibilityRole="alert" style={styles.sectionBLockWarning}>
              <Icon icon={AlertCircle} size={16} color={colors.amber} />
              <Text style={styles.sectionBLockWarningText}>
                You have already answered {SECTION_B_MAX_ATTEMPTS} numerical questions in Section B of {current.subject}. Clear one response to attempt this question.
              </Text>
            </View>
          ) : null}

          {/* Question Prompt Display */}
          {arData ? (
            <View style={styles.arContainer}>
              {arData.prefix ? <MathText text={arData.prefix} style={styles.questionText} /> : null}
              <View style={styles.arCard}>
                <Text style={styles.arLabel}>ASSERTION (A)</Text>
                <MathText text={arData.assertion} style={styles.arText} />
              </View>
              <View style={styles.arCard}>
                <Text style={styles.arLabel}>REASON (R)</Text>
                <MathText text={arData.reason} style={styles.arText} />
              </View>
            </View>
          ) : statementData ? (
            <View style={styles.statementContainer}>
              {statementData.prefix ? <MathText text={statementData.prefix} style={styles.statementPrefixText} /> : null}
              <View style={styles.statementCard}>
                <View style={styles.statementBadge}>
                  <Text style={styles.statementBadgeText}>STATEMENT I</Text>
                </View>
                <MathText text={statementData.statement1} style={styles.statementText} />
              </View>
              <View style={styles.statementCard}>
                <View style={styles.statementBadge}>
                  <Text style={styles.statementBadgeText}>STATEMENT II</Text>
                </View>
                <MathText text={statementData.statement2} style={styles.statementText} />
              </View>
              {statementData.suffix ? <MathText text={statementData.suffix} style={styles.statementSuffixText} /> : null}
            </View>
          ) : (
            <MathText text={current.prompt} style={styles.questionText} />
          )}

          {/* Diagrams / Images */}
          {current.images && current.images.some((img) => img.uri) ? (
            <View style={styles.diagramContainer}>
              {current.images
                .filter((img) => img.uri)
                .map((img, i) => (
                  <View key={i} style={styles.diagramCard}>
                    <Image accessibilityLabel={img.label || `Diagram ${i + 1} for question ${current.number}`} source={{ uri: img.uri! }} resizeMode="contain" style={styles.diagramImage} />
                    {img.label ? <Text style={styles.diagramLabel}>{img.label}</Text> : null}
                  </View>
                ))}
            </View>
          ) : null}

          {/* Integer / Numerical Value Input */}
          {isIntegerQuestion(current) ? (
            <View style={styles.integerPanel}>
              <TextInput
                accessibilityLabel={`Numerical answer for question ${current.number}`}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isSectionBLocked}
                inputMode="decimal"
                keyboardType="numbers-and-punctuation"
                onChangeText={setIntegerAnswer}
                placeholder={isSectionBLocked ? 'Section B limit reached (5/5)' : 'Enter numerical answer'}
                placeholderTextColor={colors.subtle}
                style={[styles.integerInput, isSectionBLocked && styles.inputDisabled]}
                value={current.selectedAnswer || ''}
              />
              <View style={styles.keypad}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', '.'].map((key) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={key === '-' ? 'Minus' : key === '.' ? 'Decimal point' : `Digit ${key}`}
                    accessibilityState={{ disabled: isSectionBLocked }}
                    onPress={() => pressKey(key)}
                    disabled={isSectionBLocked}
                    style={[styles.key, isSectionBLocked && styles.keyDisabled]}
                  >
                    <Text style={styles.keyText}>{key}</Text>
                  </Pressable>
                ))}
                <Pressable accessibilityRole="button" accessibilityLabel="Backspace" onPress={() => pressKey('backspace')} style={styles.key}>
                  <Text style={styles.keyText}>⌫</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Clear numerical answer" onPress={() => pressKey('clear')} style={styles.key}>
                  <Text style={styles.keyText}>Clear</Text>
                </Pressable>
              </View>
            </View>
          ) : isMulti ? (
            /* Multi-Correct Options (Checkboxes) */
            <View style={styles.options}>
              <Text style={styles.multiInstruction}>Select all correct options. Partial marks awarded for subset of correct options without penalties.</Text>
              {current.options.map((option, index) => {
                const selected = selectedMultiList.includes(index);
                return (
                  <Pressable
                    key={`${current.id}-${index}`}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`Option ${String.fromCharCode(65 + index)}: ${option}`}
                    accessibilityState={{ checked: selected, disabled: isSectionBLocked }}
                    onPress={() => toggleMultiOption(index)}
                    style={({ pressed }) => [styles.option, selected && styles.selectedOption, pressed && styles.optionPressed]}
                  >
                    <View style={[styles.optionCheckbox, selected && styles.selectedCheckbox]}>
                      <Icon icon={selected ? CheckSquare : Square} color={selected ? colors.primaryText : colors.muted} size={18} />
                    </View>
                    <View style={[styles.optionBullet, selected && styles.selectedBullet]}>
                      <Text style={[styles.optionLetter, selected && styles.selectedBulletText]}>{String.fromCharCode(65 + index)}</Text>
                    </View>
                    <MathText text={option} style={[styles.optionText, selected && styles.selectedOptionText]} />
                  </Pressable>
                );
              })}
            </View>
          ) : (
            /* Single Choice Options (Radio) */
            <View style={styles.options}>
              {current.options.map((option, index) => {
                const selected = current.selectedOption === index;
                return (
                  <Pressable
                    key={`${current.id}-${index}`}
                    accessibilityRole="radio"
                    accessibilityLabel={`Option ${String.fromCharCode(65 + index)}: ${option}`}
                    accessibilityState={{ selected, disabled: isSectionBLocked }}
                    onPress={() => setAnswer(index)}
                    style={({ pressed }) => [styles.option, selected && styles.selectedOption, pressed && styles.optionPressed]}
                  >
                    <View style={[styles.optionBullet, selected && styles.selectedBullet]}>
                      <Text style={[styles.optionLetter, selected && styles.selectedBulletText]}>{String.fromCharCode(65 + index)}</Text>
                    </View>
                    <MathText text={option} style={[styles.optionText, selected && styles.selectedOptionText]} />
                    {selected ? <Icon icon={Check} color={colors.primaryText} size={17} /> : null}
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Action Row: Clear response */}
          <View style={styles.actionRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Clear response" onPress={clearCurrentResponse} style={styles.clearButton}>
              <Icon icon={RotateCcw} color={colors.muted} size={14} />
              <Text style={styles.clearText}>Clear response</Text>
            </Pressable>
          </View>

          {/* Compact / Mobile Question Palette Drawer */}
          {!isWidePalette ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Question palette, ${bySubject.length} in ${activeSubject}`}
              accessibilityState={{ expanded: paletteOpen }}
              onPress={() => setPaletteOpen((open) => !open)}
              style={styles.paletteToggle}
            >
              <Text style={styles.paletteTitle}>
                Question palette <Text style={styles.paletteHint}>· {bySubject.length} in {activeSubject}</Text>
              </Text>
              <Icon icon={ChevronDown} color={colors.muted} size={16} />
            </Pressable>
          ) : null}

          {paletteOpen && !isWidePalette ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.palette}>
              {questions.map((question) => {
                const isCurrent = question.id === current.id;
                const isAns = isQuestionAnswered(question);
                const isRev = question.status === 'review';
                const isAnsAndRev = isAns && isRev;
                return (
                  <Pressable
                    key={question.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Question ${question.number}${isAns ? ', answered' : ''}${isRev ? ', marked for review' : ''}`}
                    accessibilityState={{ selected: isCurrent }}
                    onPress={() => selectQuestion(question)}
                    style={[
                      styles.paletteItem,
                      isAns && !isRev && styles.answeredPalette,
                      isRev && !isAns && styles.reviewPalette,
                      isAnsAndRev && styles.reviewAnsweredPalette,
                      isCurrent && styles.currentPalette,
                    ]}
                  >
                    <Text
                      style={[
                        styles.paletteText,
                        isAns && !isRev && styles.answeredPaletteText,
                        isRev && !isAns && styles.reviewPaletteText,
                        isCurrent && styles.currentPaletteText,
                      ]}
                    >
                      {question.number}
                    </Text>
                    {isAnsAndRev ? <View style={styles.palettePip} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </ScrollView>

        {/* Desktop Sidebar Question Palette */}
        {isWidePalette ? (
          <View style={styles.desktopPalette}>
            <Text style={styles.paletteHeading}>Question palette</Text>
            <Text style={styles.paletteSubheading}>
              {answered} answered · {questions.length - answered} remaining
            </Text>

            <View style={styles.paletteGrid}>
              {questions.map((question) => {
                const isCurrent = question.id === current.id;
                const isAns = isQuestionAnswered(question);
                const isRev = question.status === 'review';
                const isAnsAndRev = isAns && isRev;
                return (
                  <Pressable
                    key={question.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Question ${question.number}${isAns ? ', answered' : ''}${isRev ? ', marked for review' : ''}`}
                    accessibilityState={{ selected: isCurrent }}
                    onPress={() => selectQuestion(question)}
                    style={[
                      styles.paletteItem,
                      isAns && !isRev && styles.answeredPalette,
                      isRev && !isAns && styles.reviewPalette,
                      isAnsAndRev && styles.reviewAnsweredPalette,
                      isCurrent && styles.currentPalette,
                    ]}
                  >
                    <Text
                      style={[
                        styles.paletteText,
                        isAns && !isRev && styles.answeredPaletteText,
                        isRev && !isAns && styles.reviewPaletteText,
                        isCurrent && styles.currentPaletteText,
                      ]}
                    >
                      {question.number}
                    </Text>
                    {isAnsAndRev ? <View style={styles.palettePip} /> : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Official NTA 5-State Legend */}
            <View style={styles.legend}>
              <Text style={styles.legendTitle}>CBT Legend</Text>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, styles.legendNeutral]} />
                <Text style={styles.legendItem}>Not answered</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, styles.legendAnswered]} />
                <Text style={styles.legendItem}>Answered (Graded)</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, styles.legendMarked]} />
                <Text style={styles.legendItem}>Marked for review</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, styles.legendMarkedAnswered]}>
                  <View style={styles.legendDotInner} />
                </View>
                <Text style={styles.legendItem}>Answered & Marked (Graded)</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, styles.legendCurrent]} />
                <Text style={styles.legendItem}>Current active</Text>
              </View>
            </View>
          </View>
        ) : null}
      </View>

      {/* Bottom Footer Navigation */}
      <View style={styles.footer}>
        <PrimaryButton icon={ArrowLeft} label="Previous" onPress={goPrevious} variant="secondary" style={styles.footerButton} disabled={currentIndex === 0} />
        <PrimaryButton icon={currentIndex === questions.length - 1 ? Check : ArrowRight} label={currentIndex === questions.length - 1 ? 'Submit test' : 'Save & Next'} onPress={goNext} style={styles.footerButton} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={current.status === 'review' ? 'Remove review mark' : 'Mark question for review'}
          accessibilityState={{ selected: current.status === 'review' }}
          onPress={toggleReview}
          style={({ hovered }: PressableStyleState) => [styles.mobileMark, hovered && styles.mobileMarkHover]}
        >
          <Icon icon={Flag} color={current.status === 'review' ? colors.violetText : colors.muted} size={18} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  topBar: {
    alignItems: 'center',
    backgroundColor: colors.subtleSurface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  topLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.8 },
  timer: { fontFamily: tokens.font.monoBold, fontSize: 19, fontVariant: ['tabular-nums'], marginTop: 3 },
  progressValue: { color: colors.ink, fontFamily: tokens.font.monoMedium, fontSize: 13, fontVariant: ['tabular-nums'], marginTop: 5 },
  topDivider: { backgroundColor: colors.border, height: 30, marginHorizontal: 4, width: 1 },

  sectionBIndicator: {
    alignItems: 'center',
    backgroundColor: 'rgba(229, 195, 158, 0.12)',
    borderColor: 'rgba(229, 195, 158, 0.35)',
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sectionBIndicatorFull: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  sectionBIndicatorText: {
    color: colors.beige,
    fontFamily: tokens.font.monoMedium,
    fontSize: 10,
  },

  modeBadge: {
    alignItems: 'center',
    backgroundColor: colors.violetSoft,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    marginLeft: 'auto',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  modeBadgeScored: { backgroundColor: colors.greenSoft, borderColor: 'rgba(46,184,117,0.4)' },
  modeDot: { backgroundColor: colors.violet, borderRadius: tokens.radius.pill, height: 6, width: 6 },
  modeDotScored: { backgroundColor: colors.green },
  modeText: { color: colors.ink, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.4 },

  subjectTabs: { backgroundColor: 'rgba(255,255,255,0.02)', flexGrow: 0 },
  subjectTabsContent: { paddingHorizontal: 20, paddingVertical: 8 },
  subjectTab: {
    borderColor: 'transparent',
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: 7,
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
  activeSubjectTab: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  subjectText: { color: colors.muted, fontFamily: tokens.font.bodyMedium, fontSize: 13 },
  activeSubjectText: { color: colors.ink },
  subjectCount: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 11 },

  testLayout: { flex: 1, flexDirection: 'row' },
  questionScroll: { flex: 1, minWidth: 0 },
  questionPane: { padding: 20, paddingBottom: 40 },

  questionTop: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  questionTopLeft: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  questionTopRight: { alignItems: 'center', flexDirection: 'row', gap: 8 },

  questionCount: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 17 },
  questionTotal: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 13 },

  sectionTag: {
    backgroundColor: 'rgba(245, 239, 235, 0.05)',
    borderColor: colors.border,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sectionTagB: {
    backgroundColor: 'rgba(229, 195, 158, 0.15)',
    borderColor: colors.beige,
  },
  sectionTagText: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 0.8 },
  sectionTagTextB: { color: colors.beige, fontFamily: tokens.font.monoBold },

  multiTag: {
    backgroundColor: 'rgba(163, 40, 59, 0.15)',
    borderColor: colors.primary,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  multiTagText: { color: colors.onPrimary, fontFamily: tokens.font.monoBold, fontSize: 10, letterSpacing: 0.8 },

  roundButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  roundButtonActive: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
  },
  roundButtonText: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 11 },
  roundButtonTextActive: { color: colors.amber, fontFamily: tokens.font.monoBold },

  markButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(245, 239, 235, 0.04)',
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  markText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12 },
  markedText: { color: colors.violetText, fontFamily: tokens.font.bodyBold },

  sectionBLockWarning: {
    alignItems: 'center',
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
    padding: 12,
  },
  sectionBLockWarningText: {
    color: colors.ink,
    flex: 1,
    fontFamily: tokens.font.bodyMedium,
    fontSize: 12,
    lineHeight: 18,
  },

  questionText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 16, lineHeight: 26, marginBottom: 20 },

  // Assertion-Reasoning Cards
  arContainer: { gap: 12, marginBottom: 20 },
  arCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    padding: 14,
  },
  arLabel: {
    color: colors.beige,
    fontFamily: tokens.font.monoBold,
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  arText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 14, lineHeight: 22 },

  // Statement Questions Cards
  statementContainer: { gap: 12, marginBottom: 20 },
  statementPrefixText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 15, lineHeight: 24, marginBottom: 4 },
  statementCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  statementBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderStrong,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statementBadgeText: {
    color: colors.primaryText,
    fontFamily: tokens.font.monoBold,
    fontSize: 10,
    letterSpacing: 1.1,
  },
  statementText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 15, lineHeight: 24 },
  statementSuffixText: { color: colors.beige, fontFamily: tokens.font.bodyMedium, fontSize: 13, lineHeight: 22, marginTop: 4 },

  diagramContainer: { gap: 12, marginBottom: 20 },
  diagramCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    padding: 12,
  },
  diagramImage: { height: 220, width: '100%' },
  diagramLabel: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 11, marginTop: 8 },

  // Options
  options: { gap: 10, marginBottom: 20 },
  multiInstruction: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginBottom: 4 },
  option: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
    padding: 14,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.16s ease',
        WebkitTapHighlightColor: 'transparent',
      } as any,
    }),
  },
  optionPressed: { opacity: 0.8 },
  selectedOption: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  optionCheckbox: { marginRight: 2 },
  selectedCheckbox: {},
  optionBullet: {
    alignItems: 'center',
    backgroundColor: colors.elevated,
    borderRadius: tokens.radius.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  selectedBullet: { backgroundColor: colors.primary },
  optionLetter: { color: colors.muted, fontFamily: tokens.font.monoBold, fontSize: 12 },
  selectedBulletText: { color: colors.onPrimary },
  optionText: { color: colors.ink, flex: 1, fontFamily: tokens.font.body, fontSize: 14, lineHeight: 21, minWidth: 0 },
  selectedOptionText: { color: colors.ink, fontFamily: tokens.font.bodyMedium },

  // Keypad
  integerPanel: { marginBottom: 20 },
  integerInput: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: tokens.font.monoBold,
    fontSize: 20,
    padding: 14,
    textAlign: 'center',
  },
  inputDisabled: { opacity: 0.5 },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, maxWidth: 360 },
  key: {
    alignItems: 'center',
    backgroundColor: colors.elevated,
    borderColor: colors.border,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: '22%',
  },
  keyDisabled: { opacity: 0.4 },
  keyText: { color: colors.ink, fontFamily: tokens.font.monoBold, fontSize: 16 },

  actionRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'flex-start', marginVertical: 12 },
  clearButton: { alignItems: 'center', flexDirection: 'row', gap: 6, minHeight: 44, paddingHorizontal: 4, paddingVertical: 8 },
  clearText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12 },

  // Palette drawer
  paletteToggle: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingTop: 14,
  },
  paletteTitle: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  paletteHint: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12 },
  palette: { gap: 8, paddingVertical: 12 },
  paletteItem: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    position: 'relative',
    width: 44,
  },
  answeredPalette: { backgroundColor: colors.greenSoft, borderColor: colors.green },
  reviewPalette: { backgroundColor: colors.violetSoft, borderColor: colors.violet },
  reviewAnsweredPalette: { backgroundColor: colors.violetSoft, borderColor: colors.violet },
  palettePip: {
    backgroundColor: colors.green,
    borderRadius: tokens.radius.pill,
    height: 6,
    position: 'absolute',
    right: 2,
    top: 2,
    width: 6,
  },
  currentPalette: { borderColor: colors.primary, borderWidth: 2 },
  paletteText: { color: colors.muted, fontFamily: tokens.font.monoMedium, fontSize: 13 },
  answeredPaletteText: { color: colors.green },
  reviewPaletteText: { color: colors.violetText },
  currentPaletteText: { color: colors.ink, fontFamily: tokens.font.monoBold },

  // Desktop sidebar palette
  desktopPalette: {
    backgroundColor: colors.card,
    borderLeftColor: colors.border,
    borderLeftWidth: 1,
    padding: 20,
    width: 280,
  },
  paletteHeading: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 15 },
  paletteSubheading: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginBottom: 16, marginTop: 4 },
  paletteGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },

  legend: { borderTopColor: colors.border, borderTopWidth: 1, marginTop: 22, paddingTop: 16 },
  legendTitle: { color: colors.muted, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2, marginBottom: 10, textTransform: 'uppercase' },
  legendRow: { alignItems: 'center', flexDirection: 'row', gap: 9, marginBottom: 8 },
  legendDot: { borderRadius: tokens.radius.pill, height: 12, width: 12 },
  legendNeutral: { backgroundColor: colors.elevated, borderColor: colors.border, borderWidth: 1 },
  legendAnswered: { backgroundColor: colors.green },
  legendMarked: { backgroundColor: colors.violet },
  legendMarkedAnswered: {
    alignItems: 'center',
    backgroundColor: colors.violet,
    justifyContent: 'center',
  },
  legendDotInner: { backgroundColor: colors.green, borderRadius: tokens.radius.pill, height: 5, width: 5 },
  legendCurrent: { borderColor: colors.primary, borderWidth: 2 },
  legendItem: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11 },

  // Footer
  footer: {
    alignItems: 'center',
    backgroundColor: colors.footerBg,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  footerButton: { flex: 1 },
  mobileMark: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  mobileMarkHover: { borderColor: colors.borderStrong },
});

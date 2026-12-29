import { MistakeCategory, Question } from '../models';
import { colors } from '../theme';

export const INTEGER_DECIMAL_TOLERANCE = 0.01;
export const SECTION_B_MAX_ATTEMPTS = 5;

export const questionMarks = (question: Question): number => question.marks ?? 4;
export const questionPenalty = (question: Question): number =>
  question.negative ?? (isIntegerQuestion(question) ? 0 : isMultipleCorrectQuestion(question) ? 2 : 1);

export const isIntegerQuestion = (question: Question): boolean => question.type === 'integer';

export const isMultipleCorrectQuestion = (question: Question): boolean =>
  question.type === 'multiple' || question.type === 'multiple_choice';

export const isAssertionReasonQuestion = (question: Question): boolean =>
  question.type === 'assertion_reason' || /assertion\s*\(a\)/i.test(question.prompt);

export const numericAnswer = (value?: string | null): number | null => {
  if (value == null || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const sanitizeNumericInput = (value: string): string => {
  const filtered = value.replace(/[^0-9.-]/g, '');
  const negative = filtered.startsWith('-');
  const unsigned = filtered.replace(/-/g, '');
  const parts = unsigned.split('.');
  const decimal = parts.slice(1).join('');
  return `${negative ? '-' : ''}${parts[0] || ''}${parts.length > 1 ? `.${decimal}` : ''}`;
};

export const isCompleteNumericInput = (value: string): boolean => /^-?(?:\d+\.?\d*|\.\d+)$/.test(value);

export const isQuestionAnswered = (question: Question): boolean => {
  if (isIntegerQuestion(question)) return numericAnswer(question.selectedAnswer) !== null;
  if (isMultipleCorrectQuestion(question)) {
    return Boolean(question.selectedOptions && question.selectedOptions.length > 0) || question.selectedOption !== null;
  }
  return question.selectedOption !== null && question.selectedOption !== undefined;
};

export const hasCorrectAnswer = (question: Question): boolean => {
  if (isIntegerQuestion(question)) return numericAnswer(question.correctAnswer) !== null;
  if (isMultipleCorrectQuestion(question)) {
    return Boolean(question.correctOptions && question.correctOptions.length > 0) || question.correctOption !== null;
  }
  return question.correctOption !== null && question.correctOption !== undefined;
};

export const getCorrectOptionsList = (question: Question): number[] => {
  if (question.correctOptions && question.correctOptions.length > 0) return question.correctOptions;
  if (question.correctOption !== null && question.correctOption !== undefined) return [question.correctOption];
  return [];
};

export const getSelectedOptionsList = (question: Question): number[] => {
  if (question.selectedOptions && question.selectedOptions.length > 0) return question.selectedOptions;
  if (question.selectedOption !== null && question.selectedOption !== undefined) return [question.selectedOption];
  return [];
};

export const calculateQuestionScore = (question: Question): number => {
  if (!isQuestionAnswered(question) || !hasCorrectAnswer(question)) return 0;

  if (isIntegerQuestion(question)) {
    return isQuestionCorrect(question) ? questionMarks(question) : -questionPenalty(question);
  }

  if (isMultipleCorrectQuestion(question)) {
    const correctList = getCorrectOptionsList(question);
    const selectedList = getSelectedOptionsList(question);
    if (!selectedList.length) return 0;

    const correctSet = new Set(correctList);
    const hasIncorrect = selectedList.some((opt) => !correctSet.has(opt));

    if (hasIncorrect) {
      return -questionPenalty(question);
    }

    if (selectedList.length === correctSet.size) {
      return questionMarks(question);
    }

    // JEE Advanced partial marking: +1 mark per correct option selected when no wrong option is selected
    return Math.max(1, Math.min(questionMarks(question) - 1, selectedList.length));
  }

  return isQuestionCorrect(question) ? questionMarks(question) : -questionPenalty(question);
};

export const isQuestionCorrect = (question: Question): boolean => {
  if (isIntegerQuestion(question)) {
    const expected = numericAnswer(question.correctAnswer);
    const actual = numericAnswer(question.selectedAnswer);
    if (expected === null || actual === null) return false;
    return Number.isInteger(expected)
      ? actual === expected
      : Math.abs(actual - expected) <= INTEGER_DECIMAL_TOLERANCE;
  }

  if (isMultipleCorrectQuestion(question)) {
    const correct = getCorrectOptionsList(question);
    const selected = getSelectedOptionsList(question);
    if (correct.length !== selected.length) return false;
    const correctSet = new Set(correct);
    return selected.every((opt) => correctSet.has(opt));
  }

  return question.correctOption !== null && question.selectedOption === question.correctOption;
};

export const isQuestionPartial = (question: Question): boolean => {
  if (!isMultipleCorrectQuestion(question)) return false;
  const score = calculateQuestionScore(question);
  return score > 0 && score < questionMarks(question);
};

export const answerLabel = (question: Question, selected: boolean): string => {
  if (isIntegerQuestion(question)) return (selected ? question.selectedAnswer : question.correctAnswer) || '—';

  if (isMultipleCorrectQuestion(question)) {
    const list = selected ? getSelectedOptionsList(question) : getCorrectOptionsList(question);
    if (!list.length) return '—';
    return list.map((idx) => `(${String.fromCharCode(65 + idx)}) ${question.options[idx] || ''}`).join('  |  ');
  }

  const option = selected ? question.selectedOption : question.correctOption;
  return option === null || option === undefined ? '—' : `(${String.fromCharCode(65 + option)}) ${question.options[option] || '—'}`;
};

export const answerLetterOnly = (question: Question, selected: boolean): string => {
  if (isIntegerQuestion(question)) return (selected ? question.selectedAnswer : question.correctAnswer) || '—';
  if (isMultipleCorrectQuestion(question)) {
    const list = selected ? getSelectedOptionsList(question) : getCorrectOptionsList(question);
    if (!list.length) return '—';
    return list.map((idx) => String.fromCharCode(65 + idx)).join(', ');
  }
  const option = selected ? question.selectedOption : question.correctOption;
  return option === null || option === undefined ? '—' : String.fromCharCode(65 + option);
};

export const getOptionReviewStatus = (
  question: Question,
  optionIndex: number
): 'correct' | 'wrong' | 'neutral' => {
  const correctList = getCorrectOptionsList(question);
  const selectedList = getSelectedOptionsList(question);
  const isCorrect = correctList.includes(optionIndex);
  const isSelected = selectedList.includes(optionIndex);

  if (isCorrect) return 'correct';
  if (isSelected && !isCorrect) return 'wrong';
  return 'neutral';
};

// Section B JEE Main Rules
export const getSectionBAnsweredCount = (questions: Question[], subject: string): number => {
  return questions.filter(
    (q) => q.subject === subject && q.section === 'B' && isQuestionAnswered(q)
  ).length;
};

export const canAttemptSectionB = (questions: Question[], currentQuestion: Question): boolean => {
  if (currentQuestion.section !== 'B') return true;
  if (isQuestionAnswered(currentQuestion)) return true;
  const count = getSectionBAnsweredCount(questions, currentQuestion.subject);
  return count < SECTION_B_MAX_ATTEMPTS;
};

// Mistake Categories for Ranker Error Autopsy
export const MISTAKE_CONFIG: Record<
  MistakeCategory,
  { label: string; badge: string; description: string; color: string; softColor: string }
> = {
  silly: {
    label: 'Silly Mistake',
    badge: 'CALCULATION / SLIP',
    description: 'Sign error, calculation slip, or formula misapplication.',
    color: colors.redText,
    softColor: colors.redSoft,
  },
  concept: {
    label: 'Concept Void',
    badge: 'THEORY / FORMULA GAP',
    description: 'Did not know the underlying concept or forgot formula.',
    color: colors.amber,
    softColor: colors.amberSoft,
  },
  trap: {
    label: 'Question Trap',
    badge: 'MISREAD / TRAP',
    description: 'Missed "NOT correct", trick wording, or wrong units.',
    color: colors.beige,
    softColor: colors.beigeSoft,
  },
  guess: {
    label: 'Time Panic',
    badge: 'RUSHED / GUESS',
    description: 'Wild guess or panicked attempt under time pressure.',
    color: colors.primaryText,
    softColor: colors.primarySoft,
  },
};

export type Screen = 'home' | 'capture' | 'processing' | 'review' | 'test' | 'result' | 'notebook' | 'library';

export type Subject = string;

export type QuestionType =
  | 'single'
  | 'multiple'
  | 'integer'
  | 'single_choice'
  | 'multiple_choice'
  | 'assertion_reason'
  | 'true_false'
  | 'short_answer'
  | 'unknown';

export type MistakeCategory = 'silly' | 'concept' | 'trap' | 'guess';

export type QuestionImage = {
  kind: 'crop' | 'diagram' | 'page' | 'table' | 'unknown';
  label: string;
  uri?: string | null;
  page?: number | null;
};

export type QuestionStatus = 'unanswered' | 'answered' | 'review';
export type AnswerKeyKind = 'option' | 'integer';
export type AnswerKeyStatus = 'ok' | 'missing' | 'conflict' | 'type_mismatch';
export type AnswerKeyEntry = { q: number; value: string; kind: AnswerKeyKind; confidence: number; status: AnswerKeyStatus };
export type AnswerKeyData = { answers: AnswerKeyEntry[]; expectedCount: number; keyCount: number; source?: 'typed' | 'uploaded' | 'embedded' | 'mixed' };

export type Question = {
  mockData?: boolean;
  id: number;
  number: number;
  subject: Subject;
  prompt: string;
  options: string[];
  type?: QuestionType;
  correctOption: number | null;
  selectedOption: number | null;
  correctOptions?: number[];
  selectedOptions?: number[];
  correctAnswer?: string | null;
  selectedAnswer?: string | null;
  section?: 'A' | 'B';
  mistakeType?: MistakeCategory | null;
  studentNote?: string;
  roundFlag?: 1 | 2;
  confidence: number;
  status: QuestionStatus;
  explanation: string;
  marks?: number;
  negative?: number;
  timeSpentMs?: number;
  images?: QuestionImage[];
};

export type ProcessingSource = 'scan' | 'upload' | 'answer-key';

export type LocalAsset = {
  uri: string;
  name: string;
  mimeType: string;
  width?: number;
  height?: number;
};

export type SavedTest = {
  id: string;
  title: string;
  source: ProcessingSource | 'demo';
  mode: 'graded' | 'practice';
  hasAnswerKey: boolean;
  answerKey?: AnswerKeyData;
  questions: Question[];
  createdAt: string;
  updatedAt: string;
};

export type SectionSummary = {
  subject: Subject;
  correct: number;
  attempted: number;
  total: number;
  color: string;
};

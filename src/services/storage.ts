import AsyncStorage from '@react-native-async-storage/async-storage';
import { AnswerKeyData, Question, SavedTest } from '../models';
import { hasMockQuestions } from './mockData';

const SAVED_TESTS_KEY = '@paper2cbt/saved-tests';
const DRAFT_KEY = '@paper2cbt/draft';

export type Draft = { questions: Question[]; testId: string; title: string; mode: 'graded' | 'practice'; hasAnswerKey: boolean; answerKey?: AnswerKeyData };

export async function loadSavedTests(): Promise<SavedTest[]> {
  const raw = await AsyncStorage.getItem(SAVED_TESTS_KEY);
  return raw ? (JSON.parse(raw) as SavedTest[]).filter((test) => test.source !== 'demo' && test.id !== 'demo' && !hasMockQuestions(test.questions)) : [];
}

export async function saveTest(test: SavedTest): Promise<void> {
  if (test.source === 'demo' || test.id === 'demo' || hasMockQuestions(test.questions)) return;
  const tests = await loadSavedTests();
  const next = [test, ...tests.filter((item) => item.id !== test.id)].slice(0, 20);
  await AsyncStorage.setItem(SAVED_TESTS_KEY, JSON.stringify(next));
}

export async function loadDraft(): Promise<Draft | null> {
  const raw = await AsyncStorage.getItem(DRAFT_KEY);
  const draft = raw ? JSON.parse(raw) as Draft : null;
  return draft && draft.testId !== 'demo' && !hasMockQuestions(draft.questions) ? draft : null;
}

export async function saveDraft(draft: Draft): Promise<void> {
  if (draft.testId === 'demo' || hasMockQuestions(draft.questions)) return;
  await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export async function clearDraft(): Promise<void> {
  await AsyncStorage.removeItem(DRAFT_KEY);
}

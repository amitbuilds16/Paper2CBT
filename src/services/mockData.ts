import { Question } from '../models';

// Also recognize the old backend fixture, which was saved without provenance.
export const hasMockQuestions = (questions: Question[]): boolean =>
  questions.some((question) => question.mockData || question.subject === 'Mock Mathematics');

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StatusBar } from 'react-native';
import { FONT_FAMILIES, useAppFonts } from './src/fonts';
import { DEMO_TESTS, DemoTest, getSectionSummaries } from './src/data/sampleTest';
import { DemoPickerModal } from './src/components/DemoPickerModal';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { NotebookScreen } from './src/screens/NotebookScreen';
import { ProcessingScreen } from './src/screens/ProcessingScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { ReviewScreen } from './src/screens/ReviewScreen';
import { TestScreen } from './src/screens/TestScreen';
import { AnswerKeyData, LocalAsset, ProcessingSource, Question, SavedTest, Screen } from './src/models';
import { clearDraft, loadDraft, loadSavedTests, saveDraft, saveTest } from './src/services/storage';
import { hasMockQuestions } from './src/services/mockData';
import { ThemeProvider, useTheme } from './src/themeContext';

const cloneDemoQuestions = (demo: DemoTest): Question[] =>
  demo.questions.map((question) => ({
    ...question,
    mockData: true,
    options: [...question.options],
    selectedOption: null,
    selectedOptions: question.selectedOptions ? [] : undefined,
    selectedAnswer: null,
    status: 'unanswered' as const,
  }));
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function AppContent() {
  const { isDark, colors } = useTheme();
  const [fontsLoaded] = useAppFonts();
  const [screen, setScreen] = useState<Screen>('home');
  const [processingSource, setProcessingSource] = useState<ProcessingSource>('scan');
  const [pages, setPages] = useState<LocalAsset[]>([]);
  const [pdf, setPdf] = useState<LocalAsset>();
  const [answerKey, setAnswerKey] = useState<LocalAsset>();
  const [answerKeyText, setAnswerKeyText] = useState('');
  const [testName, setTestName] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [testId, setTestId] = useState(newId());
  const [title, setTitle] = useState('Imported paper');
  const [hasAnswerKey, setHasAnswerKey] = useState(false);
  const [answerKeyData, setAnswerKeyData] = useState<AnswerKeyData>();
  const [savedTests, setSavedTests] = useState<SavedTest[]>([]);
  const [hasResume, setHasResume] = useState(false);
  const [examDuration, setExamDuration] = useState(20);
  const [demoPickerOpen, setDemoPickerOpen] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState(false);

  useEffect(() => {
    void Promise.all([loadSavedTests(), loadDraft()]).then(([tests, draft]) => {
      setSavedTests(tests);
      if (draft) {
        setQuestions(draft.questions);
        setTestId(draft.testId);
        setTitle(draft.title);
        setHasAnswerKey(draft.hasAnswerKey);
        setAnswerKeyData(draft.answerKey);
        setHasResume(true);
      }
    }).catch(() => undefined);
  }, []);

  const persistCurrent = useCallback(async (nextQuestions: Question[] = questions) => {
    if (!nextQuestions.length || hasMockQuestions(nextQuestions)) return;
    await saveDraft({ questions: nextQuestions, testId, title, mode: hasAnswerKey ? 'graded' : 'practice', hasAnswerKey, answerKey: answerKeyData });
    setHasResume(true);
    await saveTest({ id: testId, title, source: processingSource, mode: hasAnswerKey ? 'graded' : 'practice', hasAnswerKey, answerKey: answerKeyData, questions: nextQuestions, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    setSavedTests(await loadSavedTests());
  }, [answerKeyData, hasAnswerKey, processingSource, questions, testId, title]);

  const updateQuestions = (nextQuestions: Question[]) => {
    setQuestions(nextQuestions);
    void persistCurrent(nextQuestions);
  };

  const beginCapture = (source: ProcessingSource) => {
    setProcessingSource(source);
    setPages([]);
    setPdf(undefined);
    setAnswerKey(undefined);
    setAnswerKeyText('');
    setTestName('');
    setAnswerKeyData(undefined);
    setScreen('capture');
  };

  const startProcessing = (nextPages: LocalAsset[], nextAnswerKey?: LocalAsset, nextAnswerKeyText?: string, nextPdf?: LocalAsset, nextTestName?: string) => {
    setPages(nextPages);
    setAnswerKey(nextAnswerKey);
    setAnswerKeyText(nextAnswerKeyText || '');
    setPdf(nextPdf);
    setTestName(nextTestName || '');
    setScreen('processing');
  };

  const completeProcessing = useCallback((result: { questions: Question[]; title: string; hasAnswerKey: boolean; answerKey?: AnswerKeyData }) => {
    const id = newId();
    const resultTitle = testName.trim() || result.title;
    setIsDemoSession(false);
    setQuestions(result.questions);
    setTestId(id);
    setTitle(resultTitle);
    setHasAnswerKey(result.hasAnswerKey);
    setAnswerKeyData(result.answerKey);
    setScreen('review');
    void saveDraft({ questions: result.questions, testId: id, title: resultTitle, mode: result.hasAnswerKey ? 'graded' : 'practice', hasAnswerKey: result.hasAnswerKey, answerKey: result.answerKey });
    void saveTest({ id, title: resultTitle, source: processingSource, mode: result.hasAnswerKey ? 'graded' : 'practice', hasAnswerKey: result.hasAnswerKey, answerKey: result.answerKey, questions: result.questions, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }).then(() => loadSavedTests()).then(setSavedTests);
  }, [processingSource, testName]);

  const openDemoPicker = () => {
    setDemoPickerOpen(true);
  };

  const launchDemo = (demo: DemoTest) => {
    const cloned = cloneDemoQuestions(demo);
    setDemoPickerOpen(false);
    setIsDemoSession(true);
    setQuestions(cloned);
    setTestId('demo');
    setTitle(demo.title);
    setHasAnswerKey(true);
    setAnswerKeyData(undefined);
    setExamDuration(demo.durationMinutes);
    setProcessingSource('scan');
    setScreen('review');
  };

  const resumeOrPickDemo = () => {
    if (hasResume && questions.length) {
      setIsDemoSession(false);
      setScreen('test');
      return;
    }
    openDemoPicker();
  };

  const openSavedTest = (test: SavedTest) => {
    setIsDemoSession(test.source === 'demo' || test.id === 'demo');
    setQuestions(test.questions);
    setTestId(test.id);
    setTitle(test.title);
    setHasAnswerKey(test.hasAnswerKey);
    setAnswerKeyData(test.answerKey);
    setProcessingSource(test.source === 'demo' ? 'scan' : test.source);
    setScreen('review');
  };

  const resetToHome = () => {
    void clearDraft();
    setHasResume(false);
    setScreen('home');
  };

  const finishTest = async () => {
    await persistCurrent();
    await clearDraft();
    setHasResume(false);
    setScreen('result');
  };

  const reattemptMistakes = (targetQuestions: Question[]) => {
    if (!targetQuestions.length) return;
    const freshQuestions: Question[] = targetQuestions.map((q, idx) => ({
      ...q,
      id: idx + 1,
      number: idx + 1,
      selectedOption: null,
      selectedOptions: [],
      selectedAnswer: null,
      status: 'unanswered' as const,
      timeSpentMs: 0,
    }));
    const newTestId = newId();
    const retestTitle = `Re-Test: ${title.replace(/^Re-Test:\s*/i, '')}`;
    setQuestions(freshQuestions);
    setTestId(newTestId);
    setTitle(retestTitle);
    setHasAnswerKey(true);
    setExamDuration(Math.max(5, Math.round(freshQuestions.length * 2)));
    setScreen('test');
    void saveDraft({
      questions: freshQuestions,
      testId: newTestId,
      title: retestTitle,
      mode: 'graded',
      hasAnswerKey: true,
      answerKey: answerKeyData,
    });
  };

  const updateAnswerKey = (next: AnswerKeyData) => {
    const nextQuestions = questions.map((question) => {
      const entry = next.answers.find((item) => item.q === question.number);
      if (!entry) return question;
      if (question.type === 'integer') return { ...question, correctAnswer: entry.value || null, correctOption: null };
      if (question.type === 'multiple' || question.type === 'multiple_choice') {
        const tokens = entry.value.split(/\s*[,/&]\s*/).map((t) => t.trim().toUpperCase()).filter(Boolean);
        const indices = tokens
          .map((t) => (/^[A-D]$/.test(t) ? t.charCodeAt(0) - 65 : /^\d+$/.test(t) ? Number(t) - 1 : question.options.findIndex((opt) => opt.trim().toUpperCase() === t)))
          .filter((idx) => idx >= 0);
        return {
          ...question,
          correctOptions: indices,
          correctOption: indices[0] ?? null,
          correctAnswer: null,
        };
      }
      const first = entry.value.split(/\s*[,/]\s*/)[0]?.trim().toUpperCase() || '';
      const optionIndex = /^[A-D]$/.test(first) ? first.charCodeAt(0) - 65 : /^\d+$/.test(first) ? Number(first) - 1 : question.options.findIndex((option) => option.trim().toUpperCase() === first);
      return { ...question, correctOption: optionIndex >= 0 ? optionIndex : null, correctAnswer: null };
    });
    setQuestions(nextQuestions);
    setAnswerKeyData(next);
    void saveDraft({ questions: nextQuestions, testId, title, mode: hasAnswerKey ? 'graded' : 'practice', hasAnswerKey, answerKey: next });
    void saveTest({ id: testId, title, source: processingSource, mode: hasAnswerKey ? 'graded' : 'practice', hasAnswerKey, answerKey: next, questions: nextQuestions, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }).then(() => loadSavedTests()).then(setSavedTests);
  };

  const summaries = useMemo(() => getSectionSummaries(questions), [questions]);

  useEffect(() => {
    if (fontsLoaded && typeof document !== 'undefined' && document.fonts) {
      const results = Object.entries(FONT_FAMILIES).map(([role, family]) => ({ role, family, loaded: document.fonts.check(`16px "${family}"`) }));
      console.info('[Paper2CBT fonts]', results);
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = colors.background;
      document.body.style.color = colors.ink;
      const styleId = 'paper2cbt-global-web-styles';
      let style = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!style) {
        style = document.createElement('style');
        style.id = styleId;
        document.head.appendChild(style);
      }
      style.textContent = `
        * {
          -webkit-tap-highlight-color: transparent !important;
        }
        [role="button"]:focus:not(:focus-visible),
        button:focus:not(:focus-visible),
        a:focus:not(:focus-visible),
        [tabindex]:focus:not(:focus-visible) {
          outline: none !important;
          box-shadow: none;
        }
        [role="button"]:focus-visible,
        button:focus-visible,
        a:focus-visible,
        [tabindex]:focus-visible,
        input:focus-visible,
        textarea:focus-visible {
          outline: 2px solid ${colors.focusRing} !important;
          outline-offset: 2px !important;
          box-shadow: 0 0 0 4px ${isDark ? 'rgba(229, 195, 158, 0.18)' : 'rgba(147, 30, 48, 0.16)'} !important;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
        }
        .katex {
          font-size: 1.08em !important;
          line-height: 1.2 !important;
        }
      `;
      if (!document.getElementById('katex-css')) {
        const link = document.createElement('link');
        link.id = 'katex-css';
        link.rel = 'stylesheet';
        link.href = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';
        document.head.appendChild(link);
      }
      if (!document.getElementById('katex-js')) {
        const script = document.createElement('script');
        script.id = 'katex-js';
        script.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';
        script.async = true;
        document.head.appendChild(script);
      }
    }
  }, [colors.background, colors.focusRing, colors.ink, fontsLoaded, isDark]);

  if (!fontsLoaded) return null;

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      {screen === 'home' ? <HomeScreen hasResume={hasResume} onDemo={resumeOrPickDemo} onLibrary={() => setScreen('library')} onOpenTest={openSavedTest} onStart={beginCapture} tests={savedTests} /> : null}
      {screen === 'capture' ? <CaptureScreen onBack={() => setScreen('home')} onDemo={openDemoPicker} onSubmit={startProcessing} source={processingSource} /> : null}
      {screen === 'processing' ? <ProcessingScreen answerKey={answerKey} answerKeyText={answerKeyText} onBack={() => setScreen('capture')} onComplete={completeProcessing} onRetake={() => setScreen('capture')} pages={pages} pdf={pdf} source={processingSource} /> : null}
      {screen === 'review' ? <ReviewScreen answerKey={answerKeyData} hasAnswerKey={hasAnswerKey} isDemo={isDemoSession} onAnswerKeyChange={updateAnswerKey} onBack={() => setScreen('home')} onChange={updateQuestions} onStartTest={(scored = true, durationMinutes = 20) => { setHasAnswerKey(scored); setExamDuration(durationMinutes); setScreen('test'); }} questions={questions} /> : null}
      {screen === 'test' ? <TestScreen durationMinutes={examDuration} hasAnswerKey={hasAnswerKey} onBack={() => setScreen('review')} onChange={updateQuestions} onFinish={finishTest} questions={questions} /> : null}
      {screen === 'result' ? <ResultScreen hasAnswerKey={hasAnswerKey} isDemo={isDemoSession} onChangeQuestions={updateQuestions} onHome={resetToHome} onNotebook={() => setScreen('notebook')} onReattempt={reattemptMistakes} questions={questions} summaries={summaries} /> : null}
      {screen === 'notebook' ? <NotebookScreen hasAnswerKey={hasAnswerKey} onBack={() => setScreen('result')} onChangeQuestions={updateQuestions} onReattempt={reattemptMistakes} questions={questions} /> : null}
      {screen === 'library' ? <LibraryScreen onBack={() => setScreen('home')} onDemo={openDemoPicker} onOpen={openSavedTest} tests={savedTests} /> : null}
      <DemoPickerModal
        onClose={() => setDemoPickerOpen(false)}
        onSelect={launchDemo}
        tests={DEMO_TESTS}
        visible={demoPickerOpen}
      />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, Check, FileText, LoaderCircle, RefreshCw } from 'lucide-react-native';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { PrimaryButton } from '../components/PrimaryButton';
import { ProgressBar } from '../components/ProgressBar';
import { LocalAsset, ProcessingSource } from '../models';
import { parseQuestionPages, retryFailedPages, type ParseJobResult, type ParseProgressEvent } from '../services/api';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  source: ProcessingSource;
  pages: LocalAsset[];
  pdf?: LocalAsset;
  answerKey?: LocalAsset;
  answerKeyText?: string;
  onComplete: (result: ParseJobResult) => void;
  onRetake: () => void;
  onBack: () => void;
};

type PageState = 'queued' | 'processing' | 'retrying' | 'complete' | 'error';

export const ProcessingScreen = ({ source, pages, pdf, answerKey, answerKeyText, onComplete, onRetake, onBack }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [pageCount, setPageCount] = useState(pages.length || (pdf ? 1 : 0));
  const [pageStates, setPageStates] = useState<PageState[]>(Array.from({ length: pages.length || (pdf ? 1 : 0) }, () => 'queued'));
  const [error, setError] = useState<string>();
  const [retrying, setRetrying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [latestResult, setLatestResult] = useState<ParseJobResult>();
  const [jobId, setJobId] = useState<string>();
  const [readyQuestions, setReadyQuestions] = useState<Array<{ number: number; text: string; subject: string; confidence: number }>>([]);
  const [pageMessages, setPageMessages] = useState<string[]>([]);
  const startedRef = useRef(false);

  useEffect(() => { const timer = setInterval(() => setElapsed((value) => value + 1), 1000); return () => clearInterval(timer); }, []);

  const handleProgress = (event: ParseProgressEvent) => {
    if (event.page) {
      setPageCount((current) => Math.max(current, event.page || 0));
      setPageStates((current) => { const next = [...current]; while (next.length < (event.page || 0)) next.push('queued'); next[(event.page || 1) - 1] = event.status === 'retrying' ? 'retrying' : event.status === 'complete' ? 'complete' : event.status === 'error' ? 'error' : 'processing'; return next; });
      if (event.message) setPageMessages((current) => { const next = [...current]; while (next.length < (event.page || 0)) next.push(''); next[(event.page || 1) - 1] = event.message || ''; return next; });
    }
    if (event.questions?.length) setReadyQuestions((current) => { const map = new Map(current.map((question) => [`${question.subject}-${question.number}-${question.text}`, question])); event.questions?.forEach((question) => map.set(`${question.subject}-${question.number}-${question.text}`, question)); return [...map.values()]; });
    if (event.status === 'retrying' || event.status === 'error') setError(event.message || 'A page needs attention.');
    if (event.status === 'complete' && event.message) setError(undefined);
  };

  const run = async () => {
    setError(undefined);
    setLatestResult(undefined);
    setJobId(undefined);
    setReadyQuestions([]);
    setRetrying(true);
    setPageStates((current) => current.map(() => 'processing'));
    try {
      const result = await parseQuestionPages(pages, answerKey, answerKeyText, pdf, handleProgress);
      setJobId(result.jobId);
      setLatestResult(result);
      setPageCount(result.pageResults.length);
      setPageStates(result.pageResults.map((page) => page.status === 'error' ? 'error' : 'complete'));
      const failedPages = result.pageResults.filter((page) => page.status === 'error');
      if (failedPages.length) {
        setError(failedPages.map((page) => `Page ${page.page}: ${page.error || 'could not be read.'}`).join('\n'));
        return;
      }
      onComplete(result);
    } catch (caught) {
      setPageStates((current) => current.map((state) => state === 'processing' ? 'error' : state));
      setError(caught instanceof Error ? caught.message : 'Processing failed.');
    } finally {
      setRetrying(false);
    }
  };

  const retryFailed = async () => {
    if (retrying || !jobId || !latestResult) return;
    const failedPages = latestResult.pageResults.filter((page) => page.status === 'error').map((page) => page.page);
    if (!failedPages.length) return;
    setRetrying(true);
    setError(undefined);
    try {
      const result = await retryFailedPages(jobId, failedPages, Boolean(answerKey || answerKeyText?.trim()), handleProgress);
      setLatestResult(result);
      setPageStates(result.pageResults.map((page) => page.status === 'error' ? 'error' : 'complete'));
      if (result.pageResults.some((page) => page.status === 'error')) setError(result.pageResults.filter((page) => page.status === 'error').map((page) => `Page ${page.page}: ${page.error || 'could not be read.'}`).join('\n'));
      else onComplete(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Retry failed.');
    } finally {
      setRetrying(false);
    }
  };

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void run();
  }, []);

  const complete = pageStates.filter((state) => state === 'complete').length;
  const progress = pageCount ? (complete / pageCount) * 100 : 0;
  const elapsedLabel = `${Math.floor(elapsed / 60).toString().padStart(2, '0')}:${(elapsed % 60).toString().padStart(2, '0')}`;
  const labels = ['Uploading', 'Reading', 'Structuring'];

  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader onBack={onBack} subtitle="STEP 1 OF 3 · PROCESSING" title="Processing paper" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <View style={styles.headerRow}><View style={styles.headerCopy}><Text style={commonStyles.eyebrow}>{error ? 'Needs attention' : 'One page at a time'}</Text><Text accessibilityRole="header" style={styles.title}>{error ? 'A page needs another look' : 'Building your test'}</Text></View><View style={styles.elapsed}><Text style={styles.elapsedLabel}>ELAPSED</Text><Text style={styles.elapsedValue}>{elapsedLabel}</Text></View></View>
          <Text style={styles.subtitle}>{error ? 'Other pages are kept while the failed page can be retried on its own.' : source === 'scan' ? 'Your captured pages are being read and structured into editable questions.' : 'Your selected files are being read and structured into editable questions.'}</Text>
          <View style={styles.progressHeader}><Text style={styles.progressText}>{complete}/{pageCount} pages ready</Text><Text style={styles.progressPercent}>{Math.round(progress)}%</Text></View>
          <ProgressBar progress={progress} />
          <View style={styles.pipeline}>{labels.map((label, index) => <View key={label} style={styles.pipelineStep}><View style={[styles.pipelineIcon, !error && index === 0 && styles.activePipelineIcon]}><Icon icon={index === 0 ? FileText : index === 1 ? LoaderCircle : Check} color={index === 2 && complete === pageCount && !error ? colors.green : index === 0 && !error ? colors.primaryText : colors.subtle} size={16} /></View><Text style={[styles.pipelineLabel, !error && index === 0 && styles.activePipelineLabel]}>{label}</Text>{index < labels.length - 1 ? <View style={styles.pipelineLine} /> : null}</View>)}</View>
          <View style={styles.pageList}>{Array.from({ length: pageCount }, (_, index) => { const page = pages[index]; const state = pageStates[index]; return <View key={`${page?.uri || 'page'}-${index}`} style={styles.pageRow}><View style={[styles.pageNumber, state === 'complete' && styles.completeNumber, state === 'error' && styles.errorNumber]}><Text style={styles.pageNumberText}>{index + 1}</Text></View><View style={styles.pageCopy}><Text style={styles.pageName} numberOfLines={1}>{page?.name || `PDF page ${index + 1}`}</Text><Text style={styles.pageMeta}>{pageMessages[index] || (state === 'processing' ? 'Reading layout and question boundaries' : state === 'retrying' ? `Retrying page ${index + 1}` : state === 'complete' ? 'Questions and source regions found' : state === 'error' ? 'Could not read this page' : 'Waiting to upload')}</Text></View>{state === 'processing' || state === 'retrying' ? <Icon icon={LoaderCircle} color={state === 'retrying' ? colors.amber : colors.primaryText} size={17} /> : state === 'complete' ? <Icon icon={Check} color={colors.green} size={17} /> : state === 'error' ? <Icon icon={AlertCircle} color={colors.redText} size={17} /> : <View style={styles.skeletonDot} />}</View>; })}</View>
          {readyQuestions.length ? <View style={styles.readyCard}><Text style={styles.readyTitle}>{readyQuestions.length} questions ready</Text>{readyQuestions.slice(-4).map((question) => <View key={`${question.subject}-${question.number}-${question.text}`} style={styles.readyRow}><Text style={styles.readyNumber}>Q{question.number}</Text><Text numberOfLines={1} style={styles.readyText}>{question.text}</Text><Text style={styles.readyConfidence}>{Math.round(question.confidence <= 1 ? question.confidence * 100 : question.confidence)}%</Text></View>)}</View> : null}
          {!error && !pageCount ? <View style={styles.skeletonCard}><View style={styles.skeletonLineLarge} /><View style={styles.skeletonLine} /><View style={styles.skeletonLineShort} /></View> : null}
          {error ? <View accessibilityRole="alert" style={styles.errorBox}><View style={styles.errorHeader}><Icon icon={AlertCircle} color={colors.redText} size={18} /><Text style={styles.errorTitle}>Processing needs attention</Text></View><Text style={styles.errorMessage}>{error}</Text><Text style={styles.errorHint}>Retry failed pages. Only questions actually read from the upload can be continued.</Text><View style={styles.errorActions}><PrimaryButton icon={RefreshCw} label="Retry failed" onPress={() => void (jobId ? retryFailed() : run())} loading={retrying} style={styles.errorButton} />{latestResult?.questions.length ? <PrimaryButton label="Use ready questions" onPress={() => onComplete(latestResult)} variant="secondary" style={styles.errorButton} /> : null}</View><PrimaryButton label="Retake all pages" onPress={onRetake} variant="ghost" style={styles.retakeButton} /></View> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { padding: 20, paddingBottom: 32 },
  container: { alignSelf: 'center', maxWidth: 840, width: '100%' },
  headerRow: { alignItems: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  headerCopy: { flex: 1, minWidth: 200 },
  title: { color: colors.ink, fontFamily: tokens.font.display, fontSize: 26, letterSpacing: -0.6, marginTop: 10 },
  subtitle: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 14, lineHeight: 22, marginTop: 12, maxWidth: 420 },
  elapsed: { alignItems: 'flex-end' },
  elapsedLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 2 },
  elapsedValue: { color: colors.ink, fontFamily: tokens.font.monoBold, fontSize: 16, fontVariant: ['tabular-nums'], marginTop: 5 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 9, marginTop: 30 },
  progressText: { color: colors.ink, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  progressPercent: { color: colors.primaryText, fontFamily: tokens.font.monoMedium, fontSize: 12, fontVariant: ['tabular-nums'] },
  pipeline: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 24 },
  pipelineStep: { alignItems: 'center', flex: 1, flexDirection: 'row', minWidth: 96 },
  pipelineIcon: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.pill, borderWidth: 1, height: 32, justifyContent: 'center', width: 32 },
  activePipelineIcon: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  pipelineLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1, marginLeft: 7, textTransform: 'uppercase' },
  activePipelineLabel: { color: colors.ink },
  pipelineLine: { backgroundColor: colors.border, flex: 1, height: 1, marginHorizontal: 8 },
  pageList: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, paddingHorizontal: 14 },
  pageRow: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', minHeight: 72 },
  pageNumber: { alignItems: 'center', backgroundColor: colors.elevated, borderRadius: tokens.radius.pill, height: 30, justifyContent: 'center', width: 30 },
  completeNumber: { backgroundColor: colors.greenSoft },
  errorNumber: { backgroundColor: colors.redSoft },
  pageNumberText: { color: colors.ink, fontFamily: tokens.font.monoMedium, fontSize: 12, fontVariant: ['tabular-nums'] },
  pageCopy: { flex: 1, marginHorizontal: 11 },
  pageName: { color: colors.ink, fontFamily: tokens.font.bodyMedium, fontSize: 13 },
  pageMeta: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 4 },
  skeletonDot: { backgroundColor: colors.borderStrong, borderRadius: tokens.radius.pill, height: 10, width: 10 },
  readyCard: { backgroundColor: colors.greenSoft, borderColor: 'rgba(46,184,117,0.28)', borderRadius: tokens.radius.lg, borderWidth: 1, marginTop: 12, padding: 14 },
  readyTitle: { color: colors.green, fontFamily: tokens.font.mono, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  readyRow: { alignItems: 'center', borderTopColor: 'rgba(46,184,117,0.2)', borderTopWidth: 1, flexDirection: 'row', marginTop: 9, paddingTop: 9 },
  readyNumber: { color: colors.green, fontFamily: tokens.font.monoMedium, fontSize: 11, width: 30 },
  readyText: { color: colors.ink, flex: 1, fontFamily: tokens.font.body, fontSize: 12 },
  readyConfidence: { color: colors.green, fontFamily: tokens.font.monoMedium, fontSize: 11, fontVariant: ['tabular-nums'], marginLeft: 8 },
  skeletonCard: { borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, marginTop: 12, padding: 16 },
  skeletonLineLarge: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 5, height: 14, width: '70%' },
  skeletonLine: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 5, height: 10, marginTop: 13, width: '92%' },
  skeletonLineShort: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 5, height: 10, marginTop: 8, width: '45%' },
  errorBox: { backgroundColor: colors.redSoft, borderColor: 'rgba(224,72,72,0.4)', borderRadius: tokens.radius.lg, borderWidth: 1, marginTop: 16, padding: 16 },
  errorHeader: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  errorTitle: { color: colors.redText, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  errorMessage: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 13, lineHeight: 19, marginTop: 10 },
  errorHint: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginTop: 7 },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  errorButton: { flex: 1, minWidth: 150 },
  retakeButton: { marginTop: 4 },
});

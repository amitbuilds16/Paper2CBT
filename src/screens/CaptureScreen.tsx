import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Check, FileUp, Images, RotateCw } from 'lucide-react-native';
import { Icon } from '../components/Icon';
import { AppHeader } from '../components/AppHeader';
import { PrimaryButton } from '../components/PrimaryButton';
import { MockDataBadge } from '../components/MockDataBadge';
import { LocalAsset, ProcessingSource } from '../models';
import { prepareImage } from '../services/image';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';
import { clearParserCache, getBackendUrl, getProviderStatus, type ProviderStatus } from '../services/api';

type Props = {
  source: ProcessingSource;
  onBack: () => void;
  onDemo?: () => void;
  onSubmit: (pages: LocalAsset[], answerKey?: LocalAsset, answerKeyText?: string, pdf?: LocalAsset, testName?: string) => void;
};

const mimeByExtension: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

const inferMimeType = (name: string, mimeType?: string | null): string => {
  if (mimeType && mimeType !== 'application/octet-stream') return mimeType;
  return mimeByExtension[name.slice(name.lastIndexOf('.')).toLowerCase()] || mimeType || 'application/octet-stream';
};

const toAsset = (uri: string, name?: string, mimeType?: string, width?: number, height?: number): LocalAsset => ({
  uri,
  name: name || `page-${Date.now()}.jpg`,
  mimeType: inferMimeType(name || `page-${Date.now()}.jpg`, mimeType),
  width,
  height,
});

export const CaptureScreen = ({ source, onBack, onDemo, onSubmit }: Props) => {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const hasBackend = Boolean(getBackendUrl());
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [pages, setPages] = useState<LocalAsset[]>([]);
  const [pdf, setPdf] = useState<LocalAsset>();
  const [answerKey, setAnswerKey] = useState<LocalAsset>();
  const [answerKeyText, setAnswerKeyText] = useState('');
  const [testName, setTestName] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState<string>();
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number>();
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string>();

  useEffect(() => { void getProviderStatus().then(setProviderStatus); }, []);

  const clearCache = async () => {
    setClearingCache(true);
    setCacheMessage(undefined);
    try {
      await clearParserCache();
      setCacheMessage('Parser cache cleared. Saved tests are unchanged.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not clear the parser cache.');
    } finally {
      setClearingCache(false);
    }
  };

  const estimatePdfPages = async (uri: string) => {
    try {
      const bytes = await (await fetch(uri)).arrayBuffer();
      const text = new TextDecoder('latin1').decode(bytes);
      const count = (text.match(/\/Type\s*\/Page\b/g) || []).length;
      if (count > 0) setPdfPageCount(count);
    } catch {
      setPdfPageCount(undefined);
    }
  };

  const addImages = async (assets: LocalAsset[]) => {
    setBusy(true);
    try {
      const prepared = await Promise.all(assets.map((asset) => prepareImage(asset)));
      setPages((current) => [...current, ...prepared]);
      setError(undefined);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not prepare that image.');
    } finally {
      setBusy(false);
    }
  };

  const capturePage = async () => {
    if (!cameraRef.current || busy || !cameraReady) return;
    setBusy(true);
    try {
      const result = await cameraRef.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
      if (!result?.uri) {
        setError('Camera did not return an image. Please hold steady and try again.');
        return;
      }
      const raw = toAsset(result.uri, `scan-${pages.length + 1}.jpg`, 'image/jpeg', result.width, result.height);
      const prepared = await prepareImage(raw);
      setPages((current) => [...current, prepared]);
      setError(undefined);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Camera capture failed.');
    } finally {
      setBusy(false);
    }
  };

  const chooseGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: true,
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (!result.canceled) await addImages(result.assets.map((asset) => toAsset(asset.uri, asset.fileName || undefined, asset.mimeType || undefined, asset.width, asset.height)));
  };

  const chooseFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const files = result.assets;
      const isPdf = (file: DocumentPicker.DocumentPickerAsset) => inferMimeType(file.name, file.mimeType) === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const pdfFile = files.find(isPdf);
       if (pdfFile) {
         setPdf(toAsset(pdfFile.uri, pdfFile.name, 'application/pdf'));
         void estimatePdfPages(pdfFile.uri);
       }
      const imageFiles = files.filter((file) => !isPdf(file));
      if (imageFiles.length) await addImages(imageFiles.map((file) => toAsset(file.uri, file.name, file.mimeType)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not select that PDF or page image.');
    }
  };

  const chooseAnswerKey = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    if (result.canceled) return;
    const file = result.assets[0];
      if (inferMimeType(file.name, file.mimeType) === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
       setAnswerKey(toAsset(file.uri, file.name, 'application/pdf'));
       return;
     }
    setAnswerKey(toAsset(file.uri, file.name, file.mimeType));
  };

  const rotatePage = async (index: number) => {
    setBusy(true);
    try {
      const rotated = await prepareImage(pages[index], 90, false);
      setPages((current) => current.map((page, pageIndex) => pageIndex === index ? rotated : page));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not rotate that page.');
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!pages.length && !pdf) {
       Alert.alert('Add at least one page', 'Capture a page, choose images, or select a PDF before processing.');
      return;
    }
    onSubmit(pages, answerKey, answerKeyText, pdf, testName.trim() || undefined);
  };

  return (
    <SafeAreaView style={commonStyles.screen}>
      <AppHeader onBack={onBack} subtitle="CAPTURE EVERY PAGE, THEN PROCESS" title={source === 'scan' ? 'Scan paper' : 'Import paper'} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <MockDataBadge visible={providerStatus?.mockParser === true} />
          {!hasBackend ? (
            <View accessibilityRole="alert" style={styles.demoModeNotice}>
              <Text style={styles.demoModeTitle}>Live demo mode (no backend connected)</Text>
              <Text style={styles.demoModeText}>
                Paper scanning & PDF OCR run on the self-hosted backend. Try any of our 3 pre-loaded demo exams right now, or run the backend locally with your own API key.
              </Text>
              {onDemo ? (
                <PrimaryButton label="Browse 3 demo exams" onPress={onDemo} variant="secondary" style={styles.demoModeButton} />
              ) : null}
            </View>
          ) : null}
          {source === 'scan' && permission?.granted ? (
            <View style={styles.cameraWrap}>
              <CameraView ref={cameraRef} facing="back" onCameraReady={() => setCameraReady(true)} style={styles.camera} />
              <View style={styles.cameraOverlay}>
                <Text style={styles.cameraHint}>{cameraReady ? (busy ? 'Capturing page...' : 'Fit the full page inside the frame') : 'Initializing camera...'}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Capture page"
                  accessibilityState={{ disabled: busy || !cameraReady, busy }}
                  disabled={busy || !cameraReady}
                  onPress={capturePage}
                  style={[styles.shutter, (!cameraReady || busy) && styles.shutterDisabled]}
                >
                  <View style={styles.shutterInner} />
                </Pressable>
              </View>
            </View>
          ) : source === 'scan' && permission?.canAskAgain ? (
            <View style={styles.permissionCard}><Text style={styles.permissionTitle}>Camera access is needed to scan</Text><Text style={styles.permissionText}>Allow camera access, or import page images instead.</Text><PrimaryButton label="Allow camera" onPress={requestPermission} /></View>
          ) : null}
          {source === 'scan' && permission && !permission.granted && !permission.canAskAgain ? <View style={styles.permissionCard}><Text style={styles.permissionTitle}>Camera permission is off</Text><Text style={styles.permissionText}>Use page images below, or enable camera access in system settings.</Text></View> : null}
          <View style={styles.actionRow}>
            <PrimaryButton label="Choose gallery images" icon={Images} onPress={chooseGallery} variant="secondary" style={styles.action} />
            <PrimaryButton label="Choose files" icon={FileUp} onPress={chooseFiles} variant="secondary" style={styles.action} />
          </View>
          {providerStatus?.openrouter?.configured && providerStatus.openrouter.freeRequestsRemaining !== null && providerStatus.openrouter.freeRequestsRemaining !== undefined ? <View accessibilityRole="alert" style={[styles.quotaNotice, providerStatus.openrouter.freeRequestsRemaining === 0 && styles.quotaWarning]}><Text style={styles.quotaText}>{providerStatus.openrouter.freeRequestsRemaining} OpenRouter free requests left today.</Text>{pdfPageCount && pdfPageCount > providerStatus.openrouter.freeRequestsRemaining ? <Text style={styles.quotaWarningText}>This PDF has {pdfPageCount} pages, more than the remaining free requests. Gemini fallback may be used.</Text> : null}</View> : null}
          <View style={styles.testNameBox}><Text style={styles.answerKeyTextLabel}>Test name (optional)</Text><TextInput accessibilityLabel="Test name" onChangeText={setTestName} placeholder="For example: JEE Main Chemistry Practice" placeholderTextColor={colors.subtle} style={styles.testNameInput} value={testName} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Upload answer key photo or PDF" onPress={chooseAnswerKey} style={styles.answerKey}><View style={styles.answerKeyIcon}><Icon icon={answerKey ? Check : FileUp} color={answerKey ? colors.green : colors.primaryText} size={18} /></View><View style={styles.answerKeyCopy}><Text style={styles.answerKeyTitle}>{answerKey ? 'Answer key attached' : 'Upload answer key (photo/PDF)'}</Text><Text style={styles.answerKeyText}>{answerKey ? answerKey.name : 'Choose a JPG, PNG, or PDF, or paste answers below.'}</Text></View></Pressable>
          <View style={styles.answerKeyTextBox}>
            <Text style={styles.answerKeyTextLabel}>Or paste an answer key</Text>
            <TextInput
              accessibilityLabel="Paste answer key"
              multiline
              onChangeText={setAnswerKeyText}
              placeholder="1: B\n2: A,C"
              placeholderTextColor={colors.subtle}
              style={styles.answerKeyInput}
              value={answerKeyText}
            />
          </View>
          {error ? <View accessibilityRole="alert" style={styles.error}><Text style={styles.errorTitle}>Import note</Text><Text style={styles.errorText}>{error}</Text></View> : null}
          <Text accessibilityRole="header" style={styles.sectionTitle}>Pages · {pdf ? 'PDF selected' : pages.length}</Text>
          {pdf ? <View style={styles.pdfCard}><Text style={styles.pdfIcon}>PDF</Text><View style={styles.pageCopy}><Text style={styles.pageName} numberOfLines={1}>{pdf.name}</Text><Text style={styles.pageMeta}>Pages will be rasterized by the backend before OCR.</Text></View></View> : null}
          {pages.length ? <View style={styles.pages}>{pages.map((page, index) => <View key={`${page.uri}-${index}`} style={styles.pageCard}><Image accessibilityLabel={`Captured page ${index + 1}: ${page.name}`} source={{ uri: page.uri }} style={styles.thumbnail} /><View style={styles.pageCopy}><Text style={styles.pageName} numberOfLines={1}>Page {index + 1}</Text><Text style={styles.pageMeta} numberOfLines={1}>{page.name}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Rotate page ${index + 1} 90 degrees`} onPress={() => rotatePage(index)} style={styles.rotateButton}><RotateCw color={colors.primaryText} size={14} /><Text style={styles.rotate}>Rotate 90°</Text></Pressable></View></View>)}</View> : <Text style={styles.empty}>Captured or imported pages will appear here.</Text>}
          <PrimaryButton label="Process pages" onPress={submit} loading={busy} style={styles.submit} />
          <PrimaryButton label="Clear cache" onPress={() => void clearCache()} loading={clearingCache} variant="ghost" />
          {cacheMessage ? <Text accessibilityLiveRegion="polite" style={styles.empty}>{cacheMessage}</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { padding: 20, paddingBottom: 35 },
  container: { alignSelf: 'center', maxWidth: 840, width: '100%' },
  cameraWrap: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, height: 320, overflow: 'hidden', position: 'relative' },
  camera: { flex: 1 },
  cameraOverlay: { alignItems: 'center', bottom: 0, justifyContent: 'space-between', left: 0, padding: 14, position: 'absolute', right: 0, top: 0 },
  cameraHint: { backgroundColor: 'rgba(26,9,13,0.85)', borderColor: colors.border, borderRadius: tokens.radius.pill, borderWidth: 1, color: colors.ink, fontFamily: tokens.font.body, fontSize: 12, paddingHorizontal: 12, paddingVertical: 7 },
  shutter: { alignItems: 'center', backgroundColor: colors.ink, borderColor: 'rgba(26,9,13,0.35)', borderRadius: tokens.radius.pill, borderWidth: 4, bottom: 12, height: 68, justifyContent: 'center', position: 'absolute', width: 68 },
  shutterDisabled: { opacity: 0.5 },
  shutterInner: { backgroundColor: colors.accentViolet, borderRadius: tokens.radius.pill, height: 50, width: 50 },
  permissionCard: { backgroundColor: colors.primarySoft, borderColor: colors.borderStrong, borderRadius: tokens.radius.lg, borderWidth: 1, padding: 16 },
  permissionTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 15 },
  permissionText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 19, marginBottom: 13, marginTop: 6 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 14 },
  action: { flex: 1, minHeight: 48, minWidth: 160, paddingHorizontal: 10 },
  quotaNotice: { backgroundColor: colors.primarySoft, borderColor: colors.borderStrong, borderRadius: tokens.radius.md, borderWidth: 1, marginTop: 10, padding: 10 },
  quotaWarning: { backgroundColor: colors.amberSoft, borderColor: 'rgba(220,160,56,0.35)' },
  quotaText: { color: colors.primaryText, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  quotaWarningText: { color: colors.amber, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 17, marginTop: 4 },
  answerKey: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.md, borderWidth: 1, flexDirection: 'row', marginTop: 12, minHeight: 58, padding: 13 },
  answerKeyIcon: { alignItems: 'center', backgroundColor: colors.greenSoft, borderRadius: tokens.radius.sm, height: 38, justifyContent: 'center', width: 38 },
  answerKeyCopy: { flex: 1, marginLeft: 11 },
  answerKeyTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 13 },
  answerKeyText: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginTop: 3 },
  error: { backgroundColor: colors.amberSoft, borderColor: 'rgba(220,160,56,0.35)', borderRadius: tokens.radius.md, borderWidth: 1, marginTop: 12, padding: 12 },
  errorTitle: { color: colors.amber, fontFamily: tokens.font.bodyBold, fontSize: 12 },
  errorText: { color: colors.amber, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 17, marginTop: 4 },
  sectionTitle: { color: colors.ink, fontFamily: tokens.font.bodySemiBold, fontSize: 16, marginTop: 24 },
  pages: { gap: 10, marginTop: 11 },
  pageCard: { alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.md, borderWidth: 1, flexDirection: 'row', padding: 9 },
  thumbnail: { backgroundColor: colors.elevated, borderRadius: 8, height: 72, width: 58 },
  pageCopy: { flex: 1, marginLeft: 11 },
  pageName: { color: colors.ink, fontFamily: tokens.font.bodyMedium, fontSize: 13 },
  pageMeta: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 4 },
  rotateButton: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 6, marginTop: 4, minHeight: 44, paddingRight: 8 },
  rotate: { color: colors.primaryText, fontFamily: tokens.font.bodyMedium, fontSize: 12 },
  empty: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 12, marginTop: 10 },
  submit: { marginTop: 22 },
  answerKeyTextBox: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.md, borderWidth: 1, marginTop: 12, padding: 13 },
  answerKeyTextLabel: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.4, marginBottom: 7, textTransform: 'uppercase' },
  answerKeyInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: 9, borderWidth: 1, color: colors.ink, fontFamily: tokens.font.mono, fontSize: 13, minHeight: 64, padding: 10, textAlignVertical: 'top' },
  testNameBox: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.md, borderWidth: 1, marginTop: 12, padding: 13 },
  testNameInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: 9, borderWidth: 1, color: colors.ink, fontFamily: tokens.font.body, padding: 10 },
  pdfCard: { alignItems: 'center', backgroundColor: colors.blueSoft, borderColor: colors.borderStrong, borderRadius: tokens.radius.md, borderWidth: 1, flexDirection: 'row', marginTop: 11, padding: 12 },
  pdfIcon: { backgroundColor: colors.primarySoft, borderRadius: 8, color: colors.primaryText, fontFamily: tokens.font.monoBold, fontSize: 10, paddingHorizontal: 8, paddingVertical: 7 },
  demoModeNotice: { backgroundColor: colors.beigeSoft, borderColor: colors.borderStrong, borderRadius: tokens.radius.lg, borderWidth: 1, marginBottom: 16, padding: 16 },
  demoModeTitle: { color: colors.beige, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  demoModeText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 13, lineHeight: 20, marginTop: 6 },
  demoModeButton: { marginTop: 12 },
});

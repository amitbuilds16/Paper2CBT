import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import EventSource, { type EventSourceEvent } from 'react-native-sse';
import { AnswerKeyData, LocalAsset, Question, QuestionImage, QuestionType } from '../models';
import { hasMockQuestions } from './mockData';

type ParseResponse = {
  mockParser?: boolean;
  sections?: Array<{ name?: string; questions?: Array<Record<string, unknown>> }>;
  pages?: Array<{ page?: number; status?: string; error?: string | null }>;
  pageErrors?: Array<{ page?: number; message?: string }>;
  hasAnswerKey?: boolean;
  title?: string;
  answerKey?: AnswerKeyData;
};

type RawQuestion = Record<string, unknown>;
export type ParseProgressEvent = {
  type: 'job' | 'progress' | 'complete';
  status?: string;
  page?: number;
  message?: string;
  retry?: number;
  elapsedMs?: number;
  imageBytes?: number;
  imageWidth?: number;
  imageHeight?: number;
  questions?: Array<{ number: number; text: string; subject: string; confidence: number }>;
  provider?: string;
  model?: string;
  httpStatus?: number | string;
  result?: ParseResponse;
};

export type ParseProgressCallback = (event: ParseProgressEvent) => void;
export type ParseJobResult = { questions: Question[]; title: string; hasAnswerKey: boolean; answerKey?: AnswerKeyData; pageResults: Array<{ page: number; status: 'complete' | 'error'; error: string | null }>; jobId: string };

const resolveBackendUrl = (): string => {
  let url = (process.env.EXPO_PUBLIC_BACKEND_URL || '').replace(/\/$/, '');
  if (!url) return '';
  // When running on a physical device, replace localhost with the Metro dev server host IP
  if (Platform.OS !== 'web' && (url.includes('localhost') || url.includes('127.0.0.1'))) {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      (Constants as any).manifest2?.extra?.expoClient?.hostUri ||
      (Constants as any).manifest?.debuggerHost ||
      (Constants as any).manifest?.hostUri;
    if (hostUri) {
      const hostIp = hostUri.split(':')[0];
      if (hostIp) {
        url = url.replace('localhost', hostIp).replace('127.0.0.1', hostIp);
      }
    }
  }
  return url;
};

const backendUrl = resolveBackendUrl();
export const getBackendUrl = () => backendUrl;

export type ProviderStatus = { mockParser?: boolean; openrouter?: { configured: boolean; freeRequestsRemaining: number | null; freeRequestsLimit?: number | null; resetAt?: string; error?: string } };

export async function clearParserCache(): Promise<void> {
  if (!backendUrl) throw new Error('Set EXPO_PUBLIC_BACKEND_URL to clear the parser cache.');
  const response = await fetch(`${backendUrl}/api/cache/clear`, { method: 'POST' });
  if (!response.ok) return responseError(response);
}

export async function getProviderStatus(): Promise<ProviderStatus | null> {
  if (!backendUrl) return null;
  try {
    const response = await fetch(`${backendUrl}/api/provider-status`);
    return response.ok ? await response.json() as ProviderStatus : null;
  } catch {
    return null;
  }
}

const mimeByExtension: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf' };
const inferMimeType = (name: string, mimeType?: string | null): string => {
  if (mimeType && mimeType !== 'application/octet-stream') return mimeType;
  return mimeByExtension[name.slice(name.lastIndexOf('.')).toLowerCase()] || (mimeType || 'application/octet-stream');
};

const normalizedAsset = (asset: LocalAsset): Required<Pick<LocalAsset, 'uri' | 'name' | 'mimeType'>> => {
  const uri = typeof asset.uri === 'string' ? asset.uri.trim() : '';
  const name = typeof asset.name === 'string' ? asset.name.trim() : '';
  const mimeType = inferMimeType(name || uri, asset.mimeType);
  if (!uri) throw new Error('Upload could not start: the selected file has no URI. Please select or capture it again.');
  if (!name) throw new Error('Upload could not start: the selected file has no file name. Please select it again.');
  if (!mimeType || mimeType === 'application/octet-stream') throw new Error(`Upload could not start: could not determine the MIME type for ${name}.`);
  return { uri, name, mimeType };
};

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const enc1 = B64_CHARS.indexOf(clean.charAt(i));
    const enc2 = B64_CHARS.indexOf(clean.charAt(i + 1));
    const enc3 = B64_CHARS.indexOf(clean.charAt(i + 2));
    const enc4 = B64_CHARS.indexOf(clean.charAt(i + 3));
    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;
    bytes.push(chr1);
    if (enc3 !== 64 && enc3 !== -1) bytes.push(chr2);
    if (enc4 !== 64 && enc4 !== -1) bytes.push(chr3);
  }
  return new Uint8Array(bytes);
}

export function createMultipartFormData(): FormData {
  const form = new FormData();
  const entriesList: Array<[string, any]> = [];
  const originalAppend = form.append.bind(form);

  form.append = (name: string, value: any, ...args: any[]) => {
    entriesList.push([name, value]);
    try {
      originalAppend(name, value, ...args);
    } catch {}
  };

  // Provide a standards-compliant entries iterator so Expo's WinterCG convertFormData
  // never installs its broken RN getParts() shim that causes "Unsupported FormDataPart implementation"
  (form as any).entries = function* () {
    for (const entry of entriesList) {
      yield entry;
    }
  };

  return form;
}

const appendAsset = async (formData: FormData, fieldName: string, asset: LocalAsset): Promise<void> => {
  const normalized = normalizedAsset(asset);
  if (Platform.OS === 'web') {
    const blob = await (await fetch(normalized.uri)).blob();
    formData.append(fieldName, new File([blob], normalized.name, { type: blob.type || normalized.mimeType }));
    return;
  }

  if (!normalized.uri.startsWith('file://') && !normalized.uri.startsWith('content://')) {
    throw new Error(`Upload could not start: ${normalized.name} has an invalid native URI.`);
  }

  // Build binary bytes provider
  let getBytes: (() => Promise<Uint8Array>) | null = null;
  let byteSize = 0;

  try {
    const { File: ExpoFile } = require('expo-file-system');
    if (ExpoFile) {
      const expoFile = new ExpoFile(normalized.uri);
      if (typeof expoFile.bytes === 'function') {
        getBytes = () => expoFile.bytes();
      }
    }
  } catch {}

  if (!getBytes) {
    try {
      const base64 = await FileSystem.readAsStringAsync(normalized.uri, {
        encoding: FileSystem.EncodingType?.Base64 ?? ('base64' as any),
      });
      const rawBytes = base64ToUint8Array(base64);
      byteSize = rawBytes.byteLength;
      getBytes = async () => rawBytes;
    } catch (err) {
      console.warn('[appendAsset] FileSystem base64 read failed, trying fetch fallback:', err);
    }
  }

  if (!getBytes) {
    try {
      const res = await fetch(normalized.uri);
      const buffer = await res.arrayBuffer();
      const rawBytes = new Uint8Array(buffer);
      byteSize = rawBytes.byteLength;
      getBytes = async () => rawBytes;
    } catch (err) {
      console.warn('[appendAsset] fetch arrayBuffer fallback failed:', err);
    }
  }

  // Provide an object that satisfies:
  // 1. Expo WinterCG convertFormData (requires 'name', 'type', and 'bytes' async method)
  // 2. React Native classic FormData (requires 'uri', 'name', 'type')
  const filePart: any = {
    uri: normalized.uri,
    name: normalized.name,
    type: normalized.mimeType,
  };

  if (getBytes) {
    filePart.bytes = getBytes;
    filePart.arrayBuffer = async () => (await getBytes!()).buffer;
    filePart.size = byteSize;
  }

  formData.append(fieldName, filePart);
};

const answerToIndex = (answer: unknown, options: string[]): number | null => {
  if (typeof answer === 'number') return Number.isInteger(answer) ? answer : null;
  if (Array.isArray(answer)) return answer.length ? answerToIndex(answer[0], options) : null;
  if (typeof answer !== 'string') return null;
  const normalized = answer.trim().toUpperCase();
  if (/^[A-Z]$/.test(normalized)) return normalized.charCodeAt(0) - 65;
  const optionIndex = options.findIndex((option) => option.trim().toUpperCase() === normalized);
  return optionIndex >= 0 ? optionIndex : null;
};

const normalizeImages = (value: unknown): QuestionImage[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const image = item as Record<string, unknown>;
    const kind = String(image.kind || 'unknown');
    return [{ kind: ['crop', 'diagram', 'page', 'table', 'unknown'].includes(kind) ? kind as QuestionImage['kind'] : 'unknown', label: String(image.label || 'Source image'), uri: typeof image.uri === 'string' ? image.uri : typeof image.dataUrl === 'string' ? image.dataUrl : null, page: typeof image.page === 'number' ? image.page : null }];
  });
};

const normalizeQuestion = (question: RawQuestion, index: number, hasAnswerKey: boolean, subject?: string): Question => {
  const options = Array.isArray(question.options) ? question.options.map(String) : [];
  const confidence = typeof question.confidence === 'number' ? question.confidence : 0;
  const rawType = String(question.type || 'unknown');
  const correctOption = question.correctOption !== undefined ? question.correctOption : question.answer;
  return {
    id: Number(question.id) || index + 1,
    number: Number(question.number) || index + 1,
    subject: String(question.subject || subject || 'General'),
    prompt: String(question.prompt || question.text || ''),
    options,
    type: ['single', 'multiple', 'integer', 'single_choice', 'multiple_choice', 'true_false', 'short_answer', 'unknown'].includes(rawType) ? rawType as QuestionType : 'unknown',
    correctOption: hasAnswerKey && rawType !== 'integer' ? answerToIndex(correctOption, options) : null,
    selectedOption: null,
    correctAnswer: hasAnswerKey && rawType === 'integer' && correctOption !== null && correctOption !== undefined ? String(correctOption) : null,
    selectedAnswer: null,
    confidence: confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence),
    status: 'unanswered',
    explanation:
      typeof question.explanation === 'string' && question.explanation.trim() && !question.explanation.includes('Review this question after')
        ? question.explanation.trim()
        : '',
    marks: typeof question.marks === 'number' ? question.marks : 4,
    negative: typeof question.negative === 'number' ? question.negative : rawType === 'integer' ? 0 : 1,
    images: normalizeImages(question.images),
  };
};

function normalizeResult(data: ParseResponse, hasAnswerKey: boolean, jobId: string): ParseJobResult {
  const effectiveHasAnswerKey = hasAnswerKey || Boolean(data.hasAnswerKey || data.answerKey);
  const rawQuestions: RawQuestion[] = data.sections?.flatMap((section) => (section.questions || []).map((question) => ({ ...question, subject: section.name }))) || [];
  const questions = rawQuestions.map((question, index) => normalizeQuestion(question, index, effectiveHasAnswerKey, typeof question.subject === 'string' ? question.subject : undefined));
  if (data.mockParser || hasMockQuestions(questions)) questions.forEach((question) => { question.mockData = true; });
  const pageErrors = (data.pageErrors || []).map((error) => ({ page: Number(error.page) || 0, message: error.message || 'This page could not be read.' }));
  const pageResults = (data.pages || []).map((backendPage, index) => {
    const page = Number(backendPage.page) || index + 1;
    const pageError = pageErrors.find((item) => item.page === page);
    const pageRecord = data.pages?.find((item) => item.page === page);
    const error = pageError?.message || pageRecord?.error || null;
    return { page, status: error ? 'error' as const : 'complete' as const, error };
  });
  return { questions, title: data.title || 'Imported paper', hasAnswerKey: effectiveHasAnswerKey, answerKey: data.answerKey, pageResults, jobId };
}

async function responseError(response: Response): Promise<never> {
  const message = await response.text().catch(() => 'The parser returned an error.');
  try {
    const parsed = JSON.parse(message) as { message?: string };
    throw new Error(parsed.message || message || `Parser request failed (${response.status}).`);
  } catch (error) {
    if (error instanceof Error && error.message !== message) throw error;
    throw new Error(message || `Parser request failed (${response.status}).`);
  }
}

async function waitForJob(jobId: string, hasAnswerKey: boolean, onProgress?: ParseProgressCallback, pollOnly = false): Promise<ParseJobResult> {
  const seenEvents = new Set<string>();
  let source: EventSource | undefined;
  let settled = false;
  const consume = (event: ParseProgressEvent) => {
    const key = JSON.stringify(event);
    if (seenEvents.has(key)) return;
    seenEvents.add(key);
    onProgress?.(event);
    return event;
  };

  const poll = async (): Promise<ParseJobResult> => {
    while (!settled) {
      const response = await fetch(`${backendUrl}/api/parse/${jobId}`);
      if (!response.ok) return responseError(response);
      const snapshot = await response.json() as { status: string; events?: ParseProgressEvent[]; result?: ParseResponse; error?: string };
      snapshot.events?.forEach((event) => consume(event));
        if (snapshot.status === 'failed') {
          settled = true;
          source?.close();
          throw new Error(snapshot.error || snapshot.result?.pageErrors?.map((error) => error.message).join('\n') || 'Parser job failed.');
        }
        if (snapshot.result && ['complete', 'partial'].includes(snapshot.status)) {
         settled = true;
         source?.close();
         return normalizeResult(snapshot.result, hasAnswerKey, jobId);
       }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw new Error('Parser job was cancelled.');
  };

  if (pollOnly) return poll();

  return new Promise<ParseJobResult>((resolve, reject) => {
    let pollStarted = false;
    const fallback = () => {
      if (settled || pollStarted) return;
      pollStarted = true;
      source?.close();
      void poll().then(resolve, reject);
    };
    source = new EventSource(`${backendUrl}/api/parse/${jobId}/events`, { pollingInterval: 0, timeout: 0 });
    source.addEventListener('message', (event: EventSourceEvent<'message'>) => {
      if (!event.data) return;
      try {
        const payload = consume(JSON.parse(event.data) as ParseProgressEvent);
        if (payload?.type === 'complete' && payload.status === 'failed') throw new Error(payload.message || 'Parser job failed.');
        if (payload?.type === 'complete' && payload.result) {
          settled = true;
          source?.close();
          resolve(normalizeResult(payload.result, hasAnswerKey, jobId));
        }
      } catch (error) {
        settled = true;
        source?.close();
        reject(error);
      }
    });
    source.addEventListener('error', fallback);
  });
}

async function createJob(form: FormData): Promise<{ jobId: string }> {
  const response = await fetch(`${backendUrl}/api/parse`, { method: 'POST', body: form });
  if (!response.ok) return responseError(response);
  return response.json() as Promise<{ jobId: string }>;
}

export async function parseQuestionPages(pages: LocalAsset[], answerKey?: LocalAsset, answerKeyText?: string, pdf?: LocalAsset, onProgress?: ParseProgressCallback): Promise<ParseJobResult> {
  if (!backendUrl) throw new Error('Set EXPO_PUBLIC_BACKEND_URL to parse imported pages. Try demo works offline.');
  const form = createMultipartFormData();
  if (pdf) await appendAsset(form, 'pdf', pdf);
  for (const page of pages) await appendAsset(form, 'pages', page);
  if (answerKey) await appendAsset(form, 'answer_key', answerKey);
  if (answerKeyText?.trim()) form.append('answerKeyText', answerKeyText.trim());
  form.append('answer_key_present', answerKey || answerKeyText?.trim() ? 'true' : 'false');
  const job = await createJob(form);
  return waitForJob(job.jobId, Boolean(answerKey || answerKeyText?.trim()), onProgress);
}

export async function retryFailedPages(jobId: string, pages: number[], hasAnswerKey: boolean, onProgress?: ParseProgressCallback): Promise<ParseJobResult> {
  const response = await fetch(`${backendUrl}/api/parse/${jobId}/retry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pages }) });
  if (!response.ok) return responseError(response);
  return waitForJob(jobId, hasAnswerKey, onProgress, true);
}

export async function fetchExplanation(
  prompt: string,
  options: string[] = [],
  answer: string | string[] | null = null,
  subject?: string
): Promise<string | null> {
  if (!backendUrl) return null;
  try {
    const response = await fetch(`${backendUrl}/api/explain`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, options, answer, subject }),
    });
    if (!response.ok) return null;
    const data = await response.json() as { explanation?: string };
    return data.explanation || null;
  } catch {
    return null;
  }
}

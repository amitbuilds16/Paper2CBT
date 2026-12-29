import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ParserResponse, UploadedPage } from "./schema.js";
import { applyAnswerKey, normalizeModelResponse, PageErrorSchema, ParserResponseSchema } from "./schema.js";

export type VisionProviderConfig = {
  name: string;
  apiKey: string;
  baseUrl: string;
  models: string[];
  disableReasoning?: boolean;
};

export type ParserConfig = {
  providers: VisionProviderConfig[];
  mock: boolean;
};

export type PageProgress = {
  page: number;
  status: "queued" | "processing" | "retrying" | "complete" | "error";
  message: string;
  elapsedMs?: number;
  imageBytes?: number;
  imageWidth?: number;
  imageHeight?: number;
  retry?: number;
  provider?: string;
  model?: string;
  httpStatus?: number | string;
  questions?: Array<{ number: number; text: string; subject: string; confidence: number }>;
};

export type ParsePagesOptions = {
  concurrency?: number;
  promptSuffix?: string;
  onProgress?: (event: PageProgress) => void | Promise<void>;
  onPageResult?: (page: UploadedPage, response: ParserResponse) => void | Promise<void>;
};

type CachedPage = { response: ParserResponse; provider: string; model: string; savedAt: string };
type CachedKeyPage = { isAnswerKeyPage: boolean; answers: RawAnswerKey[]; conflicts: Array<{ q: number; key: string; solution: string }>; provider: string; model: string; savedAt: string };
const pageCachePath = path.resolve(__dirname, "../.cache/vision-pages.json");
const answerKeyCachePath = path.resolve(__dirname, "../.cache/answer-key-pages.json");
const pageCache = new Map<string, CachedPage>();
const answerKeyCache = new Map<string, CachedKeyPage>();
let cacheLoaded: Promise<void> | undefined;
let cacheWrite = Promise.resolve();

function isMockCache(value: { provider: string; model: string; response?: ParserResponse }): boolean {
  return value.provider === "mock" || value.model === "fixture" || value.response?.mockParser === true
    || Boolean(value.response?.sections.some((section) => section.name === "Mock Mathematics"));
}

async function loadCaches(): Promise<void> {
  if (cacheLoaded) return cacheLoaded;
  cacheLoaded = Promise.all([
    readFile(pageCachePath, "utf8").then((text) => Object.entries(JSON.parse(text) as Record<string, CachedPage>).forEach(([hash, value]) => { if (!isMockCache(value)) pageCache.set(hash, value); })).catch(() => undefined),
    readFile(answerKeyCachePath, "utf8").then((text) => Object.entries(JSON.parse(text) as Record<string, CachedKeyPage>).forEach(([hash, value]) => { if (!isMockCache(value)) answerKeyCache.set(hash, value); })).catch(() => undefined),
  ]).then(() => undefined);
  return cacheLoaded;
}

export async function clearParserCache(): Promise<void> {
  await loadCaches();
  await cacheWrite;
  pageCache.clear();
  answerKeyCache.clear();
  await mkdir(path.dirname(pageCachePath), { recursive: true });
  await Promise.all([writeFile(pageCachePath, "{}", "utf8"), writeFile(answerKeyCachePath, "{}", "utf8")]);
}

function imageHash(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

function persistCache(filePath: string, values: Map<string, unknown>): void {
  cacheWrite = cacheWrite.then(async () => {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(Object.fromEntries(values)), "utf8");
  }).catch(() => undefined);
}

export const STRICT_JSON_PROMPT = `You are Paper2CBT's exam-paper vision parser. Read only the supplied page image and return ONLY valid JSON (no markdown, no prose) with this shape:
{
  "sections": [{
    "name": "string",
    "questions": [{
      "number": 1,
      "text": "string",
      "options": ["string"],
      "type": "single|multiple|integer",
      "answer": "A" | ["A", "C"] | null,
      "explanation": "string | null",
      "marks": 4,
      "negative": 1,
      "confidence": 0.0,
      "images": [{"kind":"crop|diagram|page|table|unknown","page":1,"label":"string","mimeType":"image/jpeg","x":0.0,"y":0.0,"width":1.0,"height":1.0}]
    }]
  }],
  "pageErrors": [{"page":3,"code":"blurry|unreadable|unknown","message":"Page 3 is blurry, retake?","retryable":true}]
}
Read the page in isolation, preserve question numbering, and extract every question visible on this page. This image may be a phone photograph with perspective tilt, shadows, margins, or background desk/fingers — ignore surrounding non-paper regions and read all printed or handwritten exam questions clearly. Never return page titles, exam/session headers, footers, watermarks, answer-key rows, solution explanations, instructions, copyright text, or standalone metadata as questions. Format mathematical formulas, equations, intervals, and expressions using standard LaTeX syntax enclosed in $...$ (e.g. $f(x) = \\sin^{-1}\\left(\\frac{1}{x^2-2x-2}\\right)$, $[\\alpha, \\beta]$, $\\alpha + 2\\beta$). Never use \\(...\\) or \\[...\\] delimiters — always use $...$ or $$...$$. Always use \\frac{numerator}{denominator} for fractions rather than (a)/(b). Preserve Statement I / Statement II and Assertion (A) / Reason (R) labels separated by blank lines. If a question starts on this page and continues beyond it, keep the visible text and use the same number so the server can merge it. Use "integer" when there are no options and the question asks for a numeric value. Use "multiple" when more than one option can be correct. Use "single" for 4-option single-choice questions. Use null for unknown answers and [] for absent options/images. Use a section name only for an explicit subject/section heading; otherwise use one section named "General".`;

export const ANSWER_KEY_PROMPT = `You are Paper2CBT's dedicated answer-key reader. Inspect only the supplied page image and return ONLY valid JSON in this shape:
{"isAnswerKeyPage":true,"hasQuestionContent":false,"questionCount":0,"answers":[{"q":1,"value":"1","kind":"option|integer","confidence":0.0}],"conflicts":[]}
Set isAnswerKeyPage true if the page contains an answer key, answer table, or heading like "ANSWERS", "ANSWER KEY", "ANSWERS AND SOLUTIONS", or "SOLUTIONS" (even if worked solutions follow below the answer table). Set hasQuestionContent true only when the page contains original exam questions with unrevealed answers. Read EVERY answer entry left to right, top to bottom, including the first. Parenthesized numbers are option numbers: (1)=A, (2)=B, (3)=C, (4)=D. Bare numbers without parentheses are integer answers. Letters A-D are options. (1),(3) or AC means multiple correct. Preserve numeric values as strings and use kind option or integer. If solution text contains an explicit answer such as "The answer is option (1)" or "Ans. (1)" that disagrees with the key entry, add {"q":1,"key":"A","solution":"B"} to conflicts. Ignore explanatory solution text otherwise.`;

const MOCK_FIXTURE = {
  sections: [{
    name: "Mock Mathematics",
    questions: [
      { number: 1, text: "What is 2 + 2?", options: ["3", "4", "5", "6"], type: "single_choice", answer: "B", marks: 1, negative: 0.25, confidence: 0.99, images: [{ kind: "page", page: 1, label: "Question 1 crop", mimeType: "image/jpeg", x: 0, y: 0, width: 1, height: 0.25 }] },
      { number: 2, text: "A triangle has how many sides?", options: ["2", "3", "4", "5"], type: "single_choice", answer: null, marks: 1, negative: 0.25, confidence: 0.96, images: [{ kind: "page", page: 1, label: "Question 2 crop", mimeType: "image/jpeg", x: 0, y: 0.25, width: 1, height: 0.25 }] },
    ],
  }],
  pageErrors: [],
};

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  if (candidate.startsWith("{") && candidate.endsWith("}")) return candidate;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function cleanLatexDelimiters(text: string): string {
  if (!text) return text;
  return text
    .replace(/\\\\\[([\s\S]+?)\\\\\]/g, (_, m) => `$$${m.trim()}$$`)
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `$$${m.trim()}$$`)
    .replace(/\\\\\(([\s\S]+?)\\\\\)/g, (_, m) => `$${m.trim()}$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m.trim()}$`);
}

function cleanResponseLatex(response: ParserResponse): ParserResponse {
  return {
    ...response,
    sections: response.sections.map((section) => ({
      ...section,
      questions: section.questions.map((question) => ({
        ...question,
        text: cleanLatexDelimiters(question.text),
        options: question.options.map((opt) => cleanLatexDelimiters(opt)),
        explanation: typeof question.explanation === "string" ? cleanLatexDelimiters(question.explanation) : question.explanation,
      })),
    })),
  };
}

function parseProviderContent(value: unknown): unknown {
  if (typeof value === "string") return JSON.parse(extractJsonText(value));
  if (Array.isArray(value)) {
    const text = value.map((part) => typeof part === "string" ? part : (part as { text?: string }).text ?? "").join("");
    return JSON.parse(extractJsonText(text));
  }
  return value;
}

function retryAfterMs(response: Response, fallbackMs: number): number {
  const header = response.headers.get("retry-after");
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const timestamp = Date.parse(header);
  return Number.isFinite(timestamp) ? Math.max(0, timestamp - Date.now()) : fallbackMs;
}

function isDailyQuotaError(status: number, body: string): boolean {
  return status === 429 && /daily|per[\s_-]?day|quota.*(?:exceed|limit)|resource[_ ]exhausted/i.test(body);
}

function nextUtcReset(): string {
  const reset = new Date();
  reset.setUTCDate(reset.getUTCDate() + 1);
  reset.setUTCHours(0, 0, 0, 0);
  return reset.toISOString();
}

class ProviderRequestError extends Error {
  constructor(
    public readonly provider: VisionProviderConfig,
    public readonly model: string,
    public readonly status: number | string,
    public readonly retryable: boolean,
    public readonly dailyQuota: boolean,
    public readonly waitMs: number,
    message: string,
  ) {
    super(message);
    this.name = "ProviderRequestError";
  }
}

async function preparePage(
  page: UploadedPage,
  maxDimension = 1600,
  options: { quality?: number; sharpen?: boolean } = {},
): Promise<UploadedPage & { width: number; height: number }> {
  let pipeline = sharp(page.buffer)
    .rotate()
    .resize({ width: maxDimension, height: maxDimension, fit: "inside", withoutEnlargement: true });
  if (options.sharpen) {
    pipeline = pipeline.sharpen({ sigma: 0.8 });
  }
  const resized = await pipeline
    .jpeg({ quality: options.quality ?? 80 })
    .toBuffer({ resolveWithObject: true });
  return {
    ...page,
    mimeType: "image/jpeg",
    bytes: resized.data.byteLength,
    buffer: resized.data,
    width: resized.info.width || 0,
    height: resized.info.height || 0,
  };
}

async function requestVisionPage(page: UploadedPage, provider: VisionProviderConfig, model: string, attempt: number, prompt: string): Promise<unknown> {
  const imageParts = [{ type: "image_url", image_url: { url: `data:${page.mimeType};base64,${page.buffer.toString("base64")}`, detail: "high" } }];
  const body: Record<string, unknown> = {
    model,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: [{ type: "text", text: prompt }, ...imageParts] }],
  };
  if (provider.disableReasoning) body.reasoning = { effort: "none" };

  const requestBody = JSON.stringify(body);
  const startedAt = Date.now();
  console.log(JSON.stringify({ scope: "paper2cbt.provider", event: "request", page: page.page, attempt, provider: provider.name, model, imageBytes: page.bytes, requestBytes: Buffer.byteLength(requestBody), answerKeyImagesSent: 0 }));
  let response: Response;
  try {
    response = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${provider.apiKey}` },
      body: requestBody,
      signal: AbortSignal.timeout(90_000),
    });
  } catch (error) {
    const errorName = error && typeof error === "object" && "name" in error ? String((error as { name?: unknown }).name) : "";
    const timedOut = errorName === "TimeoutError";
    const message = error instanceof Error ? error.message : "Vision provider request failed.";
    console.log(JSON.stringify({ scope: "paper2cbt.provider", event: "response", page: page.page, attempt, provider: provider.name, model, httpStatus: timedOut ? "timeout" : "network_error", timeTakenMs: Date.now() - startedAt, rawErrorBody: message }));
    throw new ProviderRequestError(provider, model, timedOut ? "timeout" : "network_error", true, false, 0, `Vision provider ${provider.name}/${model} ${timedOut ? "timed out after 90 seconds" : `request failed: ${message}`}.`);
  }
  const responseBody = await response.text();
  const dailyQuota = isDailyQuotaError(response.status, responseBody);
  console.log(JSON.stringify({ scope: "paper2cbt.provider", event: "response", page: page.page, attempt, provider: provider.name, model, httpStatus: response.status, statusText: response.statusText, timeTakenMs: Date.now() - startedAt, rawErrorBody: response.ok ? null : responseBody }));
  if (response.status === 429) throw new ProviderRequestError(provider, model, response.status, true, dailyQuota, retryAfterMs(response, 0), `Vision provider ${provider.name}/${model} returned HTTP 429 ${response.statusText}: ${responseBody}`);
  if (!response.ok) {
    throw new ProviderRequestError(provider, model, response.status, response.status === 503, false, response.status === 503 ? retryAfterMs(response, 0) : 0, `Vision provider ${provider.name}/${model} returned HTTP ${response.status} ${response.statusText}: ${responseBody}`);
  }
  let payload: { choices?: Array<{ message?: { content?: unknown } }> };
  try {
    payload = JSON.parse(responseBody) as { choices?: Array<{ message?: { content?: unknown } }> };
  } catch {
    throw new ProviderRequestError(provider, model, response.status, false, false, 0, `Vision provider ${provider.name}/${model} returned invalid JSON (HTTP ${response.status}): ${responseBody}`);
  }
  const content = payload.choices?.[0]?.message?.content;
  if (content === undefined) throw new ProviderRequestError(provider, model, response.status, false, false, 0, `Vision provider ${provider.name}/${model} returned no message content.`);
  try {
    return parseProviderContent(content);
  } catch {
    throw new ProviderRequestError(provider, model, response.status, false, false, 0, `Vision provider ${provider.name}/${model} returned text that was not valid JSON.`);
  }
}

async function attachCrops(response: ParserResponse, pages: UploadedPage[]): Promise<ParserResponse> {
  const pageMap = new Map(pages.map((page) => [page.page, page]));
  const sections = [];
  for (const section of response.sections) {
    const questions = [];
    for (const question of section.questions) {
      const images = [];
      for (const image of question.images) {
        if (!image.page || !image.width || !image.height || image.x === null || image.y === null) {
          images.push(image);
          continue;
        }
        const page = pageMap.get(image.page);
        if (!page || !["crop", "diagram", "table"].includes(image.kind)) {
          images.push(image);
          continue;
        }
        try {
          const metadata = await sharp(page.buffer).metadata();
          if (!metadata.width || !metadata.height) {
            images.push(image);
            continue;
          }
          const left = Math.max(0, Math.floor(image.x * metadata.width));
          const top = Math.max(0, Math.floor(image.y * metadata.height));
          const width = Math.max(1, Math.min(metadata.width - left, Math.floor(image.width * metadata.width)));
          const height = Math.max(1, Math.min(metadata.height - top, Math.floor(image.height * metadata.height)));
          const buffer = await sharp(page.buffer).extract({ left, top, width, height }).jpeg({ quality: 84 }).toBuffer();
          images.push({ ...image, mimeType: "image/jpeg", dataUrl: `data:image/jpeg;base64,${buffer.toString("base64")}` });
        } catch {
          images.push(image);
        }
      }
      questions.push({ ...question, images });
    }
    sections.push({ ...section, questions });
  }
  return ParserResponseSchema.parse({ ...response, sections });
}

type VisionAnswer = { raw: unknown; provider: string; model: string };
const dailyQuotaSkips = new Map<string, string>();
const modelCooldowns = new Map<string, number>();
const modelCooldownMs = 60_000;

export type RawAnswerKey = { q: number; value: string; kind: "option" | "integer"; confidence: number };
export type AnswerKeyPageScan = { pages: UploadedPage[]; answers: RawAnswerKey[]; conflicts: Array<{ q: number; key: string; solution: string }> };

function quotaDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function quotaSkipKey(provider: VisionProviderConfig, model: string): string {
  return `${provider.name}:${model}`;
}

function isDailyQuotaSkipped(provider: VisionProviderConfig, model: string): boolean {
  return dailyQuotaSkips.get(quotaSkipKey(provider, model)) === quotaDay();
}

function isModelCoolingDown(provider: VisionProviderConfig, model: string): boolean {
  const key = quotaSkipKey(provider, model);
  const cooldownUntil = modelCooldowns.get(key) ?? 0;
  if (cooldownUntil > Date.now()) return true;
  if (cooldownUntil) modelCooldowns.delete(key);
  return false;
}

function normalizeKeyValue(value: unknown): string {
  const raw = String(value ?? "").trim().toUpperCase();
  const parenthesized = raw.match(/^\(([1-4])\)(?:\s*,\s*\(([1-4])\))+$/);
  if (parenthesized) return [...raw.matchAll(/\(([1-4])\)/g)].map((match) => String.fromCharCode(64 + Number(match[1]))).join(",");
  const optionNumber = raw.match(/^\(([1-4])\)$/)?.[1] || raw.match(/^([1-4])$/)?.[1];
  if (optionNumber) return String.fromCharCode(64 + Number(optionNumber));
  if (raw === "A" || raw === "B" || raw === "C" || raw === "D") return raw;
  if (/^[ABCD](?:\s*[,/]\s*[ABCD])+$/.test(raw)) return raw.split(/\s*[,/]\s*/).join(",");
  return String(value ?? "").trim();
}

function normalizeAnswerKeyScan(raw: unknown): { isAnswerKeyPage: boolean; answers: RawAnswerKey[]; conflicts: Array<{ q: number; key: string; solution: string }> } {
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const answers = Array.isArray(body.answers) ? body.answers.flatMap((item) => {
    const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const q = Number(record.q);
    const kind: "integer" | "option" | null = record.kind === "integer" ? "integer" : record.kind === "option" ? "option" : null;
    const value = kind === "option" ? normalizeKeyValue(record.value) : String(record.value ?? "").trim();
    if (!Number.isInteger(q) || q < 1 || !value || !kind) return [];
    return [{ q, value, kind, confidence: Math.max(0, Math.min(1, Number(record.confidence) || 0)) }];
  }) : [];
  const conflicts = Array.isArray(body.conflicts) ? body.conflicts.flatMap((item) => {
    const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const q = Number(record.q);
    const key = String(record.key || "").trim();
    const solution = String(record.solution || "").trim();
    return Number.isInteger(q) && q > 0 && key && solution ? [{ q, key, solution }] : [];
  }) : [];
  const hasQuestionContent = (body.hasQuestionContent === true || body.pageKind === "question" || Number(body.questionCount) > 0) && answers.length < 2;
  return { isAnswerKeyPage: answers.length >= 2 || (!hasQuestionContent && (body.isAnswerKeyPage === true || answers.length > 0)), answers, conflicts };
}

export async function extractAnswerKeyPages(pages: UploadedPage[], config: ParserConfig, assumeKey = false, pass = 1): Promise<AnswerKeyPageScan> {
  if (config.mock || !pages.length || !config.providers.length) return { pages: assumeKey ? pages : [], answers: [], conflicts: [] };
  const prompt = `${ANSWER_KEY_PROMPT}\nThis is extraction pass ${pass}. ${pass > 1 ? "Re-read carefully at higher attention and recover every missing entry." : "Do not skip the first row or entries behind a watermark."}`;
  const keyPages: UploadedPage[] = [];
  const answers: RawAnswerKey[] = [];
  const conflicts: Array<{ q: number; key: string; solution: string }> = [];
  for (const page of pages) {
    try {
      const prepared = await preparePage(page, pass > 1 ? 2200 : 1600);
      await loadCaches();
      const hash = imageHash(prepared.buffer);
      const cached = answerKeyCache.get(hash);
      const answer = cached ? undefined : await requestVisionPageWithFallback(prepared, config, prompt);
      const scan = cached ? { isAnswerKeyPage: cached.isAnswerKeyPage || cached.answers.length >= 2, answers: cached.answers, conflicts: cached.conflicts } : normalizeAnswerKeyScan(answer!.raw);
      if (!cached) {
        answerKeyCache.set(hash, { ...scan, provider: answer!.provider, model: answer!.model, savedAt: new Date().toISOString() });
        persistCache(answerKeyCachePath, answerKeyCache);
      }
      const isKeyPage = Boolean(scan.isAnswerKeyPage || scan.answers.length > 0);
      console.log(JSON.stringify({ scope: "paper2cbt.answer_key", event: "page_scan", page: page.page, provider: cached?.provider || answer!.provider, model: cached?.model || answer!.model, isAnswerKeyPage: isKeyPage, entryCount: scan.answers.length, pass }));
      if (assumeKey || isKeyPage) keyPages.push(page);
      answers.push(...scan.answers);
      conflicts.push(...scan.conflicts);
    } catch (error) {
      console.log(JSON.stringify({ scope: "paper2cbt.answer_key", event: "page_scan_error", page: page.page, pass, message: error instanceof Error ? error.message : "Answer-key extraction failed." }));
      if (assumeKey) keyPages.push(page);
    }
  }
  return { pages: keyPages, answers, conflicts };
}

async function requestVisionPageWithFallback(page: UploadedPage, config: ParserConfig, prompt = STRICT_JSON_PROMPT, onProgress?: ParsePagesOptions["onProgress"]): Promise<VisionAnswer> {
  const backoffs = [2000, 5000];
  const maxAttempts = 3;
  let lastError: Error | undefined;
  const reasons: string[] = [];
  for (const provider of config.providers) {
    if (provider.name === "openrouter" && provider.models.some((model) => isDailyQuotaSkipped(provider, model))) {
      reasons.push(`OpenRouter free daily limit reached, resets at ${new Date(nextUtcReset()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST`);
      continue;
    }
    let skipProvider = false;
    for (const model of provider.models) {
      if (skipProvider) break;
      if (isDailyQuotaSkipped(provider, model)) {
        reasons.push(`${provider.name} free daily limit reached; resets at ${new Date(nextUtcReset()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST`);
        continue;
      }
      if (isModelCoolingDown(provider, model)) {
        console.log(JSON.stringify({ scope: "paper2cbt.provider", event: "cooldown_skip", page: page.page, provider: provider.name, model, cooldownMs: modelCooldownMs }));
        continue;
      }
      let useNextProvider = false;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const raw = await requestVisionPage(page, provider, model, attempt, prompt);
          return { raw, provider: provider.name, model };
        } catch (caught) {
          const error = caught instanceof ProviderRequestError ? caught : new Error(caught instanceof Error ? caught.message : "Vision provider request failed.");
          const httpStatus = caught instanceof ProviderRequestError ? caught.status : undefined;
          lastError = error;
          if (caught instanceof ProviderRequestError && (caught.status === 429 || caught.status === 503)) {
            modelCooldowns.set(quotaSkipKey(provider, model), Date.now() + modelCooldownMs);
          }
          if (caught instanceof ProviderRequestError && caught.dailyQuota) {
            dailyQuotaSkips.set(quotaSkipKey(provider, model), quotaDay());
            const message = provider.name === "openrouter" ? `OpenRouter free daily limit reached, resets at ${new Date(nextUtcReset()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST; trying the next provider.` : `${provider.name} daily quota exhausted; trying the next provider.`;
            reasons.push(message);
            skipProvider = true;
            await onProgress?.({ page: page.page, status: "processing", message, provider: provider.name, model, httpStatus });
            break;
          }
          if (provider.name === "openrouter" && caught instanceof ProviderRequestError && caught.status === 429) {
            const isUpstreamSharedPool = /upstream_provider_shared_pool|temporarily rate-limited upstream/i.test(error.message);
            if (isUpstreamSharedPool) {
              const message = `${provider.name}/${model} is temporarily rate-limited upstream; trying the next OpenRouter model.`;
              reasons.push(message);
              await onProgress?.({ page: page.page, status: "processing", message, provider: provider.name, model, httpStatus });
              break;
            }
            const message = `OpenRouter free daily limit reached, resets at ${new Date(nextUtcReset()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST; trying the next provider.`;
            reasons.push(message);
            skipProvider = true;
            await onProgress?.({ page: page.page, status: "processing", message, provider: provider.name, model, httpStatus });
            break;
          }
          if (caught instanceof ProviderRequestError && caught.status === 401) {
            reasons.push(`${provider.name}/${model} authentication failed (HTTP 401)`);
            useNextProvider = true;
            await onProgress?.({ page: page.page, status: "processing", message: `${provider.name}/${model} authentication failed; trying the next provider.`, provider: provider.name, model, httpStatus });
            break;
          }
          if (caught instanceof ProviderRequestError && (caught.status === 400 || caught.status === 404)) {
            reasons.push(`${provider.name}/${model} unavailable (HTTP ${caught.status})`);
            await onProgress?.({ page: page.page, status: "processing", message: `${provider.name}/${model} is unavailable (HTTP ${caught.status}); trying the next configured model.`, provider: provider.name, model, httpStatus });
            break;
          }
          if (caught instanceof ProviderRequestError && caught.retryable && attempt < maxAttempts) {
            const waitMs = Math.max(caught.waitMs, backoffs[attempt - 1] ?? 5000);
            await onProgress?.({ page: page.page, status: "retrying", message: `Retrying ${provider.name}/${model} (${attempt}/${maxAttempts})`, retry: attempt, provider: provider.name, model, httpStatus });
            await new Promise((resolve) => setTimeout(resolve, waitMs));
            continue;
          }
          reasons.push(`${provider.name}/${model} failed${httpStatus ? ` (HTTP ${httpStatus})` : ""}`);
          await onProgress?.({ page: page.page, status: "processing", message: `${provider.name}/${model} failed; trying the next vision model.`, provider: provider.name, model, httpStatus });
          break;
        }
      }
      if (useNextProvider) break;
    }
  }
  if (lastError) {
    if (reasons.length > 1) {
      throw new Error(`${lastError.message}\nEarlier attempts: ${reasons.slice(0, -1).join(" | ")}`);
    }
    throw lastError;
  }
  throw new Error(`No configured vision model is available. ${reasons.join(" ") || "All configured providers are unavailable."}`);
}

async function parseSinglePage(page: UploadedPage, answerKeyText: string | undefined, config: ParserConfig, onProgress?: ParsePagesOptions["onProgress"], promptSuffix?: string): Promise<ParserResponse> {
  const startedAt = Date.now();
  await onProgress?.({ page: page.page, status: "processing", message: `Page ${page.page} reading...` });
  let prepared: UploadedPage & { width: number; height: number };
  try {
    prepared = await preparePage(page);
  } catch (error) {
    const message = error instanceof Error ? error.message : `Page ${page.page} image preparation failed.`;
    console.log(JSON.stringify({ scope: "paper2cbt.parse", page: page.page, event: "error", modelStatus: "image_prepare_error", timeTakenMs: Date.now() - startedAt, message }));
    await onProgress?.({ page: page.page, status: "error", message, elapsedMs: Date.now() - startedAt, imageBytes: page.bytes });
    throw new Error(message);
  }
  console.log(JSON.stringify({ scope: "paper2cbt.parse", page: page.page, event: "start", imageBytes: prepared.bytes, imageWidth: prepared.width, imageHeight: prepared.height }));
  try {
    await loadCaches();
    const hash = imageHash(prepared.buffer);
    const cached = config.mock ? undefined : pageCache.get(hash);
    if (cached) {
      const cachedResult = applyAnswerKey(cached.response, answerKeyText);
      const questions = cachedResult.sections.flatMap((section) => section.questions.map((question) => ({ number: question.number, text: question.text, subject: section.name, confidence: question.confidence })));
      // If cached result has questions, or if we are not in a completeness retry, use cache. If cached had 0 questions and we have promptSuffix, re-attempt parsing!
      if (questions.length > 0 || !promptSuffix) {
        console.log(JSON.stringify({ scope: "paper2cbt.parse", event: "cache_hit", page: page.page, hash, provider: cached.provider, model: cached.model, questionCount: questions.length }));
        await onProgress?.({ page: page.page, status: "complete", message: `Page ${page.page} loaded from cache (${cached.provider}/${cached.model})`, provider: cached.provider, model: cached.model, elapsedMs: Date.now() - startedAt, imageBytes: prepared.bytes, imageWidth: prepared.width, imageHeight: prepared.height, questions });
        return cachedResult;
      }
    }
    const prompt = promptSuffix ? `${STRICT_JSON_PROMPT}\n${promptSuffix}` : STRICT_JSON_PROMPT;
    let answer = config.mock ? { raw: MOCK_FIXTURE, provider: "mock", model: "fixture" } : await requestVisionPageWithFallback(prepared, config, prompt, onProgress);
    let response = cleanResponseLatex(applyAnswerKey(normalizeModelResponse(answer.raw, [prepared]), answerKeyText));
    if (!config.mock && isMockCache({ ...answer, response })) throw new Error("The provider returned mock fixture data, not your paper. No result was cached.");
    let questionCount = response.sections.reduce((count, section) => count + section.questions.length, 0);

    // If a real vision pass returned 0 questions without reporting an unreadable page,
    // retry once with higher resolution + sharpening and a focused phone-photo prompt.
    if (!config.mock && questionCount === 0 && response.pageErrors.length === 0) {
      await onProgress?.({ page: page.page, status: "retrying", message: `Page ${page.page}: no questions detected on first pass; retrying at higher resolution...`, retry: 1 });
      const enhanced = await preparePage(page, 2200, { quality: 90, sharpen: true });
      const recoveryPrompt = `${STRICT_JSON_PROMPT}\nRECOVERY PASS: The previous attempt found 0 questions on this image. Carefully scan the entire page (including tilted/photographed layouts, multi-column text, faint ink, and equations) and extract every exam question visible on the page. Do not return empty sections unless the image truly contains no questions at all.`;
      try {
        const retryAnswer = await requestVisionPageWithFallback(enhanced, config, recoveryPrompt, onProgress);
        const retryResponse = cleanResponseLatex(applyAnswerKey(normalizeModelResponse(retryAnswer.raw, [enhanced]), answerKeyText));
        if (isMockCache({ ...retryAnswer, response: retryResponse })) throw new Error("The provider returned mock fixture data, not your paper. No result was cached.");
        const retryCount = retryResponse.sections.reduce((count, section) => count + section.questions.length, 0);
        if (retryCount > 0) {
          answer = retryAnswer;
          response = retryResponse;
          prepared = enhanced;
          questionCount = retryCount;
        }
      } catch (retryErr) {
        console.log(JSON.stringify({ scope: "paper2cbt.parse", page: page.page, event: "recovery_retry_error", message: retryErr instanceof Error ? retryErr.message : "Recovery retry failed." }));
      }
    }

    const result = { ...await attachCrops(response, [prepared]), mockParser: config.mock };
    if (!config.mock && questionCount > 0) {
      pageCache.set(hash, { response: result, provider: answer.provider, model: answer.model, savedAt: new Date().toISOString() });
      persistCache(pageCachePath, pageCache);
    }
    const elapsedMs = Date.now() - startedAt;
    const questions = result.sections.flatMap((section) => section.questions.map((question) => ({ number: question.number, text: question.text, subject: section.name, confidence: question.confidence })));
    console.log(JSON.stringify({ scope: "paper2cbt.parse", event: "complete", page: page.page, provider: answer.provider, model: answer.model, modelStatus: "ok", questionCount: result.sections.reduce((count, section) => count + section.questions.length, 0), timeTakenMs: elapsedMs }));
    await onProgress?.({ page: page.page, status: "complete", message: `Page ${page.page} answered by ${answer.provider}/${answer.model}`, provider: answer.provider, model: answer.model, elapsedMs, imageBytes: prepared.bytes, imageWidth: prepared.width, questions });
    return result;
  } catch (error) {
    const elapsedMs = Date.now() - startedAt;
    const message = error instanceof Error ? error.message : `Page ${page.page} parsing failed.`;
    console.log(JSON.stringify({ scope: "paper2cbt.parse", page: page.page, event: "error", modelStatus: "error", timeTakenMs: elapsedMs, message }));
    await onProgress?.({ page: page.page, status: "error", message, elapsedMs, imageBytes: prepared.bytes });
    throw new Error(message);
  }
}

function mergeContinuedQuestions(response: ParserResponse): ParserResponse {
  const sectionsByName: Array<{ name: string; questions: typeof response.sections[number]['questions'] }> = [];
  for (const section of response.sections) {
    const previous = sectionsByName[sectionsByName.length - 1];
    if (previous && previous.name === section.name) previous.questions.push(...section.questions);
    else sectionsByName.push({ name: section.name, questions: [...section.questions] });
  }
  const sections = sectionsByName.map((section) => {
    const merged: typeof section.questions = [];
    for (const question of section.questions) {
      const previous = merged[merged.length - 1];
      const continuation = previous && (previous.number === question.number || /^(continued|cont\.?|\.\.\.)/i.test(question.text.trim()));
      if (continuation) {
        previous.text = `${previous.text.trim()} ${question.text.trim()}`.trim();
        previous.options = previous.options.length ? previous.options : question.options;
        previous.images = [...previous.images, ...question.images];
        previous.confidence = Math.min(previous.confidence, question.confidence);
      } else {
        merged.push({ ...question, options: [...question.options], images: [...question.images] });
      }
    }
    return { ...section, questions: merged };
  });
  return ParserResponseSchema.parse({ ...response, sections });
}

export function mergePageResponses(pageResponses: Map<number, ParserResponse>, pages: UploadedPage[], pageErrors: Array<ReturnType<typeof PageErrorSchema.parse>>, answerKeyText?: string, answerKeyValues?: Map<number, string | string[]>): ParserResponse {
  const mergedSections = [...pageResponses.entries()]
    .sort(([pageA], [pageB]) => pageA - pageB)
    .flatMap(([, result]) => result.sections);
  const title = mergedSections.find((section) => section.name !== "General")?.name;
  const merged = normalizeModelResponse({ title, sections: mergedSections }, pages, pageErrors);
  return { ...mergeContinuedQuestions(applyAnswerKey(merged, answerKeyText, answerKeyValues)), mockParser: [...pageResponses.values()].some((response) => response.mockParser) };
}

export async function parsePages(pages: UploadedPage[], answerKeyText: string | undefined, config: ParserConfig, options: ParsePagesOptions = {}): Promise<ParserResponse> {
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 2, Math.max(1, pages.length)));
  const results: Array<ParserResponse | null> = Array.from({ length: pages.length }, () => null);
  const errors: Array<ReturnType<typeof PageErrorSchema.parse>> = [];
  let nextIndex = 0;
  const worker = async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= pages.length) return;
      const page = pages[index];
      if (!page) return;
      await options.onProgress?.({ page: page.page, status: "queued", message: `Page ${page.page} queued` });
      try {
        results[index] = await parseSinglePage(page, answerKeyText, config, options.onProgress, options.promptSuffix);
        await options.onPageResult?.(page, results[index]);
      } catch (error) {
        errors.push({ page: page.page, code: "provider_error", message: error instanceof Error ? error.message : `Page ${page.page} failed.`, retryable: true });
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const pageResponses = new Map<number, ParserResponse>();
  results.forEach((result, index) => { if (result) pageResponses.set(pages[index]!.page, result); });
  return mergePageResponses(pageResponses, pages, errors, answerKeyText);
}

export async function generateExplanation(
  prompt: string,
  options: string[],
  answer: string | string[] | null,
  subject: string | undefined,
  config: ParserConfig
): Promise<string> {
  if (config.mock || !config.providers.length) {
    const ansStr = Array.isArray(answer) ? answer.join(', ') : answer || 'correct option';
    return `Step 1: Identify the underlying concept in ${subject || 'this topic'}.\n\nStep 2: Apply the governing formula and substitute known values.\n\nStep 3: Calculating and simplifying the algebraic expression yields the result corresponding to ${ansStr}.`;
  }

  const provider = config.providers[0];
  if (!provider) {
    const ansStr = Array.isArray(answer) ? answer.join(', ') : answer || 'correct option';
    return `Step 1: Identify the underlying concept in ${subject || 'this topic'}.\n\nStep 2: Apply the governing formula and substitute known values.\n\nStep 3: Calculating and simplifying the algebraic expression yields the result corresponding to ${ansStr}.`;
  }
  const model = provider.models[0] || 'default';
  const systemPrompt = `You are an elite competitive exam instructor (JEE Advanced, JEE Main, NEET).
Your task is to write a rigorous, crystal-clear, step-by-step mathematical and conceptual explanation for a student's mistake review.
Format:
- Use standard LaTeX equations ($...$ for inline, $$...$$ for display equations).
- Break down into clear steps (e.g. "Step 1: Formula / Governing Law", "Step 2: Substitution & Calculation", "Conclusion").
- Point out why the correct option is right and the common pitfall or trap.
- Do NOT wrap in JSON or markdown code blocks; output formatted text directly with KaTeX formulas.`;

  const userMessage = `Question:
${prompt}

Options:
${options.map((opt, i) => `(${String.fromCharCode(65 + i)}) ${opt}`).join('\n')}

Correct Answer: ${Array.isArray(answer) ? answer.join(', ') : answer || 'Not specified'}
Subject: ${subject || 'General'}

Provide the step-by-step solution.`;

  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage }
    ],
  };

  const response = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${provider.apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`Explanation generation failed: ${response.statusText}`);
  }

  const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return payload.choices?.[0]?.message?.content?.trim() || "No explanation could be generated.";
}

export { ParserResponseSchema };

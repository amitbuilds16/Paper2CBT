import dotenv from "dotenv";
import express, { type Request } from "express";
import multer from "multer";
import cors from "cors";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { pdf } from "pdf-to-img";
import { applyAnswerKey, parseAnswerKey, PageErrorSchema, type ParserResponse, type UploadedPage, normalizeModelResponse } from "./schema.js";
import { clearParserCache, extractAnswerKeyPages, generateExplanation, mergePageResponses, parsePages, type PageProgress, type ParserConfig, type RawAnswerKey, type VisionProviderConfig } from "./parser.js";

const envFile = path.resolve(__dirname, "../.env");
const envResult = dotenv.config({ path: envFile, override: true });
if (envResult.error) throw envResult.error;

const port = Number(process.env.PORT ?? 8787);
const maxUploadMb = Math.max(1, Number(process.env.MAX_UPLOAD_MB ?? 64));
const maxUploadBytes = maxUploadMb * 1024 * 1024;
const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const mimeByExtension: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" };
const upload = multer({ storage: multer.memoryStorage(), limits: { files: 40, fileSize: maxUploadBytes, fieldSize: 2 * 1024 * 1024 } });
const app = express();
app.use(cors());
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

type PageError = ReturnType<typeof PageErrorSchema.parse>;
type JobStatus = "queued" | "running" | "complete" | "partial" | "failed";
type JobEvent = Record<string, unknown>;
type ParseJob = {
  id: string;
  status: JobStatus;
  pages: UploadedPage[];
  answerKeyText?: string;
  answerKeyPages: UploadedPage[];
  answerKeyAnswers: RawAnswerKey[];
  answerKeyConflicts: Array<{ q: number; key: string; solution: string }>;
  answerKeySource: "typed" | "uploaded" | "embedded" | "mixed";
  config: ParserConfig;
  events: JobEvent[];
  subscribers: Set<(event: JobEvent) => void>;
  pageResponses: Map<number, ParserResponse>;
  pageErrors: Map<number, PageError>;
  result?: ParserResponse & { hasAnswerKey?: boolean };
  error?: string;
};

const jobs = new Map<string, ParseJob>();

function bodyString(request: Request, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = request.body?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function inferMimeType(filename: string, mimeType?: string | null): string {
  if (mimeType && mimeType !== "application/octet-stream") return mimeType;
  const extension = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  return mimeByExtension[extension] ?? mimeType ?? "application/octet-stream";
}

function isPdf(file: Express.Multer.File): boolean {
  return inferMimeType(file.originalname, file.mimetype) === "application/pdf";
}

function answerKeyFromFiles(files: Express.Multer.File[]): string | undefined {
  const answerFile = files.find((file) => /answer[-_]?key/i.test(file.fieldname));
  if (!answerFile) return undefined;
  if (!answerFile.mimetype.startsWith("text/") && answerFile.mimetype !== "application/json") return undefined;
  return answerFile.buffer.toString("utf8");
}

async function rasterizePdf(file: Express.Multer.File, pageOffset = 0): Promise<UploadedPage[]> {
  const document = await pdf(file.buffer, { scale: 2, format: "jpeg" });
  const pages: UploadedPage[] = [];
  let pageNumber = pageOffset + 1;
  try {
    for await (const image of document) {
      pages.push({ page: pageNumber, filename: `${file.originalname || "document"}-page-${pageNumber}.jpg`, mimeType: "image/jpeg", bytes: image.byteLength, buffer: Buffer.from(image) });
      pageNumber += 1;
    }
  } finally {
    document.destroy();
  }
  if (!pages.length) throw new Error("The PDF contains no readable pages.");
  return pages;
}

function buildPages(files: Express.Multer.File[]): { pages: UploadedPage[]; allPages: UploadedPage[]; errors: PageError[] } {
  const pageFiles = files.filter((file) => file.fieldname !== "pdf" && !/answer[-_]?key/i.test(file.fieldname));
  const pages: UploadedPage[] = [];
  const allPages: UploadedPage[] = [];
  const errors: PageError[] = [];
  pageFiles.forEach((file, index) => {
    const page = index + 1;
    const mimeType = inferMimeType(file.originalname || `page-${page}`, file.mimetype);
    const pageData = { page, filename: file.originalname || `page-${page}`, mimeType, bytes: file.size, buffer: file.buffer };
    allPages.push(pageData);
    if (!acceptedMimeTypes.has(mimeType)) {
      errors.push({ page, code: "invalid_mime", message: `Page ${page} has unsupported MIME type ${mimeType}.`, retryable: false });
      return;
    }
    if (file.size === 0) {
      errors.push({ page, code: "empty_file", message: `Page ${page} is empty.`, retryable: true });
      return;
    }
    pages.push(pageData);
  });
  return { pages, allPages, errors };
}

function receivedFiles(files: Express.Multer.File[]) {
  return files.map((file) => ({ field: file.fieldname, name: file.originalname || null, mimeType: inferMimeType(file.originalname || "", file.mimetype), rawMimeType: file.mimetype || null, bytes: file.size }));
}

async function removeBlankPages(pages: UploadedPage[]): Promise<UploadedPage[]> {
  const inspected = await Promise.all(pages.map(async (page) => {
    try {
      const preview = await sharp(page.buffer).rotate().resize({ width: 96, height: 96, fit: "inside" }).grayscale().raw().toBuffer({ resolveWithObject: true });
      const darkPixels = [...preview.data].filter((value) => value < 220).length;
      const inkRatio = preview.data.length ? darkPixels / preview.data.length : 0;
      const stats = await sharp(page.buffer).rotate().resize({ width: 64, height: 64, fit: "inside" }).grayscale().stats();
      const channel = stats.channels[0];
      const blank = Boolean(channel && channel.mean > 249 && channel.stdev < 5);
      return { page, blank, inkRatio };
    } catch {
      // Keep pages that cannot be inspected locally; the vision parser can report an image error.
      return { page, blank: false, inkRatio: 1 };
    }
  }));
  const maxInkRatio = Math.max(...inspected.map((item) => item.inkRatio), 0);
  return inspected.flatMap((item, index) => {
    const cover = index === 0 && inspected.length > 1 && item.inkRatio < 0.015 && maxInkRatio > 0.04;
    if (item.blank || cover) {
      console.log(JSON.stringify({ scope: "paper2cbt.parse", event: item.blank ? "blank_page_skipped" : "cover_page_skipped", page: item.page.page, filename: item.page.filename, inkRatio: item.inkRatio }));
      return [];
    }
    return [item.page];
  });
}

function writeEvent(response: express.Response, event: JobEvent) {
  response.write(`data: ${JSON.stringify(event)}\n\n`);
}

function emit(job: ParseJob, event: JobEvent) {
  job.events.push(event);
  for (const subscriber of job.subscribers) subscriber(event);
}

function answerValueMap(answers: RawAnswerKey[]): Map<number, string | string[]> {
  const values = new Map<number, string | string[]>();
  for (const answer of answers) {
    const items = answer.value.split(/\s*[,/]\s*/).filter(Boolean);
    values.set(answer.q, items.length > 1 ? items : answer.value);
  }
  return values;
}

function normalizeOptionValue(value: string | string[]): string | string[] {
  const values = Array.isArray(value) ? value : [value];
  const normalized = values.map((item) => {
    const raw = String(item).trim().toUpperCase();
    const number = raw.match(/^\(?([1-4])\)?$/)?.[1];
    return number ? String.fromCharCode(64 + Number(number)) : raw;
  });
  return normalized.length > 1 ? normalized : normalized[0] || "";
}

function buildAnswerKeyResult(result: ParserResponse, job: ParseJob) {
  const questions = result.sections.flatMap((section) => section.questions);
  const typed = job.answerKeyText ? parseAnswerKey(job.answerKeyText) : new Map<number, string | string[]>();
  const rawByQuestion = new Map<number, RawAnswerKey>();
  for (const answer of job.answerKeyAnswers) rawByQuestion.set(answer.q, answer);
  const values = answerValueMap(job.answerKeyAnswers);
  typed.forEach((value, q) => {
    const question = questions.find((item) => item.number === q);
    const integer = question?.type === "integer";
    const normalized = integer ? value : normalizeOptionValue(value);
    const kind: "integer" | "option" = integer && /^[-+]?\d+(?:\.\d+)?$/.test(String(normalized)) ? "integer" : "option";
    rawByQuestion.set(q, { q, value: Array.isArray(normalized) ? normalized.join(",") : normalized, kind, confidence: 1 });
    values.set(q, integer ? value : normalized);
  });
  const conflicts = new Set(job.answerKeyConflicts.map((conflict) => conflict.q));
  const answers = questions.map((question) => {
    const raw = rawByQuestion.get(question.number);
    const expectedKind = question.type === "integer" ? "integer" : "option";
    const value = raw?.value || "";
    const status: "ok" | "missing" | "conflict" | "type_mismatch" = !raw ? "missing" : conflicts.has(question.number) ? "conflict" : raw.kind !== expectedKind ? "type_mismatch" : "ok";
    return { q: question.number, value, kind: raw?.kind || expectedKind, confidence: raw?.confidence || 0, status };
  });
  const matchedKeyCount = answers.filter((entry) => entry.value.trim()).length;
  const source = job.answerKeySource;
  return { answers, expectedCount: questions.length, keyCount: matchedKeyCount, source };
}

function publicResult(job: ParseJob): ParserResponse & { hasAnswerKey: boolean } {
  const answerValues = answerValueMap(job.answerKeyAnswers);
  const parsedTyped = job.answerKeyText ? parseAnswerKey(job.answerKeyText) : new Map<number, string | string[]>();
  const preliminary = mergePageResponses(job.pageResponses, job.pages, [...job.pageErrors.values()], undefined, answerValues);
  parsedTyped.forEach((value, q) => {
    const question = preliminary.sections.flatMap((section) => section.questions).find((item) => item.number === q);
    answerValues.set(q, question?.type === "integer" ? value : normalizeOptionValue(value));
  });
  const result = mergePageResponses(job.pageResponses, job.pages, [...job.pageErrors.values()], undefined, answerValues);
  const answerKey = (job.answerKeyText?.trim() || job.answerKeyPages.length || job.answerKeyAnswers.length) ? buildAnswerKeyResult(result, job) : undefined;
  return { ...result, mockParser: job.config.mock, answerKey, hasAnswerKey: Boolean(answerKey) };
}

async function runJobPages(job: ParseJob, pagesToRun: UploadedPage[]) {
  job.status = "running";
  job.result = undefined;
  job.error = undefined;
  emit(job, { type: "job", status: "running", message: pagesToRun.length === job.pages.length ? "Reading pages" : "Retrying failed pages" });
  for (const page of pagesToRun) job.pageErrors.delete(page.page);
  let parsed = await parsePages(pagesToRun, job.answerKeyText, job.config, {
    concurrency: 1,
    onProgress: async (progress: PageProgress) => emit(job, { type: "progress", ...progress }),
    onPageResult: async (page, response) => { job.pageResponses.set(page.page, response); },
  });
  for (const error of parsed.pageErrors) {
    if (pagesToRun.some((page) => page.page === error.page)) job.pageErrors.set(error.page, error);
  }
  const parsedQuestionCount = parsed.sections.reduce((count, section) => count + section.questions.length, 0);
  const knownKeyNumbers = new Set(job.answerKeyAnswers.map((answer) => answer.q));
  if (job.answerKeyPages.length && knownKeyNumbers.size !== parsedQuestionCount && Math.abs(knownKeyNumbers.size - parsedQuestionCount) <= 5 && !job.config.mock) {
    emit(job, { type: "progress", page: pagesToRun[0]?.page ?? 1, status: "processing", message: `Verifying answer key (${knownKeyNumbers.size}/${parsedQuestionCount} entries matched)...` });
    const retryScan = await extractAnswerKeyPages(job.answerKeyPages, job.config, true, 2);
    job.answerKeyAnswers.push(...retryScan.answers);
    job.answerKeyConflicts.push(...retryScan.conflicts);
    console.log(JSON.stringify({ scope: "paper2cbt.answer_key", event: "completeness_check", expectedCount: parsedQuestionCount, firstPassCount: knownKeyNumbers.size, secondPassCount: new Set(job.answerKeyAnswers.map((answer) => answer.q)).size, rerun: true }));
  } else if (job.answerKeyPages.length) {
    console.log(JSON.stringify({ scope: "paper2cbt.answer_key", event: "completeness_check", expectedCount: parsedQuestionCount, firstPassCount: knownKeyNumbers.size, rerun: false }));
  }
  const typedKeyNumbers = job.answerKeyText ? [...parseAnswerKey(job.answerKeyText).keys()] : [];
  const expectedQuestionNumbers = new Set([...job.answerKeyAnswers.map((answer) => answer.q), ...typedKeyNumbers]);
  const parsedQuestionNumbers = new Set(parsed.sections.flatMap((section) => section.questions.map((question) => question.number)));
  const missingQuestionNumbers = [...expectedQuestionNumbers].filter((number) => !parsedQuestionNumbers.has(number));
  if (missingQuestionNumbers.length && missingQuestionNumbers.length <= 5 && !job.config.mock) {
    console.log(JSON.stringify({ scope: "paper2cbt.parse", event: "completeness_retry", missingQuestionNumbers, pages: pagesToRun.map((page) => page.page) }));
    emit(job, { type: "progress", page: pagesToRun[0]?.page ?? 1, status: "processing", message: `Double-checking pages for missing question${missingQuestionNumbers.length > 1 ? "s" : ""}: Q${missingQuestionNumbers.join(", Q")}...` });
    for (const page of pagesToRun) job.pageErrors.delete(page.page);
    parsed = await parsePages(pagesToRun, job.answerKeyText, job.config, {
      concurrency: 1,
      promptSuffix: `Completeness retry: the answer key references question numbers ${missingQuestionNumbers.join(", ")}. Re-read every visible question heading on this page, including the last question, and return all real questions. Do not omit a question because it is near the page bottom.`,
      onProgress: async (progress: PageProgress) => emit(job, { type: "progress", ...progress }),
      onPageResult: async (page, response) => { job.pageResponses.set(page.page, response); },
    });
    for (const error of parsed.pageErrors) {
      if (pagesToRun.some((page) => page.page === error.page)) job.pageErrors.set(error.page, error);
    }
  }
  job.result = publicResult(job);
  const questionCount = job.result.sections.reduce((count, section) => count + section.questions.length, 0);
  job.status = !questionCount ? "failed" : job.pageErrors.size ? "partial" : "complete";
  if (job.status === "failed") job.error = [...job.pageErrors.values()].map((error) => error.message).join("\n") || "No questions were found in the uploaded pages.";
  emit(job, { type: "complete", status: job.status, message: job.error || (job.status === "complete" ? "All pages processed" : "Some pages need a retry"), result: publicResult(job) });
}

async function startJob(job: ParseJob, pagesToRun: UploadedPage[] = job.pages) {
  try {
    await runJobPages(job, pagesToRun);
  } catch (error) {
    job.status = "failed";
    job.error = error instanceof Error ? error.message : "Parser job failed.";
    emit(job, { type: "complete", status: "failed", message: job.error, result: publicResult(job) });
  }
}

function parserConfig(): ParserConfig {
  const providerNames = (process.env.AI_PROVIDERS || "gemini").split(",").map((name: string) => name.trim().toLowerCase()).filter(Boolean);
  const providers: VisionProviderConfig[] = [];
  for (const name of providerNames) {
    if (name === "openrouter") {
      const apiKey = process.env.OPENROUTER_API_KEY?.trim();
      const baseUrl = process.env.OPENROUTER_BASE_URL?.trim();
      const fallbackModels = process.env.OPENROUTER_FALLBACK_MODELS === undefined
        ? [process.env.OPENROUTER_FALLBACK_MODEL]
        : process.env.OPENROUTER_FALLBACK_MODELS.split(",");
      const models = [process.env.OPENROUTER_MODEL, ...fallbackModels].map((model) => model?.trim()).filter((model): model is string => Boolean(model));
      if (apiKey && baseUrl && models.length) providers.push({ name, apiKey, baseUrl, models, disableReasoning: true });
    }
    if (name === "gemini") {
      const apiKey = (process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY)?.trim();
      const baseUrl = (process.env.OPENAI_BASE_URL || process.env.GEMINI_BASE_URL)?.trim();
      const model = (process.env.OPENAI_MODEL || process.env.GEMINI_MODEL)?.trim();
      if (apiKey && baseUrl && model) providers.push({ name, apiKey, baseUrl, models: [model] });
    }
  }
  return { providers, mock: /^true$/i.test(process.env.DEV_MOCK_PARSER ?? "false") };
}

const startupConfig = parserConfig();
console.log(JSON.stringify({ scope: "paper2cbt.config", event: "loaded", providers: startupConfig.providers.map((provider) => ({ provider: provider.name, models: provider.models, apiKeyConfigured: Boolean(provider.apiKey), baseUrl: provider.baseUrl })), mockParser: startupConfig.mock, parserMode: startupConfig.mock ? "MOCK" : "REAL", envFile }));

async function providerStatus() {
  const provider = parserConfig().providers.find((item) => item.name === "openrouter");
  if (!provider) return { openrouter: { configured: false, freeRequestsRemaining: null } };
  try {
    const result = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/key`, { headers: { authorization: `Bearer ${provider.apiKey}` }, signal: AbortSignal.timeout(10_000) });
    if (!result.ok) throw new Error(`OpenRouter quota lookup returned HTTP ${result.status}.`);
    const payload = await result.json() as { data?: { free_model_daily_requests?: { used?: number; limit?: number; remaining?: number } } };
    const quota = payload.data?.free_model_daily_requests;
    const reset = new Date();
    reset.setUTCDate(reset.getUTCDate() + 1);
    reset.setUTCHours(0, 0, 0, 0);
    return { openrouter: { configured: true, freeRequestsRemaining: typeof quota?.remaining === "number" ? quota.remaining : null, freeRequestsLimit: quota?.limit ?? null, freeRequestsUsed: quota?.used ?? null, resetAt: reset.toISOString() } };
  } catch (error) {
    return { openrouter: { configured: true, freeRequestsRemaining: null, error: error instanceof Error ? error.message : "Could not read provider quota." } };
  }
}

app.get("/health", async (_request, response) => {
  const config = parserConfig();
  const status = await providerStatus();
  response.json({ mockParser: config.mock, providers: config.providers.map((provider) => provider.name), freeRequestsLeft: status.openrouter.freeRequestsRemaining });
});

app.get("/api/provider-status", async (_request, response) => {
  response.json({ ...await providerStatus(), mockParser: parserConfig().mock });
});

app.post("/api/explain", async (request, response) => {
  try {
    const { prompt, options = [], answer = null, subject } = request.body || {};
    if (!prompt) return response.status(400).json({ error: "missing_prompt", message: "Prompt is required." });
    const config = parserConfig();
    const explanation = await generateExplanation(prompt, options, answer, subject, config);
    return response.json({ explanation });
  } catch (error) {
    return response.status(500).json({ error: "explanation_failed", message: error instanceof Error ? error.message : "Failed to generate explanation." });
  }
});

app.post("/api/cache/clear", async (_request, response, next) => {
  if ([...jobs.values()].some((job) => job.status === "running" || job.status === "queued")) return response.status(409).json({ message: "Wait for parsing to finish before clearing the cache." });
  try {
    await clearParserCache();
    return response.json({ cleared: true });
  } catch (error) {
    return next(error);
  }
});

async function createParseJob(request: Request, response: express.Response) {
  const files = (request.files as Express.Multer.File[] | undefined) ?? [];
  const paperPdf = files.find((file) => file.fieldname === "pdf" && isPdf(file));
  const imageBuild = buildPages(files.filter((file) => file.fieldname !== "pdf"));
  let pages = imageBuild.pages;
  let allPages = imageBuild.allPages;
  let errors = imageBuild.errors;
  if (paperPdf) {
    try {
      const pdfPages = await rasterizePdf(paperPdf);
      const offset = pdfPages.length;
      pages = [...pdfPages, ...pages.map((page, index) => ({ ...page, page: offset + index + 1 }))];
      allPages = [...pdfPages, ...allPages.map((page, index) => ({ ...page, page: offset + index + 1 }))];
      errors = errors.map((error) => ({ ...error, page: error.page + offset }));
    } catch (error) {
      const detail = error instanceof Error ? error.message : "The PDF may be encrypted or corrupted.";
      console.error(`Could not convert ${paperPdf.originalname || "the PDF"}: ${detail}`);
      errors.push({ page: 1, code: "unreadable", message: `Could not convert ${paperPdf.originalname || "the PDF"} into page images. ${detail}`, retryable: true });
    }
  }
  const beforeBlankFilter = pages.length;
  pages = await removeBlankPages(pages);
  allPages = allPages.filter((page) => pages.some((kept) => kept.page === page.page));
  if (beforeBlankFilter !== pages.length) console.log(JSON.stringify({ scope: "paper2cbt.parse", event: "blank_pages_filtered", before: beforeBlankFilter, after: pages.length }));
  const config = parserConfig();
  const received = receivedFiles(files);
  if (!config.mock && !config.providers.length) {
    return response.status(503).json({ error: "parser_not_configured", message: "No configured AI provider has a key, base URL, and model. Check AI_PROVIDERS and the provider settings in backend/.env.", receivedFiles: received, sections: [], pages: allPages, pageErrors: errors });
  }
  const answerKeyText = bodyString(request, "answerKeyText", "answerKey") ?? answerKeyFromFiles(files);
  const uploadedAnswerKeyPages: UploadedPage[] = [];
  for (const file of files.filter((item) => /answer[-_]?key/i.test(item.fieldname))) {
    if (isPdf(file)) {
      try { uploadedAnswerKeyPages.push(...await rasterizePdf(file)); } catch { /* pasted text can still be used */ }
    } else if (acceptedMimeTypes.has(inferMimeType(file.originalname, file.mimetype)) && file.size > 0) {
      uploadedAnswerKeyPages.push({ page: uploadedAnswerKeyPages.length + 1, filename: file.originalname || `answer-key-${uploadedAnswerKeyPages.length + 1}`, mimeType: inferMimeType(file.originalname, file.mimetype), bytes: file.size, buffer: file.buffer });
    }
  }
  if (!pages.length && !config.mock) {
    const receivedSummary = received.length ? received.map((file) => `${file.field} (${file.name || "unnamed"}, ${file.mimeType}, raw ${file.rawMimeType || "missing"})`).join(", ") : "none";
    return response.status(400).json({ error: "no_valid_images", message: `Upload at least one JPEG, PNG, or WebP page image. Received fields/mime types: ${receivedSummary}. Expected pages/images for images or pdf for PDFs.`, receivedFiles: received, acceptedFields: ["pages", "images", "pdf", "answer_key"], acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"], sections: [], pages: allPages, pageErrors: errors });
  }
  const uploadedScan = await extractAnswerKeyPages(uploadedAnswerKeyPages, config, true);
  const answerKeyAnswers: RawAnswerKey[] = [...uploadedScan.answers];
  const answerKeyConflicts: Array<{ q: number; key: string; solution: string }> = [...uploadedScan.conflicts];
  const answerKeyPages = uploadedScan.pages;
  const typedAnswers = answerKeyText ? parseAnswerKey(answerKeyText) : new Map<number, string | string[]>();
  const answerKeySource = typedAnswers.size && answerKeyPages.length ? "mixed" : typedAnswers.size ? "typed" : answerKeyPages.length ? "uploaded" : "typed";
  console.log(JSON.stringify({ scope: "paper2cbt.answer_key", event: "diagnostic", typedEntryCount: typedAnswers.size, typedQuestionNumbers: [...typedAnswers.keys()], uploadedKeyFileCount: files.filter((file) => /answer[-_]?key/i.test(file.fieldname)).length, uploadedKeyPageCount: uploadedAnswerKeyPages.length, keyPagesExcludedFromQuestionParser: false }));
  const job: ParseJob = { id: randomUUID(), status: "queued", pages, answerKeyText, answerKeyPages, answerKeyAnswers, answerKeyConflicts, answerKeySource, config, events: [], subscribers: new Set(), pageResponses: new Map(), pageErrors: new Map(errors.map((error) => [error.page, error])), };
  jobs.set(job.id, job);
  void startJob(job);
  return response.status(202).json({ jobId: job.id, eventsUrl: `/api/parse/${job.id}/events`, statusUrl: `/api/parse/${job.id}` });
}

app.post("/api/parse", upload.any(), (request, response, next) => { void createParseJob(request, response).catch(next); });
app.post("/api/parse-pdf", upload.any(), (request, response, next) => { void createParseJob(request, response).catch(next); });

app.get("/api/parse/:jobId", (request, response) => {
  const job = jobs.get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "job_not_found", message: "Parser job not found." });
  return response.json({ jobId: job.id, status: job.status, events: job.events, result: job.result ? publicResult(job) : undefined, error: job.error });
});

app.get("/api/parse/:jobId/events", (request, response) => {
  const job = jobs.get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "job_not_found", message: "Parser job not found." });
  response.status(200).set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  response.flushHeaders();
  job.events.forEach((event) => writeEvent(response, event));
  if (["complete", "partial", "failed"].includes(job.status)) return response.end();
  const subscriber = (event: JobEvent) => writeEvent(response, event);
  job.subscribers.add(subscriber);
  request.on("close", () => job.subscribers.delete(subscriber));
});

app.post("/api/parse/:jobId/retry", (request, response) => {
  const job = jobs.get(request.params.jobId);
  if (!job) return response.status(404).json({ error: "job_not_found", message: "Parser job not found." });
  if (job.status === "running") return response.status(409).json({ error: "job_running", message: "This parser job is already running." });
  const requested = Array.isArray(request.body?.pages) ? request.body.pages.map(Number).filter((page: number) => Number.isInteger(page)) : [];
  const failedPages = [...job.pageErrors.keys()];
  const pageNumbers = requested.length ? requested.filter((page: number) => failedPages.includes(page)) : failedPages;
  const pages = job.pages.filter((page) => pageNumbers.includes(page.page));
  if (!pages.length) return response.status(400).json({ error: "no_failed_pages", message: "There are no failed pages to retry." });
  void startJob(job, pages);
  return response.status(202).json({ jobId: job.id, eventsUrl: `/api/parse/${job.id}/events`, statusUrl: `/api/parse/${job.id}` });
});

app.use((error: unknown, request: Request, response: express.Response, _next: express.NextFunction) => {
  if (error instanceof multer.MulterError) {
    const files = (request.files as Express.Multer.File[] | undefined) ?? [];
    const received = receivedFiles(files);
    return response.status(400).json({ error: "upload_error", message: `${error.message}. Received fields/mime types: ${received.length ? received.map((file) => `${file.field} (${file.mimeType})`).join(", ") : "none"}.`, receivedFiles: received, acceptedFields: ["pages", "images", "pdf", "answer_key"], acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"], sections: [], pages: [], pageErrors: [] });
  }
  return response.status(500).json({ error: "internal_error", message: error instanceof Error ? error.message : "Unexpected server error." });
});

if (process.env.NODE_ENV !== "test") app.listen(port, "0.0.0.0", () => console.log(`Paper2CBT backend listening on port ${port} (all interfaces)`));

export { app };

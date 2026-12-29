import { z } from "zod";

const finiteNumber = z.number().finite();

export const AnswerKeyEntrySchema = z.object({
  q: z.number().int().positive(),
  value: z.string(),
  kind: z.enum(["option", "integer"]),
  confidence: finiteNumber.min(0).max(1),
  status: z.enum(["ok", "missing", "conflict", "type_mismatch"])
});

export const AnswerKeyResultSchema = z.object({
  answers: z.array(AnswerKeyEntrySchema),
  expectedCount: z.number().int().nonnegative(),
  keyCount: z.number().int().nonnegative(),
  source: z.enum(["typed", "uploaded", "embedded", "mixed"]).optional()
});

export const ImageMetadataSchema = z.object({
  kind: z.enum(["crop", "diagram", "page", "table", "unknown"]),
  page: z.number().int().positive().nullable(),
  label: z.string(),
  mimeType: z.string().nullable(),
  dataUrl: z.string().nullable(),
  x: finiteNumber.min(0).max(1).nullable(),
  y: finiteNumber.min(0).max(1).nullable(),
  width: finiteNumber.min(0).max(1).nullable(),
  height: finiteNumber.min(0).max(1).nullable()
});

export const QuestionSchema = z.object({
  number: z.number().int().nonnegative(),
  text: z.string(),
  options: z.array(z.string()),
  type: z.enum(["single", "multiple", "integer", "single_choice", "multiple_choice", "true_false", "short_answer", "unknown"]),
  answer: z.union([z.string(), z.array(z.string()), z.null()]),
  marks: finiteNumber,
  negative: finiteNumber,
  confidence: finiteNumber.min(0).max(1),
  images: z.array(ImageMetadataSchema),
  explanation: z.string().nullable().optional()
});

export const SectionSchema = z.object({
  name: z.string(),
  questions: z.array(QuestionSchema)
});

export const PageSchema = z.object({
  page: z.number().int().positive(),
  filename: z.string(),
  status: z.enum(["processed", "error"]),
  mimeType: z.string().nullable(),
  bytes: z.number().int().nonnegative(),
  questionCount: z.number().int().nonnegative(),
  error: z.string().nullable()
});

export const PageErrorSchema = z.object({
  page: z.number().int().positive(),
  code: z.enum(["invalid_mime", "empty_file", "provider_error", "blurry", "unreadable", "unknown"]),
  message: z.string(),
  retryable: z.boolean()
});

export const ParserResponseSchema = z.object({
  mockParser: z.boolean().optional(),
  sections: z.array(SectionSchema),
  pages: z.array(PageSchema),
  pageErrors: z.array(PageErrorSchema),
  hasAnswerKey: z.boolean().optional(),
  title: z.string().optional(),
  answerKey: AnswerKeyResultSchema.optional()
});

export type ParserResponse = z.infer<typeof ParserResponseSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type UploadedPage = {
  page: number;
  filename: string;
  mimeType: string;
  bytes: number;
  buffer: Buffer;
};

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

const asString = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value.trim() : value == null ? fallback : String(value).trim();

const asNumber = (value: unknown, fallback: number): number => {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const asNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : null;
};

const asOptions = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => asString(item)).filter(Boolean);
};

function isPageMetadata(value: string): boolean {
  const text = value.trim();
  return !text || /^(?:mathongo|answers?(?:\s+and\s+solutions)?|answer\s*key|page\s+\d+(?:\s+of\s+\d+)?|www\.|https?:\/\/|copyright\b)/i.test(text)
    || /\b(?:jee\s+main|neet|session|shift\s*\d|question\s+paper)\b.*\b20\d{2}\b/i.test(text)
    || /\b20\d{2}\b.*\b(?:jee\s+main|neet|session|shift\s*\d|question\s+paper)\b/i.test(text);
}

const normalizeAnswer = (value: unknown): string | string[] | null => {
  if (value === null || value === undefined || value === "") return null;
  if (Array.isArray(value)) return value.map((item) => asString(item)).filter(Boolean);
  return asString(value) || null;
};

function normalizeImage(value: unknown): z.infer<typeof ImageMetadataSchema> {
  const image = asRecord(value);
  const kind = asString(image.kind, "unknown");
  return {
    kind: ["crop", "diagram", "page", "table", "unknown"].includes(kind)
      ? (kind as z.infer<typeof ImageMetadataSchema>['kind'])
      : "unknown",
    page: Number.isInteger(Number(image.page)) && Number(image.page) > 0 ? Number(image.page) : null,
    label: asString(image.label),
    mimeType: asString(image.mimeType) || null,
    dataUrl: asString(image.dataUrl) || null,
    x: asNullableNumber(image.x),
    y: asNullableNumber(image.y),
    width: asNullableNumber(image.width),
    height: asNullableNumber(image.height)
  };
}

function normalizeQuestion(value: unknown): Question {
  const question = asRecord(value);
  const type = asString(question.type, "unknown");
  const normalizedType = type === "single_choice" ? "single" : type === "multiple_choice" ? "multiple" : ["single", "multiple", "integer", "true_false", "short_answer", "unknown"].includes(type)
    ? (type as Question["type"])
    : "unknown";
  return {
    number: Math.max(0, Math.trunc(asNumber(question.number, 0))),
    text: asString(question.text),
    options: normalizedType === "integer" ? [] : asOptions(question.options),
    type: normalizedType,
    answer: normalizeAnswer(question.answer),
    marks: 4,
    negative: normalizedType === "integer" ? 0 : 1,
    confidence: Math.max(0, Math.min(1, asNumber(question.confidence, 0))),
    images: Array.isArray(question.images) ? question.images.map(normalizeImage) : [],
    explanation: typeof question.explanation === "string" && question.explanation.trim() ? question.explanation.trim() : undefined
  };
}

export function normalizeModelResponse(value: unknown, pages: UploadedPage[], pageErrors: z.infer<typeof PageErrorSchema>[] = []): ParserResponse {
  const body = asRecord(value);
  const rawSections = Array.isArray(body.sections)
    ? body.sections
    : body.sections && typeof body.sections === "object"
    ? [body.sections]
    : Array.isArray(body.questions)
    ? [{ name: asString(body.title, "General"), questions: body.questions }]
    : [];
  const normalizedSections = rawSections.map((sectionValue) => {
    const section = asRecord(sectionValue);
    const name = asString(section.name, "General");
    return {
      name: isPageMetadata(name) ? "General" : name,
      questions: Array.isArray(section.questions) ? section.questions.map(normalizeQuestion).filter((question) => !isPageMetadata(question.text)) : []
    };
  });
  const inferredTitle = asString(body.title) || normalizedSections.find((section) => section.name !== "General")?.name || "Imported paper";
  const sections = normalizedSections.some((section) => section.name === "General")
    ? [{ name: "General", questions: normalizedSections.flatMap((section) => section.questions) }]
    : normalizedSections;

  const modelPageErrors = Array.isArray(body.pageErrors) ? body.pageErrors : [];
  const normalizedPageErrors = [...pageErrors, ...modelPageErrors.map((error) => {
    const record = asRecord(error);
    const code = asString(record.code, "unknown");
    return {
      page: Math.max(1, Math.trunc(asNumber(record.page, 1))),
      code: ["invalid_mime", "empty_file", "provider_error", "blurry", "unreadable", "unknown"].includes(code)
        ? (code as z.infer<typeof PageErrorSchema>['code'])
        : "unknown",
      message: asString(record.message, "This page could not be read."),
      retryable: Boolean(record.retryable ?? true)
    };
  })];
  const questionCounts = new Map<number, number>();
  for (const section of sections) {
    for (const question of section.questions) {
      for (const image of question.images) {
        if (image.page) questionCounts.set(image.page, (questionCounts.get(image.page) ?? 0) + 1);
      }
    }
  }
  const pagesOutput = pages.map((page) => {
    const error = normalizedPageErrors.find((item) => item.page === page.page);
    return {
      page: page.page,
      filename: page.filename,
      status: error ? "error" as const : "processed" as const,
      mimeType: page.mimeType,
      bytes: page.bytes,
      questionCount: questionCounts.get(page.page) ?? 0,
      error: error?.message ?? null
    };
  });
  return ParserResponseSchema.parse({ title: inferredTitle, sections, pages: pagesOutput, pageErrors: normalizedPageErrors, hasAnswerKey: typeof body.hasAnswerKey === "boolean" ? body.hasAnswerKey : undefined });
}

export function parseAnswerKey(text: string): Map<number, string | string[]> {
  const answers = new Map<number, string | string[]>();
  const normalizedText = text.replace(/\\n/g, "\n");
  const entryPattern = /(?:^|[\s,;])(?:q(?:uestion)?\s*)?(\d+)\s*(?:[:.)\-]\s*|\s+)(\([1-4](?:\s*,\s*[1-4])*\)|[A-D](?:\s*[,/]\s*[A-D])*|[-+]?\d+(?:\.\d+)?)(?=\s*(?:[,;]|(?:q(?:uestion)?\s*)?\d+\s*[:.)\-]|$))/gi;
  for (const match of normalizedText.matchAll(entryPattern)) {
    const number = Number(match[1]);
    const rawAnswer = match[2]?.trim();
    if (!Number.isInteger(number) || !rawAnswer) continue;
    const values = rawAnswer.replace(/[()]/g, "").split(/\s*[,/]\s*/).map((item) => item.trim()).filter(Boolean);
    answers.set(number, values.length > 1 ? values : values[0] ?? rawAnswer);
  }
  return answers;
}

export function applyAnswerKey(response: ParserResponse, answerKeyText?: string, answerKeyValues?: Map<number, string | string[]>): ParserResponse {
  if (!answerKeyText?.trim() && !answerKeyValues?.size) return response;
  const answers = parseAnswerKey(answerKeyText || "");
  answerKeyValues?.forEach((value, number) => answers.set(number, value));
  const sections = response.sections.map((section) => ({
    ...section,
    questions: section.questions.map((question) => ({
      ...question,
      answer: answers.get(question.number) ?? question.answer ?? null
    }))
  }));
  return ParserResponseSchema.parse({ ...response, sections, hasAnswerKey: true });
}

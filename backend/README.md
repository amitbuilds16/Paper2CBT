# Paper2CBT backend

Stage 2 parser service for turning multipart paper-page images into normalized CBT questions.

## Setup

```bash
cd backend
npm install
copy .env.example .env
```

For real parsing, set `AI_PROVIDERS` in priority order. `openrouter` reads `OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`, and comma-separated `OPENROUTER_FALLBACK_MODELS` (with `OPENROUTER_FALLBACK_MODEL` retained as the legacy single-model fallback). `gemini` uses the existing `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and `OPENAI_MODEL` settings (the `GEMINI_*` aliases are also accepted). Providers without keys or models are skipped. The key is read only by this server and is never returned to clients. For deterministic local testing, set `DEV_MOCK_PARSER=true`; this uses the built-in fixture and does not require a key.

`backend/.env` overrides inherited environment variables. Restart the backend after changing it. Startup logs show its absolute path, REAL/MOCK parser mode, and configured providers/models (never API keys). Mock runs bypass the page cache and return `mockParser: true`; they are not saved to the test library or drafts. Existing mock cache/library entries are ignored. Real provider failures never fall back to fixtures.

## Run and verify

```bash
npm run typecheck
npm run build
npm run smoke
npm test
npm run dev
```

The server listens on `http://localhost:8787` by default.

## API

- `GET /health` returns `{ "mockParser": false, "providers": ["openrouter", "gemini"], "freeRequestsLeft": null }`. Remaining requests are read from OpenRouter; `null` means unavailable or not configured, not unlimited.
- `POST /api/cache/clear` clears both persistent page/key caches and their in-memory copies. Available as **Clear cache** on Import. Saved tests are unchanged; active parsing must finish first.
- Import, Review and Result display **MOCK DATA, not your paper** when mock/demo data is active.

`POST /api/parse` accepts `multipart/form-data` and returns a `jobId` immediately. Each page is downscaled to a maximum 1600px long side, JPEG quality 80, then sent in its own provider request with concurrency limited to one page. Provider failures fall through the configured model/provider order; HTTP 429, 503, and timeouts retry the same model up to three total attempts with backoff.

- `images` (or any non-answer-key file field): one or more JPEG, PNG, or WebP page images.
- `answerKeyText` (optional): text such as `1: B` or `Q2 - A,C`.
- An optional text `answerKey` / `answer-key` file is also accepted.

`POST /api/parse-pdf` accepts the same fields plus a `pdf` file. The server rasterizes the PDF into JPEG page images before sending the pages to the vision model. Uploads are limited to 64 MB by default; set `MAX_UPLOAD_MB` to change that limit. An image or PDF answer key can be uploaded through the `answer_key` field; a pasted key is preferred when available because it is easier to map deterministically.

Use the job endpoints for progress:

- `GET /api/parse/:jobId` returns the current snapshot and replayable events.
- `GET /api/parse/:jobId/events` streams per-page Server-Sent Events.
- `POST /api/parse/:jobId/retry` accepts `{ "pages": [3] }` to retry only failed pages.

Each page has a 60-second model timeout. HTTP 429 and 503 responses retry with 2s, 5s, and 12s backoff, respecting `Retry-After` when present. One failed page does not cancel the other pages.

The successful response is runtime-validated JSON:

```json
{
  "sections": [{
    "name": "General",
    "questions": [{
      "number": 1,
      "text": "Question text",
      "options": ["A"],
      "type": "single_choice",
      "answer": "A",
      "marks": 1,
      "negative": 0,
      "confidence": 0.9,
        "images": [{"kind":"crop","page":1,"label":"diagram","mimeType":"image/jpeg","dataUrl":"data:image/jpeg;base64,...","x":0,"y":0,"width":1,"height":1}]
    }]
  }],
  "pages": [{"page":1,"filename":"page-1.png","status":"processed","mimeType":"image/png","bytes":123,"questionCount":1,"error":null}],
  "pageErrors": []
}
```

`pages` and `pageErrors` let the app show progress and retake guidance such as “Page 3 is blurry, retake?”. Missing or malformed model fields are normalized before the final Zod validation. Missing credentials return HTTP 503 with a clear configuration error; provider failures return HTTP 502 with page-level retryable errors.

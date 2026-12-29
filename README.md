# Paper2CBT

Turn printed question papers, phone photos, and PDF booklets into authentic timed computer-based tests (CBT) with LaTeX math rendering, automated answer-key matching, step-by-step explanations, and a mistake autopsy notebook.

Built with **Expo (React Native + Web)**, **TypeScript**, **KaTeX**, and an **Express + Sharp + `pdf-to-img`** parsing backend supporting OpenRouter, Gemini, and OpenAI-compatible vision models.

---

## Features

- **Multi-Modal Paper Intake** — Capture multi-page papers with `expo-camera`, pick gallery images, or upload PDFs with separate answer-key photo/PDF/text import.
- **Vision OCR Pipeline & Automatic Fallback** — Server-side PDF rasterization (`pdf-to-img`), rotation/resize (`sharp`), diagram cropping, markdown-fenced JSON extraction, high-resolution retry on 0-question pages, and automatic multi-provider fallback (`openrouter/free` → NVIDIA → Particle → Gemma → Gemini).
- **Exact Question-Number Answer Key Matching** — Maps uploaded or typed answer keys strictly by question number (`Q5–Q15` matches `Q5–Q15`, ignoring extra key entries).
- **Crisp Math & Structured Prompts** — Inline and display **KaTeX** rendering on web with Unicode math fallback on native, plus dedicated cards for **Statement I / II** and **Assertion (A) / Reason (R)** questions.
- **Authentic CBT Simulator** — Timed / untimed exams, Section B attempt limits, single-choice, multi-correct (partial marking), and numerical keypad questions, question palette, mark-for-review, and Round 2 flags.
- **Review, Red/Green Feedback & Explanations** — Instant emerald/crimson option comparison, on-demand step-by-step derivations, and a **Mistake Autopsy Notebook** with root-cause tagging (`Silly Mistake`, `Concept Void`, `Question Trap`, `Time Panic`) and targeted re-tests.
- **Light & Dark Mode + Accessibility** — Persisted Royal Burgundy Dark & Warm Ivory Light themes (WCAG 2.1 AA contrast verified), `:focus-visible` keyboard rings, `44×44` minimum touch targets, semantic roles/labels, and responsive breakpoints from mobile (`375px`) to desktop.
- **Private Local Storage** — Saved tests, drafts, and theme preference stay on-device in `AsyncStorage`.

---

## Architecture

```text
Expo App (iOS / Android / Web)
  ├── src/screens/       Home, Capture, Processing, Review, Test, Result, Notebook, Library
  ├── src/components/    BrandLogo, MathText (KaTeX), QuestionEditor, ThemeToggle, AppHeader
  ├── src/theme.ts       Dark (Royal Burgundy) & Light (Warm Ivory) WCAG AA palettes
  └── src/services/      api.ts (SSE + polling), image.ts, scoring.ts, storage.ts
          │
          │  multipart/form-data  +  SSE progress stream
          ▼
Express Backend (backend/)
  ├── src/server.ts      Upload handling, PDF rasterization, answer-key matching, job events
  ├── src/parser.ts      Multi-provider vision fallback, cache isolation, retry & LaTeX cleanup
  └── src/schema.ts      Zod schemas & response normalization
```

---

## Quick Start

### Prerequisites
- **Node.js** `22.13+` (or `24.x`)
- **npm**
- Expo Go on a physical phone, an emulator/simulator, or a browser for web

### 1. Start the Backend (Parser Service)
```bash
cd backend
npm install
cp .env.example .env    # Windows PowerShell: copy .env.example .env
```

Edit `backend/.env`:
- **Try without an API key:** set `DEV_MOCK_PARSER=true`
- **Real parsing:** set `AI_PROVIDERS=openrouter,gemini` and add your keys strictly in `backend/.env` (never in the root `.env`). Example free OpenRouter chain:
  ```env
  OPENROUTER_API_KEY=your_key_here
  OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
  OPENROUTER_MODEL=openrouter/free
  OPENROUTER_FALLBACK_MODELS=nvidia/nemotron-3.5-super-vl:free,nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free,particle-ai/particle-1:free,google/gemma-4-26b-a4b-it:free,google/gemma-4-31b-it:free
  ```

Run the backend:
```bash
npm run dev
```

### 2. Start the Frontend (Expo App)
From the repository root:
```bash
npm install
cp .env.example .env    # Windows PowerShell: copy .env.example .env
```

Set `EXPO_PUBLIC_BACKEND_URL` in root `.env` (for a physical phone, use your computer's LAN IP instead of `localhost`, e.g., `http://192.168.1.20:8787`):
```env
EXPO_PUBLIC_BACKEND_URL=http://localhost:8787
EXPO_PUBLIC_USE_RN_FETCH=true
```

Launch the app:
```bash
npx expo start
# or directly:
npm run web
npm run android
npm run ios
```

> **Offline Demo:** **Benchmark Test** / **Try Benchmark Demo** runs locally from `src/data/sampleTest.ts` with no backend or API key required.

---

## Security Notes
- **Never** add LLM API keys to root `.env` or prefix them with `EXPO_PUBLIC_` — anything with `EXPO_PUBLIC_` is bundled into the client JavaScript.
- Keep all secret keys (`OPENROUTER_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`) strictly in `backend/.env` (already gitignored).

---

## Checks & Tests

```bash
# Frontend TypeScript check
npm run typecheck

# Backend build & regression tests
npm --prefix backend test
```

---

## License

MIT — see [LICENSE](LICENSE).

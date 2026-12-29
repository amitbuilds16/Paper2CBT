<div align="center">

# Paper2CBT

**Turn printed exam papers, phone photos, and PDFs into real timed computer-based tests.**

Built for students preparing for competitive exams like **JEE**, **NEET**, and **GATE** — scan or upload a paper, review the parsed questions with clean math formatting, practice under a real timer, and learn from every mistake.

<a href="https://paper2cbt.vercel.app/">
  <img src="docs/banner.svg" alt="Paper2CBT — Turn printed exam papers, phone photos, and PDFs into authentic CBT tests" width="100%" />
</a>

<br />

**[Try Live Demo →](https://paper2cbt.vercel.app/)** &nbsp;·&nbsp; No signup or API key needed (3 pre-loaded demo exams included)

[![Live Demo](https://img.shields.io/badge/Live_Demo-paper2cbt.vercel.app-C43D52?style=flat-square&logo=vercel&logoColor=white)](https://paper2cbt.vercel.app/)
![Expo](https://img.shields.io/badge/Expo-SDK_58-000020?style=flat-square&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Platforms](https://img.shields.io/badge/Platforms-Web_%7C_Android_%7C_iOS-A3283B?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-047857?style=flat-square)

</div>

---

## Preview

### Home — Dark & Light Mode
| Dark Mode | Light Mode |
| :---: | :---: |
| ![Home screen in dark mode](docs/screenshots/home-dark.jpg) | ![Home screen in light mode](docs/screenshots/home-light.jpg) |

### Review & Exam Setup
![Review paper and exam configuration screen](docs/screenshots/review-light.png)

### Live CBT Simulator
![Timed CBT test screen with question palette](docs/screenshots/test-light.png)

### Results & Performance Breakdown
| Light Mode | Dark Mode |
| :---: | :---: |
| ![Result screen in light mode](docs/screenshots/result-light.png) | ![Result screen in dark mode](docs/screenshots/result-dark.png) |

---

## What It Does

- **Scan or Upload Any Paper** — Take photos with your phone camera, pick gallery images, or upload a multi-page PDF.
- **Separate Answer Key Support** — Upload an answer key (photo/PDF) or paste it as text. Extra entries are safely ignored so every question matches its exact number.
- **Readable Math & Equations** — Automatically renders formulas, fractions, powers, and Statement / Assertion-Reason questions cleanly.
- **Real Exam Experience** — Choose your timer and marking preset (JEE, NEET, GATE, or Untimed Practice) with a live question palette, mark-for-review tags, and a numerical keypad.
- **Learn From Mistakes** — Get instant right/wrong color feedback, step-by-step explanations on demand, and a **Mistake Notebook** to re-test only the questions you missed.
- **Light & Dark Mode** — Switch anytime between **Royal Burgundy (Dark)** and **Warm Ivory (Light)** with high-contrast, accessible styling.
- **Private by Default** — Your saved tests, drafts, and theme choice stay right on your device.

---

## Quick Start

### 1. Run the Backend
```bash
cd backend
npm install
copy .env.example .env    # macOS/Linux: cp .env.example .env
```

Add your API key in `backend/.env` (or set `DEV_MOCK_PARSER=true` to test without one), then start it:
```bash
npm run dev
```

### 2. Run the App
From the project root:
```bash
npm install
copy .env.example .env    # macOS/Linux: cp .env.example .env
npx expo start
```

Press **`w`** for Web, or scan the QR code in **Expo Go** on your phone.  
*(When testing on a physical phone, set `EXPO_PUBLIC_BACKEND_URL` in root `.env` to your computer's Wi-Fi IP instead of `localhost`.)*

> **No API key yet?** Click **Benchmark Test** on the home screen to try a complete demo exam offline right away.

---

## Built With

- **Frontend:** Expo (React Native + Web), TypeScript, KaTeX, Lucide Icons
- **Backend:** Node.js, Express, Sharp, `pdf-to-img`, OpenRouter / Gemini vision models
- **Storage:** On-device `AsyncStorage`

---

## Security & License

- Keep API keys strictly inside `backend/.env` (already gitignored). Never place private keys inside root `.env` or any `EXPO_PUBLIC_` variable.
- Released under the [MIT License](LICENSE).

---

## Contributors

- **Amit Kumar** ([@amitbuilds16](https://github.com/amitbuilds16)) — Creator & Maintainer

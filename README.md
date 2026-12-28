# Lumen Textbook Helper

> **Understand. Remember. Master.**
> *Every concept, a brighter idea.*

**Lumen Textbook Helper** is a modern, responsive study companion that turns dense textbook paragraphs, PDFs, scanned book pages, and voice notes into structured study notes, memorable 4-line educational raps, interactive quizzes, flashcards, mind maps, visual labs, and guided Q&A — available in **English**, **বাংলা (Bengali)**, and **हिन्दी (Hindi)**.

---

## 📑 Table of Contents

- [About the Project](#-about-the-project)
- [Features](#-features)
- [Tech Stack](#%EF%B8%8F-tech-stack)
- [Project Screenshots](#-project-screenshots)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running Locally](#running-locally)
- [Deployment](#%EF%B8%8F-deployment)
  - [Deploying to Vercel](#deploying-to-vercel)
  - [Vercel Serverless Limits & Notes](#vercel-serverless-limits--notes)
- [Project Structure](#-project-structure)
  - [Key Backend Endpoints (`server.ts`)](#key-backend-endpoints-serverts)
- [How to Use](#-how-to-use)
- [Future Improvements](#%EF%B8%8F-future-improvements)
- [Contributing](#-contributing)
- [License](#-license)
- [Credits](#-credits)

---

## 💡 About the Project

Students often face long, text-heavy textbook chapters that are slow to read, hard to revise, and easy to forget before exams. Switching between separate apps for summaries, quizzes, diagrams, flashcards, subject-specific tools, and focus timers interrupts deep study.

**Lumen Textbook Helper** solves this by bringing the entire textbook revision workflow together inside a single burgundy, cream, and gold interface with a responsive sticky navigation bar (**Home**, **Dashboard**, **Study Notes**, **Visuals**, **My Progress**, and **Ask Lumen**):

- **Saves revision time** by condensing pasted text, uploaded PDFs, photographed pages, or spoken excerpts into clear summaries and 3-bullet cheat sheets.
- **Improves recall** through rhythmic 4-line educational raps (with read-aloud audio), story mode, interactive flashcards, mind maps, and targeted quizzes.
- **Deepens understanding** with dedicated **Subject Desks**, interactive **Visuals & Labs**, and **Ask Lumen** — a grounded study companion that answers questions directly from your selected textbook excerpts or across general academic subjects.
- **Tracks real progress** by combining study streaks, mastery rings, quiz accuracy trends, and a weakness heatmap inside **My Progress**.
- **Keeps you focused** with a collapsible, draggable **Study Timer**, customizable **Audio Settings**, and a **High-Contrast Dark Theme** for comfortable late-night study sessions.

---

## ✨ Features

### Core Study & Navigation

- 📝 **Study Notes & Chapter Studio**
  - Converts pasted paragraphs, uploaded PDFs, camera-captured textbook pages, or voice recordings into structured study sets.
  - Generates a chapter **Summary**, **3-bullet Cheat Sheet** with supporting diagrams, a **4-line Educational Rap** (with read-aloud TTS and regenerate controls), and a **3-question Memory Quiz**.
  - Automatic subject and topic classification across science, maths, coding, commerce, and humanities.
  - Dedicated **Study Notes** library view with saved chapters, search/open controls, and a sticky **Quick Scratch Notes** pad for reminders.
  - Exportable **PDF Revision Reports** and **Exam-Morning Revision Sheet (A4)** generated on demand via a lazy-loaded `jsPDF` chunk, with math/Greek/subscript symbol mapping and canvas-based **हिन्दी (Hindi)** & **বাংলা (Bengali)** script rendering.

- ✅ **Practice Quiz**
  - Interactive multiple-choice quizzes on every generated chapter with instant answer feedback, explanations, and retake support.
  - Tracks real quiz attempts to feed accuracy history and weakness detection inside **My Progress**.

- 🃏 **Flashcards & Recall Modes**
  - Interactive flip-card decks generated from your textbook chapters with spaced-repetition confidence ratings (*Hard*, *Medium*, *Easy*) and a smooth **3D perspective shadow flip** transition (with specular sheen and `prefers-reduced-motion` support).
  - **Mastery Breakdown Chart (`recharts`):** Toggleable **Donut** and **Bar** chart showing live *Mastered*, *Learning*, and *New* card counts and percentages with theme-aware tooltips.
  - **Due Today Queue** aggregating due cards across all saved chapters with collision-safe chapter+card tracking and a caught-up empty state.
  - **Hands-Free Auto Audio** mode that reads cards aloud automatically for passive revision.
  - One-click **Ask Lumen** deep-link on any flashcard to request deeper explanations.
  - **Story Mode** (60-second narrative walkthrough of a concept) and interactive **Mind Map** views inside the chapter workspace.

- ✨ **Ask Lumen (Study Companion)**
  - Dedicated chat workspace accessible from the top navigation bar (marked with a glowing golden sparkle chat icon) and as a slide-over drawer from the **Dashboard**.
  - **Textbook Mode** (answers grounded in your loaded PDFs, scans, or saved chapters with page references) and **General Mode** (all academic subjects).
  - Welcome screen with suggested starter cards (*Explain a concept*, *Clear a doubt*, *Give an example*, *Test my understanding*).
  - Supports **English**, **বাংলা**, and **हिन्दी** responses, **Markdown + KaTeX** math rendering, **voice input** transcription, **copy answer**, **follow-up suggestions**, and **multi-thread chat history**.

- 📊 **My Progress & Mistake Notebook**
  - Unified progress and weakness analytics view displaying **Study Streak**, **Saved Sets**, **Quizzes Taken**, **Cards Reviewed**, mastery **Progress Ring**, **Daily Challenge**, and revision recommendations.
  - Includes the merged **Weakness Detector** featuring a topic weakness heatmap, quiz accuracy trend, and targeted practice drill generation.
  - Filterable **Mistake Notebook** for reviewing missed questions and marking entries resolved — synced with the cloud.

- 📅 **Exam Planner & Study Pomodoro**
  - Track upcoming exams with countdowns, daily study-hour targets, and an auto-generated **Smart Daily Revision Checklist** synced across devices.
  - Built-in **Study Pomodoro Timer** (`25/5` and `50/10` presets) logging daily focus sessions to the cloud, with an optional **Chime / Muted** Web Audio completion cue (gentle harmonic tones on focus/break completion plus a preview chime when enabled).

- 🧭 **Dashboard & Subject Desks**
  - Central **Dashboard** hub containing clickable banner stats (linking directly to **My Progress** and **Study Notes**), **Quick-Access Tools**, and **Subject Desks**.
  - **Literature & Grammar Desk:** Literary passage analysis (figures of speech, line meanings, symbols), grammar solver, and writing lab.
  - **Humanities Desk (History & Geography):** Interactive timelines, cause-and-effect breakdowns, regional/monsoon geography analysis, and comparison tables.
  - **Commerce Desk:** Accountancy journal entries, economics metrics, and business problem-solving tools with relevant visual aids.
  - Includes a floating **Ask Lumen** launcher button over the **Dashboard**.

- ⚛️ **Visuals, Reference Lab & Interactive Labs**
  - Dedicated **Visuals** workspace accessible directly from the top navigation bar, spanning **all academic subjects** (with a strict server-side study-only guard that blocks vulgar or off-topic prompts).
  - **All-Subject Diagrams & Movable Graphs:** Plot and explore functions, Economics curves (*Supply & Demand*), Biology curves (*Enzyme Activity*), Maths (*Quadratic Roots*), and custom topic graphs on a **movable coordinate plane** with mouse/touch drag panning, scroll-wheel & pinch zoom, directional arrow controls, live coordinate probing, **Reset**, **Expand** (fullscreen modal), and crisp **PNG (`1620×948`)** downloads.
  - **Textbook Diagrams Studio:** Browse **23 handcrafted, labeled vector diagrams** across Biology, Geography (*Map of India* with compass rose & lat/lon ticks, coastline, relief, rivers & islands), Physics (interactive **Vernier Callipers**, **Convex Lens** ray diagram, **Concave Mirror** ray diagram, **Snell's Law & TIR** refraction lab, and **Ohm's Law Circuit** with parallel voltmeter — all with collinear ray clipping and live sliders), Chemistry, Maths, Economics & Commerce, History & Civics, Computer Science, and Literature.
    - Features **Hide Labels (Quiz)** mode, a **60-second Timed Diagram Labeling Challenge** with cloud-synced personal best scores, clickable part explanations, **drag/pan, zoom, arrow buttons, pinch/wheel zoom, fullscreen Expand**, and uncropped **PNG (`2400×1560`) & SVG** downloads.
    - **Custom Diagram Cloud Library:** Generate custom labeled study diagrams on any topic and keep up to **15** saved diagrams in **My Saved**, automatically merged and synced across devices with delete controls.
  - **Reference Lab:** Offline interactive **118-element Periodic Table** (search + category filters + shell/valency inspector) and **Formula Cheat Sheet** across Physics, Chemistry, Mathematics, Commerce & Econ, and Grammar — featuring:
    - **Fast Text-Filter Formula Search** always visible in the header (auto-switches from Periodic Table when searching), supporting keywords, formulas, ASCII symbol aliases (`delta` → `Δ`, `theta` → `θ`, `sqrt` → `√`, etc.), quick-insert symbol chips, `/` & `Cmd/Ctrl+K` focus shortcuts, `Esc`/clear button, live match counts, safe match highlighting, and a **smooth staggered fade-in transition**.
    - **Formula Bookmarking**, a **Saved** filter chip, tab count badge, copy-to-clipboard, and cross-device cloud sync.
  - **Calculators Lab:** Two built-in calculators — a **Scientific Calculator** (safe recursive-descent parser, DEG/RAD, 2nd inverse trig/logs/powers, factorials, memory, keyboard input, history tape) and a **Commercial Calculator** (desktop keypad with GST +/− at 5/12/18/28%, Mark-Up `MU`, Grand Total `GT`, paper tape, plus instant Simple/Compound Interest, Profit & Margin, Discount & GST, Loan/EMI, and SLM/WDV Depreciation tools).
  - **Maths & Calculus Lab**, **Chemical Reaction Lab** (balancing, atom checks, conditions), **Computer & Coding Lab** (error checking, theory, output tracing), and a subject-aware **Question Solver**.

- 📲 **Installable PWA & Offline Indicator**
  - Installable **Progressive Web App** powered by `vite-plugin-pwa` with custom maskable, `192×192`, `512×512`, and Apple touch icons (`public/pwa-*.png`, `public/apple-touch-icon.png`), plus Vite `manualChunks` bundle splitting for fast startup.
  - Includes an in-app **Install** button (`PWAInstallButton`) and a live connectivity banner (`OfflineIndicator`) when offline.

- 🌗 **High-Contrast Dark Theme (Late-Night Study Mode)**
  - One-click **Sun/Moon toggle** in the top navigation bar and mobile menu, plus a **Reading Theme** selector (*Light Parchment* / *High-Contrast Dark*) inside **My Profile**.
  - Built with Tailwind v4 `@custom-variant dark` and semantic obsidian/ivory/gold/rose-burgundy CSS tokens across all views — including the Periodic Table, formula search highlights, Flashcards `recharts` charts, Mind Map nodes, Progress Rings, Ask Lumen, and modals.
  - Keeps textbook SVG diagram canvases on glare-reduced warm plates for crisp diagram accuracy and preserves light paper backgrounds when printing or exporting PDFs.
  - Persists locally via `localStorage` (`lumen_theme_v1`) with an instant flash-free boot script in `index.html` and dynamic `<meta name="theme-color">` updates.

- 🔊 **Audio Settings Panel & Sound Cues**
  - Accessible via the header speaker button, mobile menu, and **My Profile** settings.
  - Customize **Master Mute & Volume**, switch between **4 Web Audio sound themes**, toggle and preview **Pomodoro Focus/Break cues**, **Distraction Buzz Alerts**, and **Quiz Success cues**, with automatic Firestore cloud sync when signed in.

- 👤 **My Profile**
  - Dedicated profile view allowing signed-in users to inspect their account details, edit their full name, switch **Reading Theme**, configure **Audio Settings**, view cloud sync status, or log out.

- 🔐 **Authentication & Cloud Sync** *(Firebase Auth & Firestore)*
  - Supports **Google Sign-In** backed by Firebase Authentication with owner-isolated Firestore security rules (`firestore.rules`).
  - Automatically merges local data with the cloud and syncs across devices: **Study Sets**, **Study Telemetry & Streaks**, **Ask Lumen Chat History**, **Quick Scratch Notes**, **Exam Planner & Pomodoro sessions**, **Audio Settings**, **Diagram Challenge best scores**, **Mistake Notebook resolved items**, **Reference Lab Formula Bookmarks**, and **Custom Diagrams Library** (up to 15 diagrams).
  - Works seamlessly offline with automatic `localStorage` fallback.

- ⏱️ **Study Timer (Floating Pomodoro Widget)**
  - Collapsible, draggable floating pill anchored in the bottom-right corner that clears the footer cleanly and adapts cleanly on narrow phones.
  - Supports **Focus**, **Short Break**, and **Long Break** modes with selectable presets (`15m`–`120m`), visual progress ring, sound alert toggle, auto-start option, and an optional **Strict Focus Alert** with configurable idle timeout.

- 🌐 **Multilingual Output & Accessibility**
  - Supports output in **English**, **বাংলা (Bengali)**, and **हिन्दी (Hindi)**.
  - Responsive across mobile, tablet, and desktop viewports (`lg:` header breakpoint with mobile navigation drawer), keyboard-friendly controls, accessible labels on icon-only buttons, and `prefers-reduced-motion` support.

- 🎬 **Interactive Book Intro**
  - Animated burgundy-and-gold hardcover book opening into the workspace with the motto *"Understand. Remember. Master."*, plus a **Skip intro** button and `Esc` key support.

---

## 🛠️ Tech Stack

| Layer | Technologies & Libraries |
| --- | --- |
| **Language** | TypeScript (`~7.0.2`), HTML5, CSS3 |
| **Frontend Framework** | React `19`, React DOM `19`, Vite `8` |
| **Styling, Charts & Icons** | Tailwind CSS `4` (`@tailwindcss/vite`, `@custom-variant dark`), Autoprefixer, `recharts`, Lucide React |
| **Markdown & Math Rendering** | `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, KaTeX |
| **PDF Export & PWA** | `jspdf`, `vite-plugin-pwa ^2.0.0` (installable web app, service worker & manifest) |
| **Backend & API** | Express `4`, `tsx` (dev runner), `dotenv`, Vercel Serverless Functions (`api/index.ts`) |
| **External API SDK** | `@google/genai` (server-side calls routed through `/api/*`) |
| **Client Persistence & Sync** | Firebase Auth (Google Sign-In) & Cloud Firestore (`firestore.rules`) with offline `localStorage` fallback (study sets, telemetry, chats, scratchpad, exam planner, audio settings, diagram scores, resolved mistakes, formula bookmarks, custom diagrams, and local reading theme preference) |
| **Deployment** | Vercel (`vercel.json` configuration, static SPA + serverless `/api/*` routing) |

---

## 📸 Project Screenshots

Add your actual screenshots inside a `docs/screenshots/` folder and update the paths below:

| View | Preview |
| --- | --- |
| **Home & Hero Section** | `![Home & Hero Section](docs/screenshots/home-hero.png)` *(placeholder)* |
| **Dashboard & Subject Desks** | `![Dashboard & Subject Desks](docs/screenshots/dashboard.png)` *(placeholder)* |
| **Study Notes & Generated Kit** | `![Study Notes](docs/screenshots/study-notes.png)` *(placeholder)* |
| **Visuals & Interactive Labs** | `![Visuals & Labs](docs/screenshots/visual-labs.png)` *(placeholder)* |
| **My Progress & Weakness Heatmap** | `![My Progress](docs/screenshots/my-progress.png)` *(placeholder)* |
| **Ask Lumen Study Companion** | `![Ask Lumen](docs/screenshots/ask-lumen.png)` *(placeholder)* |
| **Mobile Responsive View & Study Timer** | `![Mobile View](docs/screenshots/mobile-view.png)` *(placeholder)* |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** `18+` (LTS recommended)
- **npm** (bundled with Node.js) or **Bun** (lockfile `bun.lock` is included)
- A **Google Gemini API key** for server-side study generation and Ask Lumen endpoints

### Installation

1. Clone the repository (or extract the project folder) and move into it:

   ```bash
   git clone <YOUR_REPOSITORY_URL>
   cd <PROJECT_FOLDER>
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

### Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Open `.env` and fill in your values (never commit `.env` to Git):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side API key used by `/api/*` routes via `@google/genai`. |
| `APP_URL` | Optional | Public URL where the app is hosted (for self-referential links, callbacks, and API endpoints). |

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

### Running Locally

Start the full-stack development server (Express API + Vite middleware on port `3000`):

```bash
npm run dev
```

Useful scripts from `package.json`:

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Express + Vite dev server via `tsx server.ts` |
| `npm run build` | Builds the production frontend bundle into `dist/` via `vite build` |
| `npm run start` | Runs the production Node entry (`node server.ts`) |
| `npm run preview` | Previews the built Vite bundle locally |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Removes `dist/` and `server.js` |

You can verify the backend health endpoint locally at:

```text
http://localhost:3000/api/health
```

To lint the scaffolded Firestore security rules locally:

```bash
npx eslint firestore.rules
```

---

## ☁️ Deployment

### Deploying to Vercel

1. Extract `lumen-textbook-ai-vercel.zip` and push it to a Git repository (GitHub / GitLab / Bitbucket), or run `npx vercel` inside the extracted folder.
2. Vercel will automatically detect `vercel.json`:
   - **Framework:** `vite`
   - **Build Command:** `npm run build` (`vite build`)
   - **Output Directory:** `dist`
   - **Serverless API Entry:** `api/index.ts` (routes all `/api/*` endpoints via rewrites)
3. In your Vercel project dashboard, go to **Settings → Environment Variables** and add:
   - `GEMINI_API_KEY` = your Google Gemini API key
4. Redeploy (or run `npx vercel --prod`) and visit `/api/health` to verify `ok: true` and `hasGeminiKey: true`.

### Vercel Serverless Limits & Notes

- Vercel Serverless Functions enforce a **4.5 MB** request body limit on HTTP payloads (for PDF, photo, and voice uploads). Keep uploaded PDFs, images, and audio clips under ~4 MB when hosted on Vercel.
- Serverless function timeout is configured to **`60` seconds** in `vercel.json` (`functions.api/index.ts.maxDuration`) for generation endpoints.
- All non-API routes rewrite to `/index.html` to support client-side SPA routing.

---

## 📂 Project Structure

```text
.
├── api/
│   └── index.ts                    # Vercel serverless API entry point (/api/*)
├── public/
│   ├── assets/                     # Static uploaded/referenced media assets
│   ├── apple-touch-icon.png        # iOS home-screen icon
│   ├── favicon.ico
│   ├── pwa-192x192.png             # PWA launcher icon (192x192)
│   ├── pwa-512x512.png             # PWA launcher icon (512x512)
│   └── pwa-maskable-512x512.png    # Android adaptive maskable PWA icon
├── src/
│   ├── assets/
│   │   └── images/                 # Bundled hero notebook imagery
│   ├── components/
│   │   ├── AmbientShapesBackground.tsx
│   │   ├── AnalogClockSetter.tsx
│   │   ├── AppErrorBoundary.tsx
│   │   ├── AudioSettingsPanel.tsx  # Audio cue themes, volume, mute & preview panel/modal
│   │   ├── AuthModal.tsx           # Google Sign-In & auth modal
│   │   ├── CalculatorsLab.tsx      # Scientific & Commercial calculators lab
│   │   ├── CameraModal.tsx         # Camera scan capture for textbook pages
│   │   ├── CheatSheetCard.tsx
│   │   ├── ChemicalReactionLab.tsx
│   │   ├── CommerceDeskView.tsx
│   │   ├── ComputerCodingLab.tsx
│   │   ├── DashboardHub.tsx        # Dashboard hub, quick-access tools & Subject Desks
│   │   ├── DiagramRenderer.tsx
│   │   ├── ExamPlannerView.tsx     # Exam countdowns, daily checklist & Pomodoro w/ chime
│   │   ├── ExactDiagramCanvas.tsx
│   │   ├── FlashcardsView.tsx      # 3D flip cards, Recharts mastery chart, Due-Today & Auto Audio
│   │   ├── FocusAngryAlert.tsx
│   │   ├── GrammarSolverPanel.tsx
│   │   ├── GuardNoticeBanner.tsx
│   │   ├── HeroSection.tsx
│   │   ├── HumanitiesDeskView.tsx  # History & Geography desk
│   │   ├── InputWorkbench.tsx      # Text, PDF, camera & voice input
│   │   ├── InteractiveTimeline.tsx
│   │   ├── LibraryView.tsx         # Study Notes library
│   │   ├── LiteratureView.tsx
│   │   ├── LumenAssistantPanel.tsx # Ask Lumen companion (page & drawer)
│   │   ├── LumenIntro.tsx          # Animated hardcover book intro
│   │   ├── MarkdownMath.tsx        # Markdown + KaTeX math renderer
│   │   ├── MathsCalculusLab.tsx
│   │   ├── MediaInputToolbar.tsx
│   │   ├── MindMapView.tsx
│   │   ├── OfflineIndicator.tsx    # Live offline connectivity indicator
│   │   ├── PWAInstallButton.tsx    # In-app PWA install trigger
│   │   ├── PomodoroWidget.tsx      # Floating draggable Study Timer
│   │   ├── ProfileView.tsx         # My Profile view
│   │   ├── QuestionSolverSection.tsx
│   │   ├── QuickNotesPad.tsx       # Sticky quick scratch notes pad
│   │   ├── QuizSection.tsx
│   │   ├── RapCard.tsx
│   │   ├── ReferenceLab.tsx        # Periodic Table (118) & bookmarked Formula Sheet
│   │   ├── SavedDrawer.tsx
│   │   ├── ScienceVisualCanvas.tsx
│   │   ├── ScientificGraphCanvas.tsx # Movable/zoomable coordinate graph canvas
│   │   ├── StoryModeView.tsx
│   │   ├── StudySkeleton.tsx
│   │   ├── SummaryCard.tsx
│   │   ├── TextbookDiagramStudio.tsx # 23 labeled diagrams, challenge & custom cloud library
│   │   ├── TopHeader.tsx           # Responsive sticky navigation bar
│   │   ├── VisualLabView.tsx
│   │   ├── VisualsWorkspaceView.tsx # Visuals, Diagrams, Reference, Calculators & Labs
│   │   ├── WeaknessDetectorView.tsx # My Progress, Heatmap & Mistake Notebook
│   │   └── WritingLabPanel.tsx
│   ├── data/
│   │   └── samples.ts              # Sample textbook paragraphs & subject helpers
│   ├── lib/
│   │   ├── audioCues.ts            # Web Audio cue synthesizer, themes & pub/sub settings hook
│   │   ├── cloudSync.ts            # Firestore cloud sync (sets, planner, audio, bookmarks, diagrams, scores)
│   │   ├── firebase.ts             # Firebase client init & error handler
│   │   ├── pdfExport.ts            # Lazy-loaded jsPDF reports & Indic/math revision sheet exporter
│   │   ├── speech.ts               # Fetch backoff, JSON parsing & speech helpers
│   │   ├── storage.ts              # Offline localStorage persistence helpers
│   │   ├── theme.ts                # High-contrast dark/light theme manager & React hook
│   │   └── validation.ts
│   ├── types/
│   │   └── study.ts                # Shared TypeScript types & language configs
│   ├── App.tsx                     # Root application & view routing
│   ├── index.css                   # Tailwind v4 theme, animations & KaTeX styles
│   └── main.tsx                    # React entry point
├── .env.example                    # Environment variable template (no secrets)
├── .gitignore
├── eslint.config.js                # ESLint config for Firestore security rules
├── firebase-applet-config.json     # Provisioned Firebase client config (scaffolded)
├── firebase-blueprint.json         # Firestore schema intermediate representation
├── firestore.rules                 # Hardened Firestore security rules
├── firestore.rules.test.ts         # Dirty Dozen security rules test spec
├── index.html
├── metadata.json
├── package.json
├── security_spec.md                # Security invariants & adversarial payload spec
├── server.ts                       # Express API server & Vite dev middleware
├── tsconfig.json
├── vercel.json                     # Vercel build, timeout & rewrite config
└── vite.config.ts
```

### Key Backend Endpoints (`server.ts`)

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Health check returning server status and key presence |
| `POST /api/extract` | Extracts textbook text from uploaded PDFs or images |
| `POST /api/transcribe` | Transcribes recorded voice input |
| `POST /api/tts` | Generates read-aloud audio for educational raps |
| `POST /api/generate` | Generates summary, cheat sheet, rap, quiz, and classification |
| `POST /api/regenerate/rap` · `/api/regenerate/notes` | Regenerates rap lines or cheat sheet bullets |
| `POST /api/story` · `/api/flashcards` · `/api/mindmap` | Generates Story Mode, Flashcards, and Mind Maps |
| `POST /api/weakness-practice` | Builds targeted practice questions from weak topics |
| `POST /api/assistant` | Powers **Ask Lumen** in Textbook Mode and General Mode |
| `POST /api/visual-lab` · `/api/diagram-graph` · `/api/textbook-diagram` · `/api/solve-question` | Visual labs, all-subject graph specs, labeled vector textbook diagrams (with study-only safety guard), and subject-aware question solving |
| `POST /api/literature` · `/api/grammar-solve` · `/api/writing-lab` | Literature, grammar, and writing desk endpoints |
| `POST /api/history-geo` · `/api/commerce-solve` | Humanities and Commerce desk endpoints |
| `POST /api/chemical-reaction` · `/api/code-lab` · `/api/maths-solve` | Chemistry, Coding, and Maths lab endpoints |

---

## 📖 How to Use

1. **Enter Lumen** — Click the hardcover book on the intro screen (or press **Skip intro** / `Esc`).
2. **Add Textbook Content** — On **Home**, paste a paragraph, load a sample, upload a PDF, scan a page with your camera, or record your voice. Choose your output language (**English**, **বাংলা**, or **हिन्दी**) and generate your study set.
3. **Revise With Multiple Modes** — Inside the generated chapter workspace, switch between **Overview & Rap**, **Story Mode**, **Visual Lab**, **Flashcards**, **Mind Map**, **Literature & Grammar**, and **Weakness Check**. Export a **PDF Report** anytime.
4. **Explore Dashboard & Subject Desks** — Open **Dashboard** to access quick-launch tools and jump into the **Literature & Grammar**, **Humanities (History & Geography)**, and **Commerce** desks.
5. **Run Interactive Labs, Diagrams, Reference & Calculators** — Open **Visuals** from the top bar for movable/zoomable **Diagrams & Graphs** (drag, scroll/pinch, arrow buttons, **Expand** fullscreen, **PNG** download), **Textbook Diagrams** (23 handcrafted diagrams including interactive optics & circuit labs, 60s timed labeling challenge, and a cloud-synced **My Saved** custom diagram library with SVG/PNG export), **Reference Lab** (118-element Periodic Table + searchable Formula Sheet with cloud-synced **Saved** bookmarks), **Calculators** (**Scientific** + **Commercial** with GST, EMI, SI/CI & depreciation), the **Maths & Calculus Lab**, **Chemical Reaction Lab**, **Computer & Coding Lab**, and the guided **Question Solver**.
6. **Plan Exams & Track Progress** — Visit **My Progress** to monitor your study streak, mastery ring, daily challenge, quiz accuracy trend, weakness heatmap, and filterable **Mistake Notebook**. Open **Exam Planner** to track exam dates, check off your daily revision checklist, and run focused study blocks with the built-in **Pomodoro Timer** and optional completion chime.
7. **Ask Lumen** — Click **Ask Lumen** in the top bar (look for the glowing golden sparkle icon) to ask doubts in **Textbook Mode** (grounded in your chapter) or **General Mode** (any subject).
8. **Sync, Customize & Stay Focused** — Toggle **High-Contrast Dark Theme** (Sun/Moon icon in the header, mobile menu, or **My Profile**) for late-night reading and customize **Audio Settings** (sound themes, volume, mute) from the header speaker icon or **My Profile**. Sign in with Google to sync notes, audio preferences, bookmarks, custom diagrams, exam plans, and scores across devices. Install Lumen via the **Install** button, review **Due Today** flashcards with **Auto Audio** and the live mastery chart, use the collapsible **Study Timer** pill, and jot reminders in **Quick Scratch Notes**.

---

## 🗺️ Future Improvements

The following features are planned for future iterations:

- Background sync and richer offline chapter generation workflows beyond the current installable PWA shell
- Collaborative study rooms and shareable revision sheets
- Additional handcrafted textbook diagrams and interactive exercises across more school curricula
- Cross-device cloud sync for the Reading Theme preference

---

## 🤝 Contributing

Contributions, bug reports, and suggestions are welcome!

1. Fork the repository.
2. Create a feature branch:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. Make your changes and verify both type-checking and the production build:
   ```bash
   npm run lint
   npm run build
   ```
4. Commit your changes with a clear message:
   ```bash
   git commit -m "Describe your change clearly"
   ```
5. Push your branch and open a **Pull Request**:
   ```bash
   git push origin feature/your-feature-name
   ```

Please avoid committing `.env` files, API keys, or personal credentials.

---

## 📄 License

No `LICENSE` file is currently included in this repository. All rights remain reserved by the project author(s) unless a license is added later.

---

## 🙌 Credits

- **Creator & Maintainer:** Project Team — **Lumen Textbook Helper** (`royshreyam09@gmail.com`)
- **Contributors:** Add contributor names and GitHub handles here as the project grows.
- **Open-Source Libraries:** Built with React, Vite, `vite-plugin-pwa`, Tailwind CSS, Recharts, Express, Lucide React, KaTeX, `react-markdown`, `jsPDF`, Firebase, and `@google/genai`.

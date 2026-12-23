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
- [How to Use](#-how-to-use)
- [Future Improvements](#%EF%B8%8F-future-improvements)
- [Contributing](#-contributing)
- [License](#-license)
- [Credits](#-credits)

---

## 💡 About the Project

Students often face long, text-heavy textbook chapters that are slow to read, hard to revise, and easy to forget before exams. Switching between separate apps for summaries, quizzes, diagrams, flashcards, and focus timers interrupts deep study.

**Lumen Textbook Helper** solves this by uniting the entire textbook revision workflow inside a single, burgundy-cream-and-gold interface built around a clean sticky top navigation bar (with a responsive mobile menu):

- **Saves revision time** by condensing pasted text, uploaded PDFs, photographed pages, or spoken excerpts into clear summaries and 3-bullet cheat sheets.
- **Improves recall** through rhythmic 4-line educational raps (with read-aloud audio), story mode, interactive flashcards, mind maps, and targeted quizzes.
- **Deepens understanding** with dedicated **Subject Desks**, interactive **Visuals & Labs**, and **Ask Lumen** — a grounded study companion that answers questions directly from your selected textbook excerpts or across general academic subjects.
- **Keeps you focused** with a collapsible, draggable **Study Timer** featuring focus presets and distraction alerts.

---

## ✨ Features

### Core Study & Navigation

- 📝 **Study Notes & Chapter Studio**
  - Converts pasted paragraphs, uploaded PDFs, camera-captured textbook pages, or voice recordings into structured study sets.
  - Generates a chapter **Summary**, **3-bullet Cheat Sheet** with supporting diagrams, a **4-line Educational Rap** (with read-aloud TTS and regenerate controls), and a **3-question Memory Quiz**.
  - Automatic subject and topic classification across science, maths, coding, commerce, and humanities.
  - Built-in **Study Notes Library** with saved chapters, quick access, and a sticky **Quick Notes Pad** for jotting down reminders.
  - Exportable **PDF Revision Reports** generated directly in the browser via `jsPDF`.

- ✅ **Practice Quiz & Weakness Detector**
  - Interactive multiple-choice quizzes on every generated chapter with instant feedback and retake support.
  - Dedicated **Weakness Detector** analyzing quiz performance across saved study sets to surface weak topics and generate targeted practice sets.

- 🃏 **Flashcards & Recall Modes**
  - Interactive flip-card decks generated from your textbook chapters with confidence rating support.
  - One-click **Ask Lumen** deep-link on any flashcard to request deeper explanations.
  - **Story Mode** (narrative walkthrough of a concept) and **Mind Map** views for visual and story-based revision.

- ✨ **Ask Lumen (Study Companion)**
  - Dedicated chat workspace accessible from the top navigation bar (marked with a glowing golden sparkle chat icon) and as a slide-over drawer from the progress hub.
  - **Textbook Mode** (answers grounded in your loaded PDFs, scans, or saved chapters with page references) and **General Mode** (all academic subjects).
  - Welcome screen with suggested starter cards (*Explain a concept*, *Clear a doubt*, *Give an example*, *Test my understanding*).
  - Supports **English**, **বাংলা**, and **हिन्दी** responses, **Markdown + KaTeX** math rendering, **voice input** transcription, **copy answer**, **follow-up suggestions**, and **multi-thread chat history**.

- 📊 **My Progress**
  - Central progress hub displaying saved study sets, quick links to resume study tools, and entry points into Subject Desks.
  - Includes a floating button to launch the **Ask Lumen** drawer right over your workspace.

- 👤 **My Profile**
  - Dedicated profile view allowing signed-in users to inspect and edit their name and account details or log out.

- 🔐 **User Authentication** *(local browser session)*
  - Login and Sign-Up modal with full name, email, password, confirm password, show/hide password toggle, validation messages, and a forgot-password UI flow.
  - **Important note:** User accounts and profiles are currently persisted locally in the browser via `localStorage` (`lumen_user_profile_v1`). No remote authentication server, database, or email-based password recovery backend is wired up yet.

- ⏱️ **Study Timer (Pomodoro Widget)**
  - Collapsible, draggable floating pill anchored in the bottom-right corner that snaps cleanly back to place.
  - Supports **Focus**, **Short Break**, and **Long Break** modes with selectable presets (`15m`–`120m`), visual progress ring, sound alert toggle, auto-start option, and an optional **Strict Focus Alert** with configurable idle timeout.

- 🧭 **Subject Desks & Visuals & Interactive Labs**
  - **Literature & Grammar Desk:** Literary passage analysis, grammar solver, and writing lab.
  - **Humanities Desk (History & Geography):** Interactive timelines, regional/monsoon geography analysis, and climograph visuals.
  - **Commerce Desk:** Accounts, economics, and business problem-solving tools with relevant visual aids.
  - **Visuals & Interactive Labs:** Exact coordinate and continuity graphs, **Maths & Calculus Lab**, **Chemical Reaction Lab**, **Computer & Coding Lab**, scientific diagrams, and a subject-aware **Question Solver**.

- 🌐 **Multilingual Output & Accessibility**
  - Supports output in **English**, **বাংলা (Bengali)**, and **हिन्दी (Hindi)**.
  - Responsive across mobile, tablet, and desktop viewports with keyboard-friendly controls, accessible labels on icon-only buttons, and `prefers-reduced-motion` support.

- 🎬 **Interactive Book Intro**
  - Animated burgundy-and-gold hardcover book opening into the workspace, with a **Skip intro** button and Escape key support.

---

## 🛠️ Tech Stack

| Layer | Technologies & Libraries |
| --- | --- |
| **Language** | TypeScript (`~7.0.2`), HTML5, CSS3 |
| **Frontend Framework** | React `19`, React DOM `19`, Vite `8` |
| **Styling & Icons** | Tailwind CSS `4` (`@tailwindcss/vite`), Autoprefixer, Lucide React |
| **Markdown & Math Rendering** | `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, KaTeX |
| **PDF Export** | `jspdf` |
| **Backend & API** | Express `4`, `tsx` (dev runner), `dotenv`, Vercel Serverless Functions (`api/index.ts`) |
| **External API SDK** | `@google/genai` (server-side calls routed through `/api/*`) |
| **Client Persistence** | Browser `localStorage` (saved study sets, chat sessions, quick notes, timer state, local user profile) |
| **Deployment** | Vercel (`vercel.json` configuration, static SPA + serverless `/api/*` routing) |

---

## 📸 Project Screenshots

Add your actual screenshots inside a `docs/screenshots/` folder and update the paths below:

| View | Preview |
| --- | --- |
| **Home & Hero Section** | `![Home & Hero Section](docs/screenshots/home-hero.png)` *(placeholder)* |
| **Study Notes & Generated Kit** | `![Study Notes](docs/screenshots/study-notes.png)` *(placeholder)* |
| **Ask Lumen Study Companion** | `![Ask Lumen](docs/screenshots/ask-lumen.png)` *(placeholder)* |
| **Visuals & Interactive Labs** | `![Visuals & Labs](docs/screenshots/visual-labs.png)` *(placeholder)* |
| **Subject Desks (Literature / Humanities / Commerce)** | `![Subject Desks](docs/screenshots/subject-desks.png)` *(placeholder)* |
| **My Progress & Study Timer** | `![My Progress](docs/screenshots/my-progress.png)` *(placeholder)* |
| **Mobile Responsive View** | `![Mobile View](docs/screenshots/mobile-view.png)` *(placeholder)* |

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
| `APP_URL` | Optional | Public URL where the app is hosted (for self-referential links/API endpoints). |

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
│   └── favicon.ico
├── src/
│   ├── assets/
│   │   └── images/                 # Bundled hero notebook imagery
│   ├── components/
│   │   ├── AmbientShapesBackground.tsx
│   │   ├── AnalogClockSetter.tsx
│   │   ├── AppErrorBoundary.tsx
│   │   ├── AppSidebar.tsx          # Legacy component kept in repo (not active in layout)
│   │   ├── AuthModal.tsx           # Login / Sign Up / Forgot Password modal (localStorage)
│   │   ├── CameraModal.tsx         # Camera scan capture for textbook pages
│   │   ├── CheatSheetCard.tsx
│   │   ├── ChemicalReactionLab.tsx
│   │   ├── CommerceDeskView.tsx
│   │   ├── ComputerCodingLab.tsx
│   │   ├── DashboardHub.tsx        # My Progress hub & Subject Desks entry
│   │   ├── DiagramRenderer.tsx
│   │   ├── ExactDiagramCanvas.tsx
│   │   ├── FlashcardsView.tsx
│   │   ├── FocusAngryAlert.tsx
│   │   ├── GrammarSolverPanel.tsx
│   │   ├── GuardNoticeBanner.tsx
│   │   ├── Header.tsx              # Legacy header component kept in repo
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
│   │   ├── PomodoroWidget.tsx      # Floating draggable Study Timer
│   │   ├── ProfileView.tsx         # My Profile view
│   │   ├── QuestionSolverSection.tsx
│   │   ├── QuickNotesPad.tsx       # Sticky quick notes pad
│   │   ├── QuizSection.tsx
│   │   ├── RapCard.tsx
│   │   ├── SavedDrawer.tsx
│   │   ├── ScienceVisualCanvas.tsx
│   │   ├── ScientificGraphCanvas.tsx
│   │   ├── StoryModeView.tsx
│   │   ├── StudySkeleton.tsx
│   │   ├── SummaryCard.tsx
│   │   ├── TopHeader.tsx           # Responsive sticky top navigation bar
│   │   ├── VisualLabView.tsx
│   │   ├── VisualsWorkspaceView.tsx
│   │   ├── WeaknessDetectorView.tsx
│   │   └── WritingLabPanel.tsx
│   ├── data/
│   │   └── samples.ts              # Sample textbook paragraphs & subject helpers
│   ├── lib/
│   │   ├── pdfExport.ts            # jsPDF revision sheet exporter
│   │   ├── speech.ts               # Fetch backoff, JSON parsing & speech helpers
│   │   ├── storage.ts              # localStorage persistence helpers
│   │   └── validation.ts
│   ├── types/
│   │   └── study.ts                # Shared TypeScript types & language configs
│   ├── App.tsx                     # Root application & view routing
│   ├── index.css                   # Tailwind v4 theme, animations & KaTeX styles
│   └── main.tsx                    # React entry point
├── .env.example                    # Environment variable template (no secrets)
├── .gitignore
├── index.html
├── metadata.json
├── package.json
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
| `POST /api/visual-lab` · `/api/diagram-graph` · `/api/solve-question` | Visual labs, graph specs, and subject-aware question solving |
| `POST /api/literature` · `/api/grammar-solve` · `/api/writing-lab` | Literature, grammar, and writing desk endpoints |
| `POST /api/history-geo` · `/api/commerce-solve` | Humanities and Commerce desk endpoints |
| `POST /api/chemical-reaction` · `/api/code-lab` · `/api/maths-solve` | Chemistry, Coding, and Maths lab endpoints |

---

## 📖 How to Use

1. **Enter Lumen** — Click the hardcover book on the intro screen (or press **Skip intro** / `Esc`).
2. **Add Textbook Content** — On **Home**, paste a paragraph, load a sample, upload a PDF, scan a page with your camera, or record your voice. Choose your output language (**English**, **বাংলা**, or **हिन्दी**) and generate your study set.
3. **Revise With Multiple Modes** — Switch between **Overview & Rap**, **Story Mode**, **Visual Lab**, **Flashcards**, **Mind Map**, **Literature & Grammar**, and **Weakness Check** inside the study workspace. Export a **PDF Report** anytime.
4. **Ask Lumen** — Click **Ask Lumen** in the top bar (look for the glowing golden sparkle icon) to ask doubts in **Textbook Mode** (grounded in your chapter) or **General Mode** (any subject).
5. **Explore Subject Desks & Labs** — Open **My Progress** to launch the Literature, History, Geography, and Commerce desks, or jump straight into interactive labs from the navbar.
6. **Stay Focused** — Use the collapsible **Study Timer** pill in the bottom-right corner to run timed focus sessions and breaks. Drag it anywhere if you want it out of the way.
7. **Save & Review** — Access bookmarked sets from **Saved** or **Study Notes**, jot down reminders in the **Quick Notes Pad**, and track your progress on **My Progress**.

---

## 🗺️ Future Improvements

The following features are **not yet implemented** and are planned for future iterations:

- Real backend user authentication with password hashing and email-based password recovery
- Cloud database synchronization for cross-device study history, flashcards, and progress
- Dedicated top-level standalone views separating Flashcards and Visual Labs directly in the header
- Offline-first Progressive Web App (PWA) caching for saved study notes
- Collaborative study rooms and shareable revision sheets
- Expanded diagram presets and interactive exercises across additional school curricula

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
- **Open-Source Libraries:** Built with React, Vite, Tailwind CSS, Express, Lucide React, KaTeX, `react-markdown`, `jsPDF`, and `@google/genai`.

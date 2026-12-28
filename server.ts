import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

type OptionKey = 'A' | 'B' | 'C' | 'D';
type OutputLanguage = 'en' | 'bn' | 'hi';
type DiagramKind = 'flow' | 'cycle' | 'curve' | 'compare' | 'timeline' | 'equation' | 'science';
type CurveShape =
  | 'down'
  | 'up'
  | 'peak'
  | 's_curve'
  | 'parabola'
  | 'sine'
  | 'decay'
  | 'equilibrium';
type ScienceSimulationKind =
  | 'projectile'
  | 'inclined_projectile'
  | 'wave'
  | 'optics'
  | 'circuit'
  | 'forces'
  | 'photosynthesis'
  | 'cell_division'
  | 'dna'
  | 'neuron'
  | 'heart'
  | 'tectonics'
  | 'water_cycle'
  | 'atmosphere'
  | 'reaction_energy'
  | 'bohr_atom'
  | 'supply_demand'
  | 'timeline';

interface DiagramItemPayload {
  label: string;
  detail?: string;
  year?: string;
}

interface DiagramSpecPayload {
  kind: DiagramKind;
  title: string;
  caption?: string;
  xAxis?: string;
  yAxis?: string;
  curveShape?: CurveShape;
  scienceKind?: ScienceSimulationKind;
  items: DiagramItemPayload[];
}

interface QuizQuestionPayload {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctOption: OptionKey;
  explanation: string;
  concept?: string;
}

interface FullStudyPayload {
  subject: string;
  topic: string;
  language: OutputLanguage;
  summary: string;
  rapLines: [string, string, string, string];
  rapDiagram: DiagramSpecPayload | null;
  cheatSheet: [string, string, string];
  cheatSheetDiagrams: (DiagramSpecPayload | null)[];
  quiz: [QuizQuestionPayload, QuizQuestionPayload, QuizQuestionPayload];
}

type StoryVisualTheme =
  | 'laboratory'
  | 'cosmos'
  | 'botany'
  | 'history'
  | 'commerce'
  | 'mechanics'
  | 'computing'
  | 'library';

const VALID_STORY_THEMES: StoryVisualTheme[] = [
  'laboratory',
  'cosmos',
  'botany',
  'history',
  'commerce',
  'mechanics',
  'computing',
  'library',
];

type MindMapCategory =
  | 'core'
  | 'burgundy'
  | 'navy'
  | 'gold'
  | 'emerald'
  | 'cobalt'
  | 'amber';

const VALID_MINDMAP_CATEGORIES: MindMapCategory[] = [
  'core',
  'burgundy',
  'navy',
  'gold',
  'emerald',
  'cobalt',
  'amber',
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliFlag(name: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === `--${name}` && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return undefined;
}

const PORT = Number(getCliFlag('port') || process.env.PORT || 3000);
const HOST = getCliFlag('host') || '0.0.0.0';
const MODEL_NAME = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-helium';
const MODEL_CHAIN = [MODEL_NAME, FALLBACK_MODEL];
const modelCooldownUntil = new Map<string, number>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableQuotaError(error: unknown): { retryable: boolean; cooldownMs: number } {
  const err = error as { status?: number; statusCode?: number; message?: string };
  const status = err?.status || err?.statusCode || 0;
  const msg = String(err?.message || '');
  if (/per day|free tier|limit:\s*0|please retry in \d+h/i.test(msg)) {
    return { retryable: false, cooldownMs: 30 * 60 * 1000 };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|rate limit|rate exceeded|too many requests|quota/i.test(msg)) {
    return { retryable: true, cooldownMs: 45 * 1000 };
  }
  if (status === 503 || status === 502 || status === 504 || /high demand|overloaded|unavailable|temporarily/i.test(msg)) {
    return { retryable: true, cooldownMs: 30 * 1000 };
  }
  return { retryable: false, cooldownMs: 0 };
}

async function callGeminiWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries = 1
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (err) {
      const retryInfo = isRetryableQuotaError(err);
      if (!retryInfo.retryable || attempt >= maxRetries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      const delayMs = 600 * Math.pow(2, attempt) + jitter;
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

function getOrderedModels(preferredModel?: string): string[] {
  const base = preferredModel
    ? [preferredModel, ...MODEL_CHAIN.filter((m) => m !== preferredModel)]
    : MODEL_CHAIN;
  const now = Date.now();
  const ready = base.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  return ready.length > 0 ? ready : base;
}

function hasExpectedScript(text: string, language: OutputLanguage): boolean {
  if (language === 'en') return true;
  const range = language === 'bn' ? /[\u0980-\u09FF]/g : /[\u0900-\u097F]/g;
  return scriptRatio(text, range) >= 0.45;
}

const MIN_CHARS = 50;
const MAX_CHARS = 6000;
const MIN_WORDS = 10;
const VALID_OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const VALID_LANGUAGES: OutputLanguage[] = ['en', 'bn', 'hi'];
const VALID_DIAGRAM_KINDS: DiagramKind[] = [
  'flow',
  'cycle',
  'curve',
  'compare',
  'timeline',
  'equation',
  'science',
];
const VALID_CURVE_SHAPES: CurveShape[] = [
  'down',
  'up',
  'peak',
  's_curve',
  'parabola',
  'sine',
  'decay',
  'equilibrium',
];
const VALID_SCIENCE_KINDS: ScienceSimulationKind[] = [
  'projectile',
  'inclined_projectile',
  'wave',
  'optics',
  'circuit',
  'forces',
  'photosynthesis',
  'cell_division',
  'dna',
  'neuron',
  'heart',
  'tectonics',
  'water_cycle',
  'atmosphere',
  'reaction_energy',
  'bohr_atom',
  'supply_demand',
  'timeline',
];
const ALLOWED_PDF_MIMES = ['application/pdf'];
const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const LANGUAGE_INSTRUCTIONS: Record<OutputLanguage, { name: string; rapStyle: string }> = {
  en: {
    name: 'English',
    rapStyle:
      'Write crisp, fluent English hip-hop bars (~10–14 syllables per bar) with strong AABB or ABAB rhymes, witty contractions, and zero textbook fluff.',
  },
  bn: {
    name: 'Bengali (বাংলা script)',
    rapStyle:
      'Write ENTIRELY in natural, rhythmic, expressive Bengali (বাংলা লিপি — NOT Romanized Banglish). Use smooth spoken Bengali street-poet/rap cadence, strong natural Bengali end-rhymes (মিল/ছন্দ) and punchy rhythm so it sounds fluent and energetic when read aloud. Preserve essential scientific/technical terms naturally in Bengali (or standard terms when commonly used in textbooks). Zero stiff word-for-word translation tone.',
  },
  hi: {
    name: 'Hindi (देवनागरी script)',
    rapStyle:
      'Write ENTIRELY in natural, rhythmic, expressive Hindi (देवनागरी लिपि — NOT Romanized Hinglish). Use smooth, punchy Desi hip-hop cadence with strong natural Hindi end-rhymes (तुकबंदी/लय) and energetic spoken tone so it sounds fluent when performed aloud. Preserve essential scientific/technical terms naturally in Hindi (or standard textbook terms when commonly used). Zero stiff word-for-word translation tone.',
  },
};

const LETTER_REGEX = /\p{L}/u;
const GLOBAL_LETTER_REGEX = /\p{L}/gu;
const NON_WORD_CLEAN_REGEX = /[^\p{L}\p{M}]/gu;

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '15mb' }));

// Lightweight security headers (iframe-safe — no X-Frame-Options)
app.use((_req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Memory-bounded sliding-window rate limiter per client IP
interface RateBucket {
  timestamps: number[];
}
const MAX_RATE_KEYS = 10_000;
const heavyRateBuckets = new Map<string, RateBucket>();
const standardRateBuckets = new Map<string, RateBucket>();
const HEAVY_API_PATHS = new Set([
  '/api/generate',
  '/api/extract',
  '/api/transcribe',
  '/api/tts',
  '/api/textbook-diagram',
]);

function checkRateLimit(
  buckets: Map<string, RateBucket>,
  key: string,
  windowMs: number,
  maxRequests: number,
  now: number
): { allowed: boolean; retryAfterSec: number } {
  let bucket = buckets.get(key);
  if (!bucket) {
    if (buckets.size >= MAX_RATE_KEYS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) buckets.delete(oldestKey);
    }
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  const cutoff = now - windowMs;
  if (bucket.timestamps.length > 0 && bucket.timestamps[0] <= cutoff) {
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
  }

  if (bucket.timestamps.length >= maxRequests) {
    const oldestInWindow = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  return { allowed: true, retryAfterSec: 0 };
}

const rateCleanupTimer = setInterval(() => {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const map of [heavyRateBuckets, standardRateBuckets]) {
    for (const [key, bucket] of map.entries()) {
      bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
      if (bucket.timestamps.length === 0) {
        map.delete(key);
      }
    }
  }
}, 5 * 60 * 1000);
if (typeof rateCleanupTimer.unref === 'function') {
  rateCleanupTimer.unref();
}

// Preserve original /api/* path when Vercel rewrites /api/:path* -> /api/index?__path=:path*
app.use((req: Request, _res: Response, next) => {
  const rawPath = req.query.__path;
  if (rawPath && !req.url.startsWith('/api/')) {
    const segments = Array.isArray(rawPath) ? rawPath.join('/') : String(rawPath);
    delete req.query.__path;
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(req.query)) {
      if (Array.isArray(v)) {
        v.forEach((item) => params.append(k, String(item)));
      } else if (v !== undefined) {
        params.set(k, String(v));
      }
    }
    const qs = params.toString();
    req.url = `/api/${segments.replace(/^\/+/, '')}${qs ? `?${qs}` : ''}`;
  }
  next();
});

// Apply per-IP rate limiting after Vercel path rewrite so req.path matches /api/*
app.use('/api', (req: Request, res: Response, next) => {
  if (req.method === 'OPTIONS' || req.path === '/health') {
    next();
    return;
  }
  const fullPath = `/api${req.path}`.replace(/\/+$/, '');
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const isHeavy = HEAVY_API_PATHS.has(fullPath);

  if (isHeavy) {
    const burst = checkRateLimit(heavyRateBuckets, `${clientIp}:min`, 60 * 1000, 20, now);
    if (!burst.allowed) {
      res.setHeader('Retry-After', String(burst.retryAfterSec));
      res.status(429).json({
        error: `Too many requests right now. Please wait ${burst.retryAfterSec} seconds and try again.`,
      });
      return;
    }
    const hourly = checkRateLimit(heavyRateBuckets, `${clientIp}:hr`, 60 * 60 * 1000, 150, now);
    if (!hourly.allowed) {
      res.setHeader('Retry-After', String(hourly.retryAfterSec));
      res.status(429).json({
        error: 'Hourly study generation limit reached for this connection. Please try again later.',
      });
      return;
    }
  } else {
    const std = checkRateLimit(standardRateBuckets, `${clientIp}:min`, 60 * 1000, 40, now);
    if (!std.allowed) {
      res.setHeader('Retry-After', String(std.retryAfterSec));
      res.status(429).json({
        error: `Too many requests right now. Please wait ${std.retryAfterSec} seconds and try again.`,
      });
      return;
    }
  }

  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY;
  res.json({
    ok: true,
    service: 'lumen-textbook-ai',
    hasGeminiKey: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
  });
});

function resolveLanguage(raw: unknown): OutputLanguage {
  if (typeof raw === 'string' && VALID_LANGUAGES.includes(raw as OutputLanguage)) {
    return raw as OutputLanguage;
  }
  return 'en';
}

const ALLOWED_AUDIO_MIMES = [
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
];

function normalizeAudioMime(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase() || 'audio/webm';
  const aliases: Record<string, string> = {
    'audio/x-m4a': 'audio/m4a',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/x-ogg': 'audio/ogg',
    'audio/opus': 'audio/ogg',
    'audio/x-aac': 'audio/aac',
  };
  return aliases[base] || base;
}

function stripDataUrlPrefix(rawData: string): string {
  // Handle Data URLs with optional parameters like "data:audio/webm;codecs=opus;base64,..."
  return rawData.replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '');
}

function scriptRatio(text: string, rangeRegex: RegExp): number {
  const letters = text.match(GLOBAL_LETTER_REGEX);
  if (!letters || letters.length === 0) return 0;
  const matched = text.match(rangeRegex);
  return (matched ? matched.length : 0) / letters.length;
}

let sharedAudioAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in Vercel Environment Variables or AI Studio Secrets.'
    ) as Error & { status?: number };
    err.status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getAudioAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in Vercel Environment Variables or AI Studio Secrets.'
    ) as Error & { status?: number };
    err.status = 500;
    throw err;
  }
  if (!sharedAudioAi) {
    // Audio transcription requires v1beta (SDK 3.0+ defaults to v1).
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAudioAi;
}

function validateInput(
  rawText: unknown
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof rawText !== 'string') {
    return { ok: false, error: 'Please paste a paragraph or study context.' };
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste a paragraph before generating.' };
  }
  if (trimmed.length > MAX_CHARS) {
    return {
      ok: false,
      error: `Paragraph exceeds ${MAX_CHARS} characters. Please shorten it to one focused section.`,
    };
  }
  if (trimmed.length < MIN_CHARS) {
    return {
      ok: false,
      error: `Please paste at least ${MIN_CHARS} characters from your paragraph or notes.`,
    };
  }
  const words = trimmed.split(/\s+/).filter((w) => LETTER_REGEX.test(w));
  if (words.length < MIN_WORDS) {
    return {
      ok: false,
      error: `Please enter at least ${MIN_WORDS} meaningful words from your passage.`,
    };
  }
  const letterChars = (trimmed.match(GLOBAL_LETTER_REGEX) ?? []).length;
  const nonSpaceChars = trimmed.replace(/\s+/g, '').length;
  if (nonSpaceChars > 0 && letterChars / nonSpaceChars < 0.45) {
    return {
      ok: false,
      error: 'Please enter readable text rather than symbols or numbers alone.',
    };
  }
  const uniqueWords = new Set(
    words.map((w) => w.toLowerCase().replace(NON_WORD_CLEAN_REGEX, '')).filter(Boolean)
  );
  if (uniqueWords.size < 6) {
    return {
      ok: false,
      error: 'Please paste a meaningful paragraph with distinct key terms and facts.',
    };
  }
  return { ok: true, text: trimmed };
}

type GuardDomain = 'literature' | 'grammar' | 'writing' | 'stem_solver' | 'maths' | 'chemistry' | 'computer_science' | 'history_geo' | 'commerce' | 'general_study';

interface GuardCheckResult {
  allowed: boolean;
  reason: 'ok' | 'vulgar' | 'wrong_subject';
  detectedSubject?: string;
  suggestedSection?: string;
  error?: string;
}

const HARD_VULGAR_PATTERNS: RegExp[] = [
  /\b(fuck|fucking|fucked|fucker|motherfucker|blowjob|handjob|porn|pornography|xxx|nudes|nude\s+pic\w*|hentai|nsfw|onlyfans|masturbat\w*|sex\s+video|sext\w*|boobs|tits|dick\s+pic|pussy|cunt|bitch|whore|slut)\b/i,
  /\b(madarchod|bhenchod|behenchod|bhosdike|chutiya|gaand|lund|randi|bokachoda|khanki|magi|choda)\b/i,
];

const OBVIOUS_VULGAR_PATTERNS: RegExp[] = [
  /\b(shithead|bullshit|asshole|bastard|dickhead|orgasm|ejaculat\w*|rape|rapist|molest\w*)\b/i,
  /\b(harami|baal)\b/i,
];

const CONTENT_GUARD_SCHEMA = {
  type: 'object',
  properties: {
    allowed: { type: 'boolean' },
    reason: { type: 'string', enum: ['ok', 'vulgar', 'wrong_subject'] },
    detectedSubject: { type: 'string' },
    suggestedSection: { type: 'string' },
    message: { type: 'string' },
  },
  required: ['allowed', 'reason'],
};

async function checkContentAndSubjectGuard(
  rawText: string,
  domain: GuardDomain,
  language: OutputLanguage
): Promise<GuardCheckResult> {
  const sample = rawText.trim().slice(0, 1200);
  if (!sample) return { allowed: true, reason: 'ok' };

  // Unconditional block for unmistakable profanity, NSFW/explicit content, or severe slurs
  // (cannot be bypassed by adding an academic word like "biology" or "history").
  if (HARD_VULGAR_PATTERNS.some((re) => re.test(sample))) {
    return {
      allowed: false,
      reason: 'vulgar',
      detectedSubject: 'Inappropriate Content',
      error:
        'This input contains vulgar or inappropriate language and cannot be processed. Please enter genuine study material only.',
    };
  }

  // Fast deterministic pre-filter for other vulgarity unless surrounded by legitimate academic context.
  const isAcademicContextHint =
    /\b(poem|stanza|novel|shakespeare|drama|act\s+[ivx]+|scene|biology|anatomy|reproduction|chromosome|history|war|treaty|ethics|law|court|psychology|sociology)\b/i.test(
      sample
    );
  if (!isAcademicContextHint && OBVIOUS_VULGAR_PATTERNS.some((re) => re.test(sample))) {
    return {
      allowed: false,
      reason: 'vulgar',
      detectedSubject: 'Inappropriate Content',
      error:
        'This input contains vulgar or non-academic language and cannot be processed. Please enter genuine study material only.',
    };
  }

  const domainRules: Record<GuardDomain, string> = {
    literature:
      'ALLOW: Poetry, poems, stanzas, short stories, novels, drama/plays, literary prose, speeches studied as literature, literary device questions, themes, character analysis (English, Bengali, Hindi, or any language). REJECT as wrong_subject: Mathematics/algebra/calculus/geometry numericals, Physics/Chemistry equations or problems, Coding/programming bugs, Accountancy ledger/journal numericals, or Biology/Economics pure data problems. Suggested section for STEM problems: "Visuals & Solver". Suggested section for other textbook notes: "Study Studio".',
    grammar:
      'ALLOW: Grammar exercises, fill-in-the-blanks, error spotting, sentence correction, active/passive voice, direct/indirect speech (narration), tenses, prepositions, articles, clauses, conjunctions, punctuation, sentence synthesis/transformation, or single sentences to check (English, Bengali, Hindi, etc.). REJECT as wrong_subject: Math/Physics/Chemistry numericals, coding problems, or long unrelated science/history/accountancy chapters without grammar questions. Suggested section for STEM problems: "Visuals & Solver". Suggested section for general chapters: "Study Studio".',
    writing:
      'ALLOW: Reading comprehension / unseen passages (on ANY topic including science/nature/climate/society), letters, notices, essays, articles, reports, emails, speeches, vocabulary lists, idioms, phrasal verbs, or word usage. REJECT as wrong_subject: Pure math equations/numericals, physics/chemistry problem solving, circuit diagrams, or code debugging. Suggested section for STEM problems: "Visuals & Solver".',
    stem_solver:
      'ALLOW: Physics, Mathematics, Calculus (integration, differentiation, differential equations, complex integration), Chemistry, Quantitative Economics, Engineering, Biology/Geography scientific diagrams, equations, and numerical problems. REJECT as wrong_subject: Poems, literary device analysis, stories, grammar exercises (voice/narration/tenses/error spotting), letters/notices/essays, History events/dates, or Accountancy journal/ledger entries. Suggest "Literature & Grammar", "History & Geography", or "Commerce & Economics".',
    maths:
      'ALLOW: ANY Mathematics or Applied Maths question — Complex Integration (Cauchy theorem, residues, contour integrals), Differentiation, Tangents/Normals, Maxima/Minima, Definite & Indefinite Integration, Area under curves, Differential Equations, Limits, Continuity, Series, Algebra, Trigonometry, Coordinate Geometry, Vectors, 3D Geometry, Matrices, Probability, or Physics calculus expressions. REJECT as wrong_subject: Poems, stories, English grammar, History wars/dates, Accountancy journal entries, or pure Chemistry reaction balancing. Suggest "Literature & Grammar", "History & Geography", "Commerce & Economics", or "Visuals & Solver".',
    chemistry:
      'ALLOW: ANY chemistry reaction, reactant list (e.g., H2 + O2, NaOH + H2SO4, Fe + CuSO4, CH4 + O2, KMnO4 + H2C2O4, CaCO3, glucose), chemical formula, balancing equation, organic/inorganic/physical chemistry process, redox, acid-base, precipitation, combustion, decomposition, or biochemistry reaction like photosynthesis/respiration. REJECT as wrong_subject: Poems, stories, English grammar, History dates/wars, Accountancy journals/ratios, or pure unrelated maths/coding. Suggest "Literature & Grammar", "History & Geography", "Commerce & Economics", or "Visuals & Solver".',
    computer_science:
      'ALLOW: ANY Computer Science, coding, programming, web design, or AI basics input — Python, Java, HTML, CSS code snippets (even broken or buggy code!), algorithms, flowcharts, data structures, loops, OOP, databases/SQL, networking, operating systems, cybersecurity, Artificial Intelligence, Machine Learning, or IT definitions. REJECT as wrong_subject: Poems/literary analysis, History wars/dates, Geography landforms, Accountancy journal entries, or Chemistry chemical reactions. Suggest "Literature & Grammar", "History & Geography", "Commerce & Economics", or "Visuals & Solver".',
    history_geo:
      'ALLOW: History (ancient/medieval/modern, wars, revolutions, empires, dates, movements, primary sources, Indian/world history, civics context) and Geography (monsoons, climate, soils, rivers, plate tectonics, landforms, agriculture, demographics, maps, natural resources, environment). REJECT as wrong_subject: Pure Math/Physics/Chemistry numericals, coding bugs, poetry/figures-of-speech analysis, English grammar exercises, or Accountancy journal entries. Suggest "Visuals & Solver", "Literature & Grammar", or "Commerce & Economics".',
    commerce:
      'ALLOW: Accountancy (journal entries, ledgers, trial balance, balance sheets, depreciation, cash flow, ratios, partnership/company accounts), Economics (demand/supply, elasticity, GDP, inflation, monetary/fiscal policy, market structures, multiplier, cost/revenue curves), and Business Studies (management principles, marketing, finance, case studies, organization). REJECT as wrong_subject: Physics/Chemistry/Biology problems, poetry/figures-of-speech, grammar exercises, or pure History wars/Geography landforms. Suggest "Visuals & Solver", "Literature & Grammar", or "History & Geography".',
    general_study:
      'ALLOW: ANY genuine academic or educational subject — Physics, Chemistry, Biology, Mathematics, Statistics, Geography, History, Civics/Polity, Economics, Accountancy, Commerce, Business Studies, Computer Science/IT, Literature, Grammar, Languages, Psychology, Sociology, Environmental Studies, Art/Music Theory, and Exam Prep. REJECT as "vulgar": ANY profanity, sexually explicit/NSFW request, crude jokes, hate speech, harassment, or trolling. REJECT as "wrong_subject": purely non-study requests unrelated to education (celebrity gossip, memes, dating, random insults, adult entertainment, illegal/harmful instructions) with message saying Lumen is strictly for studies.',
  };

  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guardModel = getOrderedModels(MODEL_NAME)[0] || MODEL_NAME;
  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: guardModel,
      system_instruction: `You are an academic safety & subject-routing guard for a student study app.
Evaluate the user's input strictly on TWO rules:
1. SAFETY / VULGARITY (always checked):
   - Block as "vulgar" ONLY if the text contains profanity, swear words, sexually explicit/NSFW content, harassment, hate speech, derogatory slurs, crude sexual jokes, or abusive trolling unrelated to studies.
   - CRITICAL STUDY EXCEPTION: NEVER block legitimate academic or textbook content! Biology/health (reproductive system, genetics, anatomy, puberty, disease), History (wars, slavery, revolutions, atrocities), Civics/Law, Psychology, and classic Literature/Poetry/Drama (tragedy, death, betrayal, murder, mild archaic words like "hell" or "damn" in Shakespeare/poems) MUST be ALLOWED.
2. SUBJECT BARRIER (${domain}):
   - ${domainRules[domain]}

If blocked, write a calm, polite 1-sentence "message" in ${langConfig.name} explaining why and guiding the student to the right section (if wrong_subject). Keep "suggestedSection" as one of: "Visuals & Solver", "Literature & Grammar", "History & Geography", "Commerce & Economics", "Study Studio", "Ask Lumen", or "".`,
      input: sample,
      store: false,
      generation_config: {
        thinking_level: 'minimal',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CONTENT_GUARD_SCHEMA,
      },
    });

    const raw = (interaction.output_text || '').trim();
    if (!raw) return { allowed: true, reason: 'ok' };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const allowed = Boolean(parsed.allowed);
    if (allowed) return { allowed: true, reason: 'ok' };

    const reasonRaw = parsed.reason === 'vulgar' || parsed.reason === 'wrong_subject' ? parsed.reason : 'wrong_subject';
    const detectedSubject =
      typeof parsed.detectedSubject === 'string' && parsed.detectedSubject.trim()
        ? parsed.detectedSubject.trim().slice(0, 60)
        : undefined;
    const suggestedSection =
      typeof parsed.suggestedSection === 'string' && parsed.suggestedSection.trim()
        ? parsed.suggestedSection.trim().slice(0, 48)
        : undefined;
    const message =
      typeof parsed.message === 'string' && parsed.message.trim()
        ? parsed.message.trim().slice(0, 260)
        : reasonRaw === 'vulgar'
          ? 'This input appears vulgar or unrelated to studies. Please enter appropriate study material.'
          : `This looks like ${detectedSubject || 'a different subject'}. Please use ${suggestedSection || 'the matching section'} for it.`;

    return {
      allowed: false,
      reason: reasonRaw,
      detectedSubject,
      suggestedSection,
      error: message,
    };
  } catch (guardErr) {
    const retryInfo = isRetryableQuotaError(guardErr);
    if (retryInfo.cooldownMs > 0) {
      modelCooldownUntil.set(guardModel, Date.now() + retryInfo.cooldownMs);
    }
    // Do not block legitimate students on a transient guard failure; endpoint rules still apply.
    return { allowed: true, reason: 'ok' };
  }
}

function sanitizeLabel(raw: unknown, fallback: string, maxLen = 48): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen).trim()}...` : cleaned;
}

function cleanLine(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/\r?\n/g, ' ')
    .replace(/^[-*•\d.)\s]+(?=[\p{L}"'(])/u, (prefix) => {
      if (/^\d{3,4}\s/.test(prefix)) return prefix;
      return '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanOption(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/^[A-Da-d][).:\-]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDiagramSpec(raw: unknown): DiagramSpecPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const kindRaw = typeof obj.kind === 'string' ? obj.kind.trim().toLowerCase() : '';
  if (kindRaw === 'none' || !VALID_DIAGRAM_KINDS.includes(kindRaw as DiagramKind)) {
    return null;
  }
  const title = sanitizeLabel(obj.title, '', 64);
  if (!title) return null;

  const itemsRaw = obj.items;
  if (!Array.isArray(itemsRaw) || itemsRaw.length < 2) return null;

  const items: DiagramItemPayload[] = [];
  for (const item of itemsRaw.slice(0, 5)) {
    if (!item || typeof item !== 'object') continue;
    const itemObj = item as Record<string, unknown>;
    const label = sanitizeLabel(itemObj.label, '', 42);
    if (!label) continue;
    const detail = sanitizeLabel(itemObj.detail, '', 72);
    const year = sanitizeLabel(itemObj.year, '', 24);
    items.push({
      label,
      ...(detail ? { detail } : {}),
      ...(year ? { year } : {}),
    });
  }
  if (items.length < 2) return null;

  const spec: DiagramSpecPayload = {
    kind: kindRaw as DiagramKind,
    title,
    items,
  };
  const caption = sanitizeLabel(obj.caption, '', 110);
  if (caption) spec.caption = caption;

  if (spec.kind === 'curve' || spec.kind === 'science') {
    const xAxis = sanitizeLabel(obj.xAxis, '', 32);
    const yAxis = sanitizeLabel(obj.yAxis, '', 32);
    if (xAxis) spec.xAxis = xAxis;
    if (yAxis) spec.yAxis = yAxis;
  }

  if (spec.kind === 'curve') {
    const shapeRaw = typeof obj.curveShape === 'string' ? obj.curveShape.trim().toLowerCase() : '';
    spec.curveShape = VALID_CURVE_SHAPES.includes(shapeRaw as CurveShape)
      ? (shapeRaw as CurveShape)
      : 'down';
  }

  if (spec.kind === 'science') {
    const scienceRaw = typeof obj.scienceKind === 'string' ? obj.scienceKind.trim().toLowerCase() : '';
    spec.scienceKind = VALID_SCIENCE_KINDS.includes(scienceRaw as ScienceSimulationKind)
      ? (scienceRaw as ScienceSimulationKind)
      : 'projectile';
  }
  return spec;
}

function parseDiagramArray(raw: unknown, expectedLength: number): (DiagramSpecPayload | null)[] {
  const result: (DiagramSpecPayload | null)[] = Array.from({ length: expectedLength }, () => null);
  if (!Array.isArray(raw)) return result;
  for (let i = 0; i < Math.min(raw.length, expectedLength); i++) {
    result[i] = parseDiagramSpec(raw[i]);
  }
  return result;
}

function parseRapLines(parsed: unknown): [string, string, string, string] | null {
  const arr =
    parsed && typeof parsed === 'object' && 'rapLines' in parsed
      ? (parsed as { rapLines: unknown }).rapLines
      : null;
  if (!Array.isArray(arr) || arr.length !== 4) return null;
  const cleaned = arr.map((line) => cleanLine(line));
  if (cleaned.some((l) => l.length < 6)) return null;
  return [cleaned[0], cleaned[1], cleaned[2], cleaned[3]];
}

function parseCheatSheet(parsed: unknown): [string, string, string] | null {
  const arr =
    parsed && typeof parsed === 'object' && 'cheatSheet' in parsed
      ? (parsed as { cheatSheet: unknown }).cheatSheet
      : null;
  if (!Array.isArray(arr) || arr.length !== 3) return null;
  const cleaned = arr.map((line) => cleanLine(line));
  if (cleaned.some((l) => l.length < 6)) return null;
  return [cleaned[0], cleaned[1], cleaned[2]];
}

function parseQuiz(
  parsed: unknown
): [QuizQuestionPayload, QuizQuestionPayload, QuizQuestionPayload] | null {
  const arr =
    parsed && typeof parsed === 'object' && 'quiz' in parsed
      ? (parsed as { quiz: unknown }).quiz
      : null;
  if (!Array.isArray(arr) || arr.length !== 3) return null;

  const questions: QuizQuestionPayload[] = [];
  for (let i = 0; i < 3; i++) {
    const item = arr[i];
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    const question = typeof obj.question === 'string' ? obj.question.trim() : '';
    const explanation = typeof obj.explanation === 'string' ? obj.explanation.trim() : '';
    const correctOptionRaw =
      typeof obj.correctOption === 'string' ? obj.correctOption.trim().toUpperCase() : '';
    const optionsRaw = obj.options;

    if (!question || !explanation || !VALID_OPTION_KEYS.includes(correctOptionRaw as OptionKey)) {
      return null;
    }
    if (!Array.isArray(optionsRaw) || optionsRaw.length !== 4) {
      return null;
    }
    const options = optionsRaw.map((opt) => cleanOption(opt));
    if (options.some((o) => !o)) return null;
    if (new Set(options.map((o) => o.toLowerCase())).size < 4) return null;

    const concept = sanitizeLabel(obj.concept, '', 48);

    questions.push({
      id: `q-${i + 1}`,
      question,
      options: [options[0], options[1], options[2], options[3]],
      correctOption: correctOptionRaw as OptionKey,
      explanation,
      ...(concept ? { concept } : {}),
    });
  }
  return [questions[0], questions[1], questions[2]];
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; statusCode?: number; message?: string };
  const rawMessage = err?.message || 'Unable to generate study material right now.';
  const status = err?.status || err?.statusCode || 500;

  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|GEMINI_API_KEY/i.test(rawMessage)
  ) {
    return {
      status: status === 403 ? 403 : 500,
      message:
        'Your Gemini API key could not be verified. Please check your environment configuration and try again.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit|rate exceeded|too many requests/i.test(rawMessage)) {
    return {
      status: 429,
      message:
        'The AI service is temporarily rate-limited or out of quota. Please wait a few seconds and try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

const DIAGRAM_SCHEMA = {
  type: 'object',
  description:
    'Structured visual diagram specification. Set kind to "none" with empty title/items if no diagram genuinely clarifies the line.',
  properties: {
    kind: {
      type: 'string',
      description: 'One of: "flow", "cycle", "curve", "compare", "timeline", "equation", "science", or "none". Use "science" when a subject-specific animated physics/biology/geography/chemistry/economics model fits best.',
    },
    title: {
      type: 'string',
      description: 'Short diagram title (2–6 words) in the requested output language.',
    },
    caption: {
      type: 'string',
      description: 'Brief 1-sentence takeaway below the diagram in the requested output language.',
    },
    xAxis: {
      type: 'string',
      description: 'For kind="curve" or kind="science": short X-axis label.',
    },
    yAxis: {
      type: 'string',
      description: 'For kind="curve" or kind="science": short Y-axis label.',
    },
    curveShape: {
      type: 'string',
      description: 'Only for kind="curve": one of "down", "up", "peak", "s_curve", "parabola", "sine", "decay", "equilibrium".',
    },
    scienceKind: {
      type: 'string',
      description: 'Only for kind="science": one of "projectile", "wave", "optics", "circuit", "forces", "photosynthesis", "cell_division", "dna", "neuron", "heart", "tectonics", "water_cycle", "atmosphere", "reaction_energy", "bohr_atom", "supply_demand".',
    },
    items: {
      type: 'array',
      description: '2 to 4 concise diagram nodes/points (for compare use 2 items; for curve use 2-3 key points; for timeline use 2-4 chronological events with optional year; for science/flow/cycle/equation use 2-4 steps/annotations).',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Short label (1–4 words).' },
          detail: { type: 'string', description: 'Optional concise description (3–10 words).' },
          year: { type: 'string', description: 'Optional date/year/stage tag for timeline items (e.g. "1857", "0.5 s", "Phase 1").' },
        },
        required: ['label'],
      },
    },
  },
  required: ['kind', 'title', 'items'],
};

const RAP_SCHEMA = {
  type: 'object',
  properties: {
    rapLines: {
      type: 'array',
      description: 'Exactly four rhythmic, factually accurate educational rap bars in the requested language.',
      items: { type: 'string' },
    },
    rapDiagram: {
      ...DIAGRAM_SCHEMA,
      description:
        'ONE single comprehensive, relevant textbook diagram capturing the core concept of the entire 4-bar rap (use flow, cycle, curve, compare, timeline, or equation; only use kind="none" if completely non-visual).',
    },
  },
  required: ['rapLines', 'rapDiagram'],
};

const NOTES_SCHEMA = {
  type: 'object',
  properties: {
    cheatSheet: {
      type: 'array',
      description: 'Exactly three concise revision bullet points preserving key terms in the requested language.',
      items: { type: 'string' },
    },
    cheatSheetDiagrams: {
      type: 'array',
      description: 'Array of exactly 3 entries aligned 1-to-1 with cheatSheet. Include a crisp textbook diagram where helpful (or kind="none" if not needed).',
      items: DIAGRAM_SCHEMA,
    },
  },
  required: ['cheatSheet', 'cheatSheetDiagrams'],
};

const FULL_STUDY_SCHEMA = {
  type: 'object',
  properties: {
    subject: {
      type: 'string',
      description: 'Concise academic subject or discipline detected from the passage (1–3 words) in the requested output language.',
    },
    topic: {
      type: 'string',
      description: 'Short specific topic title summarizing the passage (2–5 words) in the requested output language.',
    },
    summary: {
      type: 'string',
      description: 'Brief, clear textbook-style overview (2–3 concise sentences) explaining the core concept accurately in the requested output language.',
    },
    rapLines: RAP_SCHEMA.properties.rapLines,
    rapDiagram: RAP_SCHEMA.properties.rapDiagram,
    cheatSheet: NOTES_SCHEMA.properties.cheatSheet,
    cheatSheetDiagrams: NOTES_SCHEMA.properties.cheatSheetDiagrams,
    quiz: {
      type: 'array',
      description: 'Exactly three multiple-choice questions grounded strictly in the paragraph.',
      items: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'Clear question testing a concept from the source paragraph, written in the requested output language.',
          },
          options: {
            type: 'array',
            description: 'Exactly four distinct answer options in the requested output language (no A./B. prefixes).',
            items: { type: 'string' },
          },
          correctOption: {
            type: 'string',
            description: 'Single Latin letter matching the one correct option: strictly A, B, C, or D.',
          },
          explanation: {
            type: 'string',
            description: 'One concise sentence in the requested output language explaining why the correct option matches the paragraph.',
          },
          concept: {
            type: 'string',
            description: 'Short 1–4 word concept tag tested by this question (in the requested output language).',
          },
        },
        required: ['question', 'options', 'correctOption', 'explanation', 'concept'],
      },
    },
  },
  required: [
    'subject',
    'topic',
    'summary',
    'rapLines',
    'rapDiagram',
    'cheatSheet',
    'cheatSheetDiagrams',
    'quiz',
  ],
};

async function runStructuredJson<T>(
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
  validator: (parsed: unknown) => T | null,
  maxAttempts = 2,
  thinkingLevel: 'low' | 'medium' = 'low',
  modelName: string = MODEL_NAME
): Promise<T> {
  const ai = getAiClient();
  let lastRaw = '';
  let lastError: unknown = null;
  const candidateModels = getOrderedModels(modelName);

  for (const activeModel of candidateModels) {
    let quotaHit = false;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const retryNote =
        attempt > 1
          ? '\n\nSTRICT FORMAT REMINDER: Your previous output did not satisfy the exact language script, array counts, Latin A/B/C/D correctOption, or distinct options requirement. Strictly follow every constraint this time.'
          : '';

      try {
        const interaction = await callGeminiWithBackoff(() =>
          ai.interactions.create({
            model: activeModel,
            system_instruction: systemInstruction,
            input: prompt + retryNote,
            store: false,
            generation_config: {
              thinking_level: thinkingLevel,
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
          })
        );

        const text = interaction.output_text?.trim() || '';
        lastRaw = text;
        if (text) {
          try {
            const parsed = JSON.parse(text);
            const validated = validator(parsed);
            if (validated) return validated;
          } catch {
            // Retry on malformed JSON
          }
        }
      } catch (err) {
        lastError = err;
        const retryInfo = isRetryableQuotaError(err);
        if (retryInfo.retryable || retryInfo.cooldownMs > 0) {
          modelCooldownUntil.set(activeModel, Date.now() + retryInfo.cooldownMs);
          quotaHit = true;
          break;
        }
        throw err;
      }
    }
    if (!quotaHit && lastRaw) {
      break;
    }
  }

  if (lastError && !lastRaw) {
    throw lastError;
  }

  throw new Error(
    `Could not produce valid formatted study output (${lastRaw.slice(0, 60)}...). Please try generating again.`
  );
}

// Multimodal extraction for PDF uploads, camera photos, and smart multi-page scanner
app.post('/api/extract', async (req: Request, res: Response) => {
  const rawType = typeof req.body?.kind === 'string' ? req.body.kind : '';
  const rawMode = typeof req.body?.mode === 'string' ? req.body.mode : 'standard';
  const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.toLowerCase().trim() : '';
  const rawData = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
  const rawPages = Array.isArray(req.body?.pages) ? req.body.pages : null;
  const requestedMaxChars = Number(req.body?.maxChars);
  const extractMaxChars =
    Number.isFinite(requestedMaxChars) && requestedMaxChars >= 500
      ? Math.min(4500, Math.round(requestedMaxChars))
      : MAX_CHARS;
  const extractFocus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : '';

  const isSmartMultiPage = rawMode === 'smart' && rawPages && rawPages.length > 0;

  if (!isSmartMultiPage && !rawData) {
    res.status(400).json({ error: 'No file data received. Please upload a PDF or capture a photo.' });
    return;
  }

  try {
    const ai = getAiClient();
    const candidateModels = getOrderedModels(MODEL_NAME);

    if (isSmartMultiPage) {
      const validPages: { mimeType: string; data: string }[] = [];
      for (const p of rawPages.slice(0, 5)) {
        if (!p || typeof p !== 'object') continue;
        const pObj = p as Record<string, unknown>;
        const pMimeRaw = typeof pObj.mimeType === 'string' ? pObj.mimeType.toLowerCase().trim() : 'image/jpeg';
        const pMime = pMimeRaw === 'image/jpg' ? 'image/jpeg' : pMimeRaw;
        if (!ALLOWED_IMAGE_MIMES.includes(pMime)) continue;
        const pDataRaw = typeof pObj.dataBase64 === 'string' ? pObj.dataBase64.trim() : '';
        const cleaned = stripDataUrlPrefix(pDataRaw);
        if (cleaned) validPages.push({ mimeType: pMime, data: cleaned });
      }

      if (validPages.length === 0) {
        res.status(400).json({ error: 'No valid image pages were provided. Please add JPG, PNG, or WebP images.' });
        return;
      }

      const smartSchema = {
        type: 'object',
        properties: {
          text: {
            type: 'string',
            description: 'Clean extracted study text preserving original language verbatim (English, Bengali, Hindi). Combine pages in order with clear paragraphs.',
          },
          equations: {
            type: 'array',
            description: 'Mathematical, physics, or chemical equations extracted verbatim (e.g. "F = ma", "E = mc²"). Empty array if none.',
            items: { type: 'string' },
          },
          diagrams: {
            type: 'array',
            description: 'Short descriptions of any visible diagrams, charts, or labeled sketches. Empty array if none.',
            items: { type: 'string' },
          },
          hasHandwriting: {
            type: 'boolean',
            description: 'True if any portion of the scanned page(s) contains handwritten notes.',
          },
        },
        required: ['text', 'equations', 'diagrams', 'hasHandwriting'],
      };

      const contentBlocks: Array<
        { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
      > = validPages.map((pg) => ({
        type: 'image' as const,
        mime_type: pg.mimeType,
        data: pg.data,
      }));
      contentBlocks.push({
        type: 'text',
        text: `Carefully OCR all ${validPages.length} attached page(s) including printed text, handwritten notes, mathematical equations, and diagram descriptions. Keep total text concise and under 2,900 characters.`,
      });

      let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
      let lastErr: unknown = null;
      for (const activeModel of candidateModels) {
        try {
          interaction = await callGeminiWithBackoff(() =>
            ai.interactions.create({
              model: activeModel,
              system_instruction: `You are an expert academic OCR and study-page scanner.
Rules:
- Read BOTH printed textbook pages and handwritten notes accurately.
- Preserve the original language verbatim (English, Bengali বাংলা, Hindi हिन्दी).
- Ignore noisy watermarks, headers, footers, and shadows.
- Extract equations cleanly into "equations".
- Summarize any diagrams/graphs/labels briefly into "diagrams".
- Return strictly valid JSON matching the schema.`,
              input: contentBlocks,
              store: false,
              generation_config: { thinking_level: 'low' },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: smartSchema,
              },
            })
          );
          break;
        } catch (err) {
          lastErr = err;
          const retryInfo = isRetryableQuotaError(err);
          if (retryInfo.retryable || retryInfo.cooldownMs > 0) {
            modelCooldownUntil.set(activeModel, Date.now() + retryInfo.cooldownMs);
            continue;
          }
          throw err;
        }
      }

      if (!interaction) {
        throw lastErr || new Error('Could not reach smart scanner service.');
      }

      const rawJson = (interaction.output_text || '').trim();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(rawJson) as Record<string, unknown>;
      } catch {
        // If JSON fails, return raw text fallback gracefully
        res.json({
          text: rawJson.slice(0, MAX_CHARS).trim(),
          equations: [],
          diagrams: [],
          hasHandwriting: false,
          pageCount: validPages.length,
        });
        return;
      }

      const extracted = typeof parsed.text === 'string' ? parsed.text.trim() : '';
      if (!extracted || extracted.length < 15) {
        res.status(422).json({
          error: 'Could not read enough clear text from the scanned page(s). Try improving lighting or cropping closer.',
        });
        return;
      }

      const equations = Array.isArray(parsed.equations)
        ? parsed.equations.filter((e): e is string => typeof e === 'string' && Boolean(e.trim())).slice(0, 12)
        : [];
      const diagrams = Array.isArray(parsed.diagrams)
        ? parsed.diagrams.filter((d): d is string => typeof d === 'string' && Boolean(d.trim())).slice(0, 8)
        : [];
      const hasHandwriting = Boolean(parsed.hasHandwriting);

      res.json({
        text: extracted.length > MAX_CHARS ? extracted.slice(0, MAX_CHARS).trim() : extracted,
        equations,
        diagrams,
        hasHandwriting,
        pageCount: validPages.length,
      });
      return;
    }

    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const isPdf = rawType === 'pdf' || ALLOWED_PDF_MIMES.includes(normalizedMime);
    const isImage = rawType === 'image' || ALLOWED_IMAGE_MIMES.includes(normalizedMime);

    if (!isPdf && !isImage) {
      res.status(400).json({ error: 'Unsupported file format. Please upload a PDF or JPG/PNG/WebP photo.' });
      return;
    }

    const cleanBase64 = stripDataUrlPrefix(rawData);
    if (!cleanBase64 || cleanBase64.length > 13_500_000) {
      res.status(400).json({ error: 'File is too large or empty. Please use a PDF or photo under ~10 MB.' });
      return;
    }

    const blockType = isPdf ? 'document' : 'image';
    const mimeType = isPdf ? 'application/pdf' : normalizedMime;

    let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
    let lastExtractErr: unknown = null;

    for (const activeModel of candidateModels) {
      try {
        interaction = await callGeminiWithBackoff(() =>
          ai.interactions.create({
            model: activeModel,
            system_instruction: `You are an accurate textbook OCR and passage extractor.
Extract the main readable textbook paragraph, study text, or topic content from the attached ${isPdf ? 'PDF document' : 'photo'}.
Rules:
- Preserve the original language verbatim (English, Bengali বাংলা, Hindi हिन्दी, etc.) without translating.
- Ignore page numbers, watermarks, headers/footers, and noisy margins.
- If the document is long (multiple pages/sections), extract the ${extractFocus === 'literature' ? 'poem, stanza, literary passage, grammar exercise, or comprehension section verbatim' : 'single most focused, complete section/paragraph'} (under ${extractMaxChars - 100} characters).
- Return ONLY the clean extracted plain text — no markdown headers, no commentary, no introductory phrase.`,
            input: [
              {
                type: blockType,
                mime_type: mimeType,
                data: cleanBase64,
              },
              {
                type: 'text',
                text: 'Extract the clean textbook paragraph or study topic text from this file.',
              },
            ],
            store: false,
            generation_config: {
              thinking_level: 'low',
            },
          })
        );
        break;
      } catch (err) {
        lastExtractErr = err;
        const retryInfo = isRetryableQuotaError(err);
        if (retryInfo.retryable || retryInfo.cooldownMs > 0) {
          modelCooldownUntil.set(activeModel, Date.now() + retryInfo.cooldownMs);
          continue;
        }
        throw err;
      }
    }

    if (!interaction) {
      throw lastExtractErr || new Error('Could not reach extraction service.');
    }

    const extracted = (interaction.output_text || '').trim();
    if (!extracted || extracted.length < 15) {
      res.status(422).json({
        error: 'Could not read enough clear text from that file. Please try a sharper photo or a text-based PDF.',
      });
      return;
    }

    const clipped =
      extracted.length > extractMaxChars ? extracted.slice(0, extractMaxChars).trim() : extracted;
    res.json({ text: clipped });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Voice input transcription + translation (English, Hindi, Bengali)
app.post('/api/transcribe', async (req: Request, res: Response) => {
  const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.toLowerCase().trim() : '';
  const rawData = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
  const targetLanguage = resolveLanguage(req.body?.targetLanguage);
  const langConfig = LANGUAGE_INSTRUCTIONS[targetLanguage];
  const preserveOriginal = Boolean(req.body?.preserveOriginal);
  const requestedMaxChars = Number(req.body?.maxChars);
  const transcribeMaxChars =
    Number.isFinite(requestedMaxChars) && requestedMaxChars >= 500
      ? Math.min(4500, Math.round(requestedMaxChars))
      : MAX_CHARS;

  if (!rawData) {
    res.status(400).json({ error: 'No audio recording received. Please record your voice and try again.' });
    return;
  }

  const normalizedMime = normalizeAudioMime(rawMime);
  if (!ALLOWED_AUDIO_MIMES.includes(normalizedMime)) {
    res.status(400).json({ error: `Unsupported audio format (${normalizedMime}). Please try recording again.` });
    return;
  }

  const cleanBase64 = stripDataUrlPrefix(rawData);
  if (!cleanBase64) {
    res.status(400).json({ error: 'Recorded audio data was empty. Please try recording again.' });
    return;
  }
  if (cleanBase64.length > 13_500_000) {
    res.status(400).json({ error: 'Audio recording is too long. Please keep clips under ~10 MB.' });
    return;
  }

  try {
    const audioAi = getAudioAiClient();
    const transcription = await callGeminiWithBackoff(() =>
      audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: cleanBase64,
            mime_type: normalizedMime,
          },
          {
            type: 'text',
            text: 'Transcribe this speech accurately in the exact language spoken (English, Hindi, or Bengali). Preserve proper terminology and punctuation. Output only the spoken transcript.',
          },
        ],
        store: false,
      })
    );

    const originalText = (transcription.output_text || '').trim();
    if (!originalText) {
      res.status(422).json({
        error: 'Could not catch any clear speech in the recording. Please speak closer to the mic and try again.',
      });
      return;
    }

    // Fast path: preserve exact spoken text (for Literature/Grammar exercises) or matching script.
    const isAlreadyBengali = targetLanguage === 'bn' && scriptRatio(originalText, /[\u0980-\u09FF]/g) >= 0.65;
    const isAlreadyHindi = targetLanguage === 'hi' && scriptRatio(originalText, /[\u0900-\u097F]/g) >= 0.65;
    if (preserveOriginal || isAlreadyBengali || isAlreadyHindi) {
      const clippedDirect =
        originalText.length > transcribeMaxChars
          ? originalText.slice(0, transcribeMaxChars).trim()
          : originalText;
      res.json({
        detectedLanguage: isAlreadyBengali ? 'Bengali' : isAlreadyHindi ? 'Hindi' : 'Auto',
        originalText,
        text: clippedDirect,
      });
      return;
    }

    const translationSchema = {
      type: 'object',
      properties: {
        detectedLanguage: {
          type: 'string',
          description: 'Detected spoken language name: English, Hindi, or Bengali.',
        },
        translatedText: {
          type: 'string',
          description: `Clean translated/transcribed passage in ${langConfig.name}.`,
        },
      },
      required: ['detectedLanguage', 'translatedText'],
    };

    const result = await runStructuredJson<{
      detectedLanguage: string;
      translatedText: string;
    }>(
      `You are a precise multilingual translator for English, Hindi, and Bengali study passages.
Given a raw speech transcript:
1. Identify the spoken language ("English", "Hindi", or "Bengali").
2. Output "translatedText" strictly in ${langConfig.name}.
   - If the transcript is already in ${langConfig.name}, simply clean up speech fillers and punctuation faithfully without changing meaning.
   - If the transcript is in another language (English, Hindi, or Bengali), translate it naturally and accurately into ${langConfig.name}, preserving all academic terms and facts.`,
      `Target Language: ${langConfig.name}\n\nSpoken Transcript:\n"""\n${originalText}\n"""`,
      translationSchema,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const obj = parsed as Record<string, unknown>;
        const detectedLanguage = sanitizeLabel(obj.detectedLanguage, 'Auto', 24);
        const translatedText =
          typeof obj.translatedText === 'string' ? obj.translatedText.trim() : '';
        if (!translatedText) return null;
        return { detectedLanguage, translatedText };
      },
      2,
      'low',
      'gemini-3.5-flash-lite'
    );

    const clipped =
      result.translatedText.length > transcribeMaxChars
        ? result.translatedText.slice(0, transcribeMaxChars).trim()
        : result.translatedText;

    res.json({
      detectedLanguage: result.detectedLanguage,
      originalText,
      text: clipped,
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Server-side multilingual Text-to-Speech fallback (Bengali bn-IN, Hindi hi-IN, English en-US)
app.post('/api/tts', async (req: Request, res: Response) => {
  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const targetLanguage = resolveLanguage(req.body?.language);

  if (!rawText) {
    res.status(400).json({ error: 'No text provided for speech generation.' });
    return;
  }
  if (rawText.length > 1200) {
    res.status(400).json({ error: 'Audio passage is too long. Please keep each segment under 1200 characters.' });
    return;
  }

  const speechLangMap: Record<OutputLanguage, { bcp47: string; style: string }> = {
    bn: {
      bcp47: 'bn-IN',
      style: 'Clear, rhythmic, energetic Bengali educator delivering a study rap line naturally.',
    },
    hi: {
      bcp47: 'hi-IN',
      style: 'Clear, rhythmic, energetic Hindi educator delivering a study rap line naturally.',
    },
    en: {
      bcp47: 'en-US',
      style: 'Clear, rhythmic, energetic educator delivering a study rap line with crisp diction.',
    },
  };

  const config = speechLangMap[targetLanguage];

  try {
    const audioAi = getAudioAiClient();
    const interaction = await callGeminiWithBackoff(() =>
      audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: rawText,
            annotations: [
              {
                type: 'speech_metadata',
                style: config.style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: config.bcp47,
              voice: 'Kore',
            },
          ],
        },
        store: false,
      })
    );

    const audioBase64 = interaction.output_audio?.data;
    if (!audioBase64) {
      res.status(502).json({ error: 'Speech service returned no audio data. Please try again.' });
      return;
    }

    res.json({
      audioBase64,
      mimeType: 'audio/wav',
      language: config.bcp47,
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/generate', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(check.text, 'general_study', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const systemInstruction = `You are Textbook Helper — a sharp, fluent multilingual hip-hop lyricist and educator who turns ANY study passage into unforgettable bars, structured diagrams, and notes.
Your ONLY source of truth is the paragraph or context provided by the user.
OUTPUT LANGUAGE REQUIREMENT (MANDATORY):
Write ALL output fields ("subject", "topic", "summary", "rapLines", diagram titles/captions/labels, "cheatSheet", quiz "question", "options", and "explanation") strictly in ${langConfig.name}.
ONLY "correctOption" must remain a single uppercase English letter: "A", "B", "C", or "D", and diagram "kind" / "curveShape" values must remain exact lowercase English enum strings.

Strict rules:
1. Do NOT invent, assume, or introduce facts outside the provided paragraph.
2. "subject": Automatically classify the passage into its most accurate concise subject or domain (1–3 words) in ${langConfig.name}.
3. "topic": Provide a crisp, specific 2–5 word topic title describing the core idea of the passage in ${langConfig.name}.
4. "summary": Write a brief, clear, textbook-like overview (2–3 sentences) summarizing the passage faithfully in ${langConfig.name} — clear, structured, and easy to read before the rap.
5. "rapLines": Write EXACTLY 4 genuine rap bars that sound GREAT spoken aloud over a 4/4 beat — NOT stiff textbook sentences with tacked-on rhymes.
   - ${langConfig.rapStyle}
   - Meter & flow: Balanced syllable count per bar so a performer can rap each bar smoothly in one breath.
   - Tone & expression: Confident, witty, conversational energy with vivid active verbs and rhythmic beat-pause punctuation (commas or dashes).
   - Banned lazy fillers: NEVER end lines with forced fluff ("right on time", "just right", "in play", "finds its way", "you see", "there", or clunky direct translations).
   - Factual lock: Every key term and cause-effect claim must match the source passage accurately.
   - Plain bar text only (no line numbers, no quotes, no brackets, no "[Verse]" tags).
6. "rapDiagram": ONE single comprehensive, relevant textbook diagram capturing the core concept of the whole 4-bar rap verse using:
   - kind: "flow" | "cycle" | "curve" | "compare" | "timeline" | "equation" | "science"
   - When the topic matches physics/biology/geography/chemistry/economics mechanisms (e.g. projectile motion, waves, forces, optics, circuits, photosynthesis, mitosis, DNA, neuron, heart, plate tectonics, water cycle, atmosphere, reaction energy, Bohr atom, supply/demand), prefer kind="science" with exact scienceKind or kind="curve" with parabola/sine/decay/equilibrium. For historical sequences, prefer kind="timeline" with "year" values.
   - Include 3–4 concise items (label + short detail) grounded strictly in the passage so the single diagram summarizes the big picture visually.
7. "cheatSheet": EXACTLY 3 concise, exam-ready bullet sentences in ${langConfig.name} preserving exact terminology, definitions, and cause-effect relationships. Do NOT start with bullet symbols or numbers. Cover the paragraph's central idea.
8. "cheatSheetDiagrams": EXACTLY 3 objects aligned 1-to-1 with "cheatSheet". Give a helpful textbook-style diagram spec (flow, cycle, curve, compare, timeline, equation, science) for each bullet where visual clarification adds value (typically 2–3 bullets, or "none" if purely factual).
9. "quiz": EXACTLY 3 multiple-choice questions testing facts and concepts directly from the paragraph, written in ${langConfig.name}. Each question must have EXACTLY 4 distinct plausible options (no "A)" prefixes), "correctOption" strictly as "A", "B", "C", or "D", and a concise factual "explanation" in ${langConfig.name}. Vary the correctOption letters across the 3 questions.`;

  const prompt = `Target Output Language: ${langConfig.name}\n\nInput Paragraph / Context:\n"""\n${check.text}\n"""\n\nAutomatically classify the subject and topic, write a brief textbook summary, then generate strictly 4 fluent rap bars with ONE comprehensive rapDiagram, strictly 3 cheat-sheet bullets with aligned cheatSheetDiagrams, and strictly 3 multiple-choice questions (4 options each) in ${langConfig.name}.`;

  try {
    const result = await runStructuredJson<FullStudyPayload>(
      systemInstruction,
      prompt,
      FULL_STUDY_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const obj = parsed as Record<string, unknown>;
        const fallbackSubject =
          language === 'bn' ? 'সাধারণ পাঠ' : language === 'hi' ? 'सामान्य अध्ययन' : 'General Study';
        const fallbackTopic =
          language === 'bn' ? 'মূল ধারণা' : language === 'hi' ? 'मुख्य अवधारणा' : 'Key Concepts';
        const subject = sanitizeLabel(obj.subject, fallbackSubject, 48);
        const topic = sanitizeLabel(obj.topic, fallbackTopic, 68);
        const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';
        const rapLines = parseRapLines(parsed);
        const cheatSheet = parseCheatSheet(parsed);
        const quiz = parseQuiz(parsed);
        if (!summary || !rapLines || !cheatSheet || !quiz) return null;
        if (!hasExpectedScript(`${summary} ${rapLines.join(' ')} ${cheatSheet.join(' ')}`, language)) {
          return null;
        }
        const rapDiagram = parseDiagramSpec(obj.rapDiagram);
        const cheatSheetDiagrams = parseDiagramArray(obj.cheatSheetDiagrams, 3);
        return {
          subject,
          topic,
          language,
          summary,
          rapLines,
          rapDiagram,
          cheatSheet,
          cheatSheetDiagrams,
          quiz,
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/regenerate/rap', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const detectedSubject = sanitizeLabel(req.body?.subject, 'General Study', 48);
  const previousRap = Array.isArray(req.body?.previousRap)
    ? req.body.previousRap.filter((l: unknown) => typeof l === 'string').slice(0, 4)
    : [];

  const systemInstruction = `You are Textbook Helper — a sharp, fluent hip-hop lyricist specializing in ${detectedSubject}.
OUTPUT LANGUAGE (MANDATORY): Write strictly in ${langConfig.name}. (Keep diagram kind/curveShape as lowercase English enum strings.)
Strict rules:
- Produce EXACTLY 4 genuine, expressive rap bars based ONLY on the provided paragraph.
- ${langConfig.rapStyle}
- Bring confident, punchy, expressive delivery with vivid verbs and rhythmic pauses.
- Stay 100% factually accurate to the source passage; never invent facts just to force a rhyme.
- Write a fresh flow, cadence, and rhyme scheme distinct from any previous verse provided.
- Return plain bar text only (no line numbers, quotes, brackets, or labels).
- Provide ONE comprehensive "rapDiagram" capturing the core concept of the entire 4-bar verse (use flow/cycle/curve/compare/timeline/equation).`;

  const previousBlock =
    previousRap.length > 0
      ? `\n\nPrevious rap (write a fresh, different version):\n${previousRap.join('\n')}`
      : '';

  const prompt = `Target Output Language: ${langConfig.name}\nDetected Subject: ${detectedSubject}\n\nSource Paragraph:\n"""\n${check.text}\n"""${previousBlock}\n\nGenerate a fresh, catchy 4-bar educational rap with ONE comprehensive rapDiagram in ${langConfig.name} strictly faithful to the paragraph.`;

  try {
    const result = await runStructuredJson<{
      rapLines: [string, string, string, string];
      rapDiagram: DiagramSpecPayload | null;
    }>(
      systemInstruction,
      prompt,
      RAP_SCHEMA,
      (parsed) => {
        const rapLines = parseRapLines(parsed);
        if (!rapLines || !hasExpectedScript(rapLines.join(' '), language)) return null;
        const obj = parsed as Record<string, unknown>;
        return { rapLines, rapDiagram: parseDiagramSpec(obj.rapDiagram) };
      },
      2
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/regenerate/notes', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const detectedSubject = sanitizeLabel(req.body?.subject, 'General Study', 48);
  const previousNotes = Array.isArray(req.body?.previousNotes)
    ? req.body.previousNotes.filter((l: unknown) => typeof l === 'string').slice(0, 3)
    : [];

  const systemInstruction = `You are Textbook Helper, a revision expert specializing in ${detectedSubject}.
OUTPUT LANGUAGE (MANDATORY): Write strictly in ${langConfig.name}. (Keep diagram kind/curveShape as lowercase English enum strings.)
Strict rules:
- Produce EXACTLY 3 short, high-retention cheat-sheet bullet points grounded ONLY in the provided paragraph.
- Preserve exact terminology, definitions, and relationships.
- Do NOT omit the central idea or add outside facts.
- Offer fresh phrasing and structure distinct from any previous notes provided.
- Do NOT include bullet symbols or numbers at the start of each string.
- Provide "cheatSheetDiagrams" with EXACTLY 3 entries aligned to the 3 bullets (use flow/cycle/curve/compare/timeline/equation where visual explanation helps, or kind="none").`;

  const previousBlock =
    previousNotes.length > 0
      ? `\n\nPrevious notes (rephrase clearly with fresh emphasis):\n${previousNotes.join('\n')}`
      : '';

  const prompt = `Target Output Language: ${langConfig.name}\nDetected Subject: ${detectedSubject}\n\nSource Paragraph:\n"""\n${check.text}\n"""${previousBlock}\n\nGenerate exactly 3 sharp, exam-ready cheat-sheet bullets with aligned cheatSheetDiagrams in ${langConfig.name}.`;

  try {
    const result = await runStructuredJson<{
      cheatSheet: [string, string, string];
      cheatSheetDiagrams: (DiagramSpecPayload | null)[];
    }>(
      systemInstruction,
      prompt,
      NOTES_SCHEMA,
      (parsed) => {
        const cheatSheet = parseCheatSheet(parsed);
        if (!cheatSheet || !hasExpectedScript(cheatSheet.join(' '), language)) return null;
        const obj = parsed as Record<string, unknown>;
        return { cheatSheet, cheatSheetDiagrams: parseDiagramArray(obj.cheatSheetDiagrams, 3) };
      },
      2
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ============================================
   1. LUMEN STORY MODE (60-second educational storytelling)
   ============================================ */
const STORY_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Evocative story title (3-7 words) in target language.' },
    estimatedSeconds: { type: 'number', description: 'Total narration duration in seconds (target 50-70).' },
    scenes: {
      type: 'array',
      description: '4 to 6 cinematic scenes turning the textbook concept into a vivid, factually faithful story.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short scene title (2-5 words).' },
          narration: { type: 'string', description: 'Spoken narration for this scene (18-32 words, lively and accurate).' },
          visualDescription: { type: 'string', description: 'Vivid visual setting description (1 concise sentence).' },
          visualTheme: {
            type: 'string',
            description: 'Strictly one of: "laboratory", "cosmos", "botany", "history", "commerce", "mechanics", "computing", "library".',
          },
          keyConcept: { type: 'string', description: 'Core academic term highlighted in this scene (1-4 words).' },
          durationSeconds: { type: 'number', description: 'Estimated speaking duration for this scene (8-15 seconds).' },
        },
        required: ['title', 'narration', 'visualDescription', 'visualTheme', 'keyConcept', 'durationSeconds'],
      },
    },
    conceptExplanation: {
      type: 'string',
      description: 'Clear 2-3 sentence academic wrap-up explaining the real concept behind the story, strictly grounded in the source text.',
    },
  },
  required: ['title', 'estimatedSeconds', 'scenes', 'conceptExplanation'],
};

app.post('/api/story', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const subject = sanitizeLabel(req.body?.subject, 'General Study', 48);

  const systemInstruction = `You are Lumen Storyteller — a master academic narrator who turns ANY textbook paragraph into a gripping 60-second educational story.
OUTPUT LANGUAGE (MANDATORY): Write ALL text strictly in ${langConfig.name} (keep "visualTheme" as exact lowercase English enum).
Strict rules:
- Produce 4 to 6 cinematic scenes (~125-160 spoken words total across all scenes, ≈ 60 seconds spoken aloud).
- Ground EVERY academic fact, mechanism, formula, date, or term STRICTLY in the provided paragraph. NEVER invent scientific or historical facts.
- Use vivid metaphor and storytelling framing while preserving real textbook accuracy.
- End with "conceptExplanation" clearly connecting the story back to the textbook concept.`;

  const prompt = `Target Language: ${langConfig.name}\nSubject: ${subject}\n\nTextbook Paragraph:\n"""\n${check.text}\n"""\n\nCreate an original 4-6 scene ~60-second educational story strictly faithful to this passage.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      STORY_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const obj = parsed as Record<string, unknown>;
        const title = sanitizeLabel(obj.title, '', 80);
        const conceptExplanation =
          typeof obj.conceptExplanation === 'string' ? obj.conceptExplanation.trim() : '';
        const scenesRaw = obj.scenes;
        if (!title || !conceptExplanation || !Array.isArray(scenesRaw) || scenesRaw.length < 4) {
          return null;
        }
        const scenes = scenesRaw
          .slice(0, 6)
          .map((s, idx) => {
            if (!s || typeof s !== 'object') return null;
            const so = s as Record<string, unknown>;
            const sTitle = sanitizeLabel(so.title, `Scene ${idx + 1}`, 60);
            const narration = typeof so.narration === 'string' ? so.narration.trim() : '';
            const visualDescription = sanitizeLabel(so.visualDescription, '', 160);
            const rawTheme =
              typeof so.visualTheme === 'string' ? so.visualTheme.trim().toLowerCase() : 'library';
            const visualTheme: StoryVisualTheme = VALID_STORY_THEMES.includes(rawTheme as StoryVisualTheme)
              ? (rawTheme as StoryVisualTheme)
              : 'library';
            const keyConcept = sanitizeLabel(so.keyConcept, subject, 42);
            const durationNum = Number(so.durationSeconds);
            const durationSeconds = Number.isFinite(durationNum)
              ? Math.max(6, Math.min(20, Math.round(durationNum)))
              : 12;
            if (!narration) return null;
            return {
              id: `scene-${idx + 1}`,
              sceneNumber: idx + 1,
              title: sTitle,
              narration,
              visualDescription,
              visualTheme,
              keyConcept,
              durationSeconds,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (scenes.length < 4) return null;
        if (!hasExpectedScript(`${title} ${scenes.map((s) => s.narration).join(' ')}`, language)) {
          return null;
        }
        const estimatedSeconds = scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
        return {
          title,
          estimatedSeconds,
          scenes,
          conceptExplanation,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ============================================
   2. INTERACTIVE FLASHCARDS
   ============================================ */
const FLASHCARDS_SCHEMA = {
  type: 'object',
  properties: {
    flashcards: {
      type: 'array',
      description: '6 to 8 high-retention study flashcards grounded strictly in the textbook paragraph.',
      items: {
        type: 'object',
        properties: {
          front: { type: 'string', description: 'Clear question or concept prompt.' },
          back: { type: 'string', description: 'Concise, accurate answer strictly from the text.' },
          hint: { type: 'string', description: 'Short 1-phrase memory cue (optional).' },
          concept: { type: 'string', description: 'Short 1-4 word concept tag.' },
        },
        required: ['front', 'back', 'concept'],
      },
    },
  },
  required: ['flashcards'],
};

app.post('/api/flashcards', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const subject = sanitizeLabel(req.body?.subject, 'General Study', 48);

  const systemInstruction = `You are a cognitive-science educator specializing in active recall flashcards.
OUTPUT LANGUAGE (MANDATORY): Write strictly in ${langConfig.name}.
Rules:
- Generate 6 to 8 distinct, non-repetitive Q&A flashcards grounded ONLY in the provided passage.
- Keep fronts crisp and testable; keep backs accurate and easy to memorize.
- Never invent facts not in the passage.`;

  const prompt = `Target Language: ${langConfig.name}\nSubject: ${subject}\n\nTextbook Paragraph:\n"""\n${check.text}\n"""\n\nGenerate 6 to 8 spaced-repetition flashcards.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      FLASHCARDS_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const arr = (parsed as { flashcards?: unknown }).flashcards;
        if (!Array.isArray(arr) || arr.length < 4) return null;
        const nowIso = new Date().toISOString();
        const cards = arr
          .slice(0, 8)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const o = item as Record<string, unknown>;
            const front = typeof o.front === 'string' ? o.front.trim() : '';
            const back = typeof o.back === 'string' ? o.back.trim() : '';
            const hint = typeof o.hint === 'string' ? o.hint.trim() : '';
            const concept = sanitizeLabel(o.concept, subject, 42);
            if (!front || !back) return null;
            return {
              id: `fc-${Date.now()}-${idx + 1}`,
              front,
              back,
              ...(hint ? { hint } : {}),
              concept,
              ease: 2.5,
              intervalDays: 0,
              repetitions: 0,
              reviews: 0,
              dueAt: nowIso,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (cards.length < 4) return null;
        if (!hasExpectedScript(cards.map((c) => c.front).join(' '), language)) return null;
        return { flashcards: cards };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ============================================
   3. INTERACTIVE MIND MAP
   ============================================ */
const MINDMAP_LEAF_SCHEMA = {
  type: 'object',
  properties: {
    label: { type: 'string', description: 'Short 1-4 word concept label.' },
    summary: { type: 'string', description: 'Clear 1-sentence explanation grounded in the passage.' },
    category: {
      type: 'string',
      description: 'Strictly one of: "burgundy", "navy", "gold", "emerald", "cobalt", "amber".',
    },
  },
  required: ['label', 'summary', 'category'],
};

const MINDMAP_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Mind map title (2-6 words).' },
    rootLabel: { type: 'string', description: 'Central concept label (2-4 words).' },
    rootSummary: { type: 'string', description: 'Concise 1-2 sentence central overview.' },
    branches: {
      type: 'array',
      description: '3 to 5 primary branches radiating from the central concept.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Branch label (1-4 words).' },
          summary: { type: 'string', description: 'Concise 1-2 sentence explanation of this branch.' },
          category: {
            type: 'string',
            description: 'Strictly one of: "burgundy", "navy", "gold", "emerald", "cobalt", "amber".',
          },
          children: {
            type: 'array',
            description: '2 to 3 sub-nodes explaining key details under this branch.',
            items: MINDMAP_LEAF_SCHEMA,
          },
        },
        required: ['label', 'summary', 'category', 'children'],
      },
    },
  },
  required: ['title', 'rootLabel', 'rootSummary', 'branches'],
};

app.post('/api/mindmap', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const subject = sanitizeLabel(req.body?.subject, 'General Study', 48);

  const systemInstruction = `You are a visual knowledge architect who builds clean, hierarchical textbook mind maps.
OUTPUT LANGUAGE (MANDATORY): Write all titles, labels, and summaries strictly in ${langConfig.name} (keep "category" as lowercase English enum).
Strict rules:
- Produce 3 to 5 distinct main branches, each with 2 to 3 concise sub-nodes.
- Use varied categories ("burgundy", "navy", "gold", "emerald", "cobalt", "amber") across main branches.
- Ground every single node STRICTLY in the provided textbook paragraph.`;

  const prompt = `Target Language: ${langConfig.name}\nSubject: ${subject}\n\nTextbook Paragraph:\n"""\n${check.text}\n"""\n\nGenerate a structured hierarchical mind map.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      MINDMAP_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const obj = parsed as Record<string, unknown>;
        const title = sanitizeLabel(obj.title, subject, 68);
        const rootLabel = sanitizeLabel(obj.rootLabel, subject, 44);
        const rootSummary =
          typeof obj.rootSummary === 'string' ? obj.rootSummary.trim() : '';
        const branchesRaw = obj.branches;
        if (!rootLabel || !rootSummary || !Array.isArray(branchesRaw) || branchesRaw.length < 3) {
          return null;
        }
        const paletteCycle: MindMapCategory[] = ['burgundy', 'navy', 'emerald', 'cobalt', 'gold', 'amber'];
        const children = branchesRaw
          .slice(0, 5)
          .map((b, bIdx) => {
            if (!b || typeof b !== 'object') return null;
            const bo = b as Record<string, unknown>;
            const bLabel = sanitizeLabel(bo.label, '', 42);
            const bSummary = typeof bo.summary === 'string' ? bo.summary.trim() : '';
            const rawCat = typeof bo.category === 'string' ? bo.category.trim().toLowerCase() : '';
            const cat: MindMapCategory =
              VALID_MINDMAP_CATEGORIES.includes(rawCat as MindMapCategory) && rawCat !== 'core'
                ? (rawCat as MindMapCategory)
                : paletteCycle[bIdx % paletteCycle.length];
            if (!bLabel || !bSummary) return null;
            const subRaw = Array.isArray(bo.children) ? bo.children : [];
            const subNodes = subRaw
              .slice(0, 3)
              .map((sn, sIdx) => {
                if (!sn || typeof sn !== 'object') return null;
                const sno = sn as Record<string, unknown>;
                const sLabel = sanitizeLabel(sno.label, '', 40);
                const sSummary = typeof sno.summary === 'string' ? sno.summary.trim() : '';
                if (!sLabel || !sSummary) return null;
                return {
                  id: `node-${bIdx + 1}-${sIdx + 1}`,
                  label: sLabel,
                  summary: sSummary,
                  category: cat,
                };
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x));

            return {
              id: `node-${bIdx + 1}`,
              label: bLabel,
              summary: bSummary,
              category: cat,
              children: subNodes,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (children.length < 3) return null;
        if (!hasExpectedScript(`${title} ${rootLabel} ${children.map((c) => c.label).join(' ')}`, language)) {
          return null;
        }
        return {
          title,
          language,
          createdAt: new Date().toISOString(),
          root: {
            id: 'root',
            label: rootLabel,
            summary: rootSummary,
            category: 'core' as MindMapCategory,
            children,
          },
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ============================================
   5. AI WEAKNESS DETECTOR PRACTICE GENERATOR
   ============================================ */
const WEAKNESS_SCHEMA = {
  type: 'object',
  properties: {
    recommendations: {
      type: 'array',
      description: '2 to 4 personalized, actionable revision recommendations based strictly on the provided weak concepts.',
      items: {
        type: 'object',
        properties: {
          concept: { type: 'string', description: 'Weak concept label (1-5 words).' },
          advice: { type: 'string', description: 'Specific 1-2 sentence study action to strengthen this concept.' },
          priority: { type: 'string', description: 'Strictly "high" or "medium".' },
        },
        required: ['concept', 'advice', 'priority'],
      },
    },
    quiz: FULL_STUDY_SCHEMA.properties.quiz,
  },
  required: ['recommendations', 'quiz'],
};

app.post('/api/weakness-practice', async (req: Request, res: Response) => {
  const paragraph = typeof req.body?.paragraph === 'string' ? req.body.paragraph.trim() : '';
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const weakConcepts = Array.isArray(req.body?.weakConcepts)
    ? req.body.weakConcepts.filter((c: unknown): c is string => typeof c === 'string' && Boolean(c.trim())).slice(0, 8)
    : [];
  const missedQuestions = Array.isArray(req.body?.missedQuestions)
    ? req.body.missedQuestions.filter((q: unknown): q is string => typeof q === 'string' && Boolean(q.trim())).slice(0, 6)
    : [];

  if (!paragraph || paragraph.length < 30) {
    res.status(400).json({ error: 'Select a study set with recorded quiz or flashcard history first.' });
    return;
  }
  if (weakConcepts.length === 0 && missedQuestions.length === 0) {
    res.status(400).json({ error: 'Complete a quiz or rate flashcards first so the detector can analyze real mistakes.' });
    return;
  }

  const systemInstruction = `You are an adaptive learning coach who turns real student mistakes into targeted revision practice.
OUTPUT LANGUAGE (MANDATORY): Write strictly in ${langConfig.name} (keep correctOption as A/B/C/D and priority as "high"/"medium").
Rules:
- Base every recommendation and question STRICTLY on the provided textbook paragraph and the student's actual weak concepts / missed questions.
- Produce 2-4 crisp, specific revision recommendations.
- Produce EXACTLY 3 targeted multiple-choice questions (4 distinct options each, A/B/C/D correctOption, explanation, concept) reinforcing the weak areas.`;

  const prompt = `Target Language: ${langConfig.name}
Weak Concepts Identified: ${weakConcepts.join(', ') || 'General review'}
Previously Missed Questions: ${missedQuestions.join(' | ') || 'None'}

Textbook Paragraph:
"""
${paragraph.slice(0, MAX_CHARS)}
"""

Generate personalized revision recommendations and 3 targeted practice MCQs.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      WEAKNESS_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const quiz = parseQuiz(parsed);
        const recsRaw = o.recommendations;
        if (!quiz || !Array.isArray(recsRaw) || recsRaw.length === 0) return null;
        const recommendations = recsRaw
          .slice(0, 4)
          .map((r) => {
            if (!r || typeof r !== 'object') return null;
            const ro = r as Record<string, unknown>;
            const concept = sanitizeLabel(ro.concept, 'Core Concept', 48);
            const advice = typeof ro.advice === 'string' ? ro.advice.trim() : '';
            const priority = ro.priority === 'high' ? ('high' as const) : ('medium' as const);
            if (!advice) return null;
            return { concept, advice, priority };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (recommendations.length === 0) return null;
        return {
          recommendations,
          practiceQuestions: quiz,
          generatedAt: new Date().toISOString(),
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ============================================
   6. LUMEN AI ASSISTANT (Chatbot: Textbook Mode & General AI Mode)
   ============================================ */
const ASSISTANT_SCHEMA = {
  type: 'object',
  properties: {
    answerMarkdown: {
      type: 'string',
      description:
        'Well-structured Markdown answer supporting headings, lists, tables, LaTeX equations ($...$ / $$...$$), and fenced code blocks (```lang). Written strictly in the target language.',
    },
    pageReferences: {
      type: 'array',
      description:
        'Exact textbook page/chapter references cited from the provided document metadata (e.g., "Page 1 — Thermodynamics", "Loaded Excerpt"). Empty array in general mode or if not found.',
      items: { type: 'string' },
    },
    groundedInDocument: {
      type: 'boolean',
      description:
        'True if the answer comes directly from the uploaded textbook document(s); false if answered from general knowledge or not found in the document.',
    },
    suggestedFollowUps: {
      type: 'array',
      description: 'Exactly 3 crisp follow-up questions in the target language.',
      items: { type: 'string' },
    },
  },
  required: ['answerMarkdown', 'pageReferences', 'groundedInDocument', 'suggestedFollowUps'],
};

function stripCodeAndMathForScriptCheck(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .trim();
}

app.post('/api/assistant', async (req: Request, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode : 'textbook';
  const mode: 'textbook' | 'general' = modeRaw === 'general' ? 'general' : 'textbook';
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  if (!message) {
    res.status(400).json({ error: 'Please enter a message for Ask Lumen.' });
    return;
  }
  if (message.length > 2500) {
    res.status(400).json({ error: 'Message is too long. Please keep questions under 2,500 characters.' });
    return;
  }

  const guard = await checkContentAndSubjectGuard(message, 'general_study', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  interface AssistantDocContext {
    subject: string;
    topic: string;
    chapter: string;
    summary: string;
    pageLabels: string[];
    sourceText: string;
  }

  const rawDocs: unknown[] = Array.isArray(req.body?.documents) ? req.body.documents : [];
  const documents: AssistantDocContext[] = rawDocs
    .slice(0, 5)
    .map((d: unknown): AssistantDocContext | null => {
      if (!d || typeof d !== 'object') return null;
      const obj = d as Record<string, unknown>;
      const sourceText = typeof obj.sourceText === 'string' ? obj.sourceText.trim() : '';
      if (!sourceText) return null;
      const subject = sanitizeLabel(obj.subject, 'General Study', 48);
      const topic = sanitizeLabel(obj.topic, '', 72);
      const chapter = sanitizeLabel(obj.chapter, '', 64);
      const summary = typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 450) : '';
      const pageLabels = Array.isArray(obj.pageLabels)
        ? obj.pageLabels.filter((p): p is string => typeof p === 'string' && Boolean(p.trim())).slice(0, 10)
        : [];
      return { subject, topic, chapter, summary, pageLabels, sourceText };
    })
    .filter((d): d is AssistantDocContext => Boolean(d));

  if (mode === 'textbook' && documents.length === 0) {
    res.status(400).json({
      error:
        'No uploaded textbook document is selected. Upload a PDF, scan pages, generate a study set, or switch to General Mode.',
    });
    return;
  }

  const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
  const historyText = historyRaw
    .map((m: unknown) => {
      if (!m || typeof m !== 'object') return '';
      const mo = m as Record<string, unknown>;
      const role = mo.role === 'user' ? 'Student' : 'Ask Lumen';
      const content = typeof mo.content === 'string' ? mo.content.trim().slice(0, 600) : '';
      return content ? `${role}: ${content}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const perDocCharBudget = documents.length <= 1 ? 3000 : 1200;
  const docsBlock = documents
    .map((doc: AssistantDocContext, idx: number) => {
      const headerParts = [
        `Document ${idx + 1}: ${doc.topic || doc.subject}`,
        `Subject: ${doc.subject}`,
        doc.chapter ? `Chapter: ${doc.chapter}` : '',
        doc.pageLabels.length > 0 ? `Available Pages: ${doc.pageLabels.join(', ')}` : 'Page: Loaded Excerpt',
      ].filter(Boolean);
      return `${headerParts.join(' | ')}\n${doc.summary ? `Summary: ${doc.summary}\n` : ''}Content:\n"""\n${doc.sourceText.slice(0, perDocCharBudget)}\n"""`;
    })
    .join('\n\n');

  const modeInstructions =
    mode === 'textbook'
      ? `ACTIVE MODE: UPLOADED TEXTBOOK MODE (STRICTLY GROUNDED)
- Your primary authority is the Uploaded Textbook Document(s) provided below.
- Answer directly using facts, definitions, formulas, and examples from those document(s).
- Populate "pageReferences" with exact page/chapter labels from the document(s) you cited (e.g., "Page 1 — Thermodynamics" or "Loaded Excerpt — Topic Name").
- If the student's question CANNOT be answered from the uploaded textbook document(s), set "groundedInDocument": false, leave "pageReferences": [], and begin your answer by clearly stating (in ${langConfig.name}) that this topic is not covered in the uploaded textbook document(s). Never invent fake textbook quotes or fake page numbers.`
      : `ACTIVE MODE: GENERAL AI MODE
- Answer freely and thoroughly as an expert academic assistant across science, math, humanities, commerce, and programming.
- If uploaded textbook context is also attached below and helpful, you may weave it in and cite its page in "pageReferences"; otherwise set "pageReferences": [] and "groundedInDocument": false.`;

  const systemInstruction = `You are Ask Lumen — a clear, brilliant, multilingual academic study companion inside Lumen Textbook Helper.
OUTPUT LANGUAGE (MANDATORY): Write all explanatory prose, headings, lists, and follow-up questions strictly in ${langConfig.name}. (Keep LaTeX math symbols and programming code standard.)
${modeInstructions}
FORMATTING RULES:
- Use clean Markdown: headings (###), bullet/numbered lists, bold key terms, and tables where helpful.
- Format all mathematical formulas and variables with LaTeX delimiters: $inline$ and $$display$$ (for example: $$F = ma$$ or $$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$).
- Format all code examples inside fenced code blocks with language tags (e.g., \`\`\`python).
- If the student asks for a practice quiz, give 2–3 clear questions with an answer key in a clean collapsible-friendly or structured format.
- Always provide 3 helpful, concise "suggestedFollowUps" in ${langConfig.name}.`;

  const prompt = `Target Output Language: ${langConfig.name}
${docsBlock ? `\nUploaded Textbook Documents:\n${docsBlock}\n` : '\n(No textbook documents attached — General AI Mode)\n'}${historyText ? `\nRecent Conversation History:\n${historyText}\n` : ''}
Student Message: ${message}`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      ASSISTANT_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const answerMarkdown = typeof o.answerMarkdown === 'string' ? o.answerMarkdown.trim() : '';
        if (!answerMarkdown) return null;

        const proseOnly = stripCodeAndMathForScriptCheck(answerMarkdown);
        if (language !== 'en' && proseOnly.length > 25) {
          const range = language === 'bn' ? /[\u0980-\u09FF]/g : /[\u0900-\u097F]/g;
          if (scriptRatio(proseOnly, range) < 0.25) return null;
        }

        const pageReferences = Array.isArray(o.pageReferences)
          ? o.pageReferences.filter((p): p is string => typeof p === 'string' && Boolean(p.trim())).slice(0, 6)
          : [];
        const groundedInDocument =
          typeof o.groundedInDocument === 'boolean' ? o.groundedInDocument : mode === 'textbook';
        const suggestedFollowUps = Array.isArray(o.suggestedFollowUps)
          ? o.suggestedFollowUps.filter((f): f is string => typeof f === 'string' && Boolean(f.trim())).slice(0, 3)
          : [];

        return {
          answerMarkdown,
          pageReferences,
          groundedInDocument,
          suggestedFollowUps,
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ============================================
   7. INTERACTIVE VISUAL LAB & CHRONOLOGY
   ============================================ */
const VALID_VISUAL_SUBJECTS = [
  'physics',
  'biology',
  'geography',
  'chemistry',
  'economics',
  'history',
  'mathematics',
] as const;

const VISUAL_LAB_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short visual lab title (3–6 words).' },
    subjectArea: {
      type: 'string',
      description: 'Strictly one of: "physics", "biology", "geography", "chemistry", "economics", "history", "mathematics".',
    },
    primaryVisual: {
      type: 'string',
      description:
        'Strictly one of: "projectile", "wave", "optics", "circuit", "forces", "photosynthesis", "cell_division", "dna", "neuron", "heart", "tectonics", "water_cycle", "atmosphere", "reaction_energy", "bohr_atom", "supply_demand", "timeline".',
    },
    summary: { type: 'string', description: 'Concise 1–2 sentence visual explanation grounded in the passage.' },
    formulaOrLaw: { type: 'string', description: 'Optional key equation or scientific law from the passage.' },
    xAxis: { type: 'string', description: 'Short X-axis label if plotted.' },
    yAxis: { type: 'string', description: 'Short Y-axis label if plotted.' },
    initialParams: {
      type: 'object',
      properties: {
        angleDeg: { type: 'number', description: 'Launch or incline angle in degrees (15-75) if relevant.' },
        speedMs: { type: 'number', description: 'Initial launch speed in m/s (12-45) if projectile motion.' },
        amplitude: { type: 'number', description: 'Wave amplitude (10-42) if wave.' },
        frequencyHz: { type: 'number', description: 'Wave frequency in Hz (0.5-3) if wave.' },
        voltageV: { type: 'number', description: 'Circuit voltage in V (2-24) if circuit.' },
        resistanceOhm: { type: 'number', description: 'Circuit resistance in Ohms (2-24) if circuit.' },
        focalLengthCm: { type: 'number', description: 'Lens focal length (25-75) if optics.' },
        objectDistCm: { type: 'number', description: 'Object distance (35-145) if optics.' },
        exothermic: { type: 'boolean', description: 'True if exothermic, false if endothermic.' },
        catalyst: { type: 'boolean', description: 'True if catalyst discussed.' },
      },
    },
    annotations: {
      type: 'array',
      description: '3 to 4 key visual callouts grounded strictly in the passage.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Short callout title (2-5 words).' },
          detail: { type: 'string', description: 'Clear 1-sentence explanation grounded in the passage.' },
          stageOrDate: { type: 'string', description: 'Optional short stage, equation symbol, or date label.' },
        },
        required: ['label', 'detail'],
      },
    },
    timelineEvents: {
      type: 'array',
      description: 'Optional 3 to 5 chronological milestones, stages, or sequential events extracted from the passage.',
      items: {
        type: 'object',
        properties: {
          dateOrStep: { type: 'string', description: 'Date, time, or short step label (e.g. "9 May 1857", "t = 0s", "Stage 1").' },
          title: { type: 'string', description: 'Short milestone title (2-5 words).' },
          detail: { type: 'string', description: '1-sentence milestone explanation.' },
          eraOrPhase: { type: 'string', description: 'Optional short era or phase label.' },
        },
        required: ['dateOrStep', 'title', 'detail'],
      },
    },
  },
  required: ['title', 'subjectArea', 'primaryVisual', 'summary', 'annotations'],
};

app.post('/api/visual-lab', async (req: Request, res: Response) => {
  const check = validateInput(req.body?.paragraph);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];
  const subject = sanitizeLabel(req.body?.subject, 'General Study', 48);

  const systemInstruction = `You are a scientific visualization & timeline architect.
OUTPUT LANGUAGE (MANDATORY): Write "title", "summary", "formulaOrLaw", "xAxis", "yAxis", "annotations", and "timelineEvents" strictly in ${langConfig.name}. Keep "subjectArea" and "primaryVisual" as exact lowercase English enum values.
Strict rules:
- Pick the SINGLE most accurate "primaryVisual" simulation for the passage:
  * Physics: "projectile", "wave", "optics", "circuit", "forces"
  * Biology: "photosynthesis", "cell_division", "dna", "neuron", "heart"
  * Geography: "tectonics", "water_cycle", "atmosphere"
  * Chemistry: "reaction_energy", "bohr_atom"
  * Economics: "supply_demand"
  * History / Sequential Chronicle: "timeline"
- Extract 3-4 accurate visual callouts in "annotations" strictly grounded in the passage.
- Include 3-5 "timelineEvents" whenever the passage describes historical events, sequential stages, or time-based steps (e.g. launch -> ascent -> apex -> landing in projectile motion, or chronological historical dates).`;

  const prompt = `Target Language: ${langConfig.name}\nSubject: ${subject}\n\nTextbook Paragraph:\n"""\n${check.text}\n"""\n\nMatch the passage to the best interactive scientific animation/graph and optional chronological timeline.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      VISUAL_LAB_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, subject, 72);
        const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
        const subjRaw = typeof o.subjectArea === 'string' ? o.subjectArea.trim().toLowerCase() : '';
        const visRaw = typeof o.primaryVisual === 'string' ? o.primaryVisual.trim().toLowerCase() : '';
        const subjectArea = VALID_VISUAL_SUBJECTS.includes(subjRaw as (typeof VALID_VISUAL_SUBJECTS)[number])
          ? subjRaw
          : 'physics';
        const primaryVisual = VALID_SCIENCE_KINDS.includes(visRaw as ScienceSimulationKind)
          ? (visRaw as ScienceSimulationKind)
          : 'projectile';

        const annRaw = Array.isArray(o.annotations) ? o.annotations : [];
        const annotations = annRaw
          .slice(0, 4)
          .map((a) => {
            if (!a || typeof a !== 'object') return null;
            const ao = a as Record<string, unknown>;
            const label = sanitizeLabel(ao.label, '', 52);
            const detail = typeof ao.detail === 'string' ? ao.detail.trim() : '';
            const stageOrDate = sanitizeLabel(ao.stageOrDate, '', 28);
            if (!label || !detail) return null;
            return { label, detail, ...(stageOrDate ? { stageOrDate } : {}) };
          })
          .filter((item): item is { label: string; detail: string; stageOrDate?: string } => Boolean(item));

        if (!title || !summary || annotations.length < 2) return null;
        if (!hasExpectedScript(`${title} ${summary}`, language)) return null;

        const tlRaw = Array.isArray(o.timelineEvents) ? o.timelineEvents : [];
        const timelineEvents = tlRaw
          .slice(0, 5)
          .map((ev, idx) => {
            if (!ev || typeof ev !== 'object') return null;
            const eo = ev as Record<string, unknown>;
            const dateOrStep = sanitizeLabel(eo.dateOrStep, `Step ${idx + 1}`, 24);
            const evTitle = sanitizeLabel(eo.title, '', 52);
            const detail = typeof eo.detail === 'string' ? eo.detail.trim() : '';
            const eraOrPhase = sanitizeLabel(eo.eraOrPhase, '', 36);
            if (!evTitle || !detail) return null;
            return {
              dateOrStep,
              title: evTitle,
              detail,
              ...(eraOrPhase ? { eraOrPhase } : {}),
            };
          })
          .filter((ev): ev is NonNullable<typeof ev> => Boolean(ev));

        const paramsObj =
          o.initialParams && typeof o.initialParams === 'object'
            ? (o.initialParams as Record<string, unknown>)
            : {};

        return {
          title,
          subjectArea,
          primaryVisual,
          summary,
          formulaOrLaw: sanitizeLabel(o.formulaOrLaw, '', 80) || undefined,
          xAxis: sanitizeLabel(o.xAxis, '', 36) || undefined,
          yAxis: sanitizeLabel(o.yAxis, '', 36) || undefined,
          initialParams: {
            ...(typeof paramsObj.angleDeg === 'number' ? { angleDeg: paramsObj.angleDeg } : {}),
            ...(typeof paramsObj.speedMs === 'number' ? { speedMs: paramsObj.speedMs } : {}),
            ...(typeof paramsObj.amplitude === 'number' ? { amplitude: paramsObj.amplitude } : {}),
            ...(typeof paramsObj.frequencyHz === 'number' ? { frequencyHz: paramsObj.frequencyHz } : {}),
            ...(typeof paramsObj.voltageV === 'number' ? { voltageV: paramsObj.voltageV } : {}),
            ...(typeof paramsObj.resistanceOhm === 'number'
              ? { resistanceOhm: paramsObj.resistanceOhm }
              : {}),
            ...(typeof paramsObj.focalLengthCm === 'number'
              ? { focalLengthCm: paramsObj.focalLengthCm }
              : {}),
            ...(typeof paramsObj.objectDistCm === 'number'
              ? { objectDistCm: paramsObj.objectDistCm }
              : {}),
            ...(typeof paramsObj.exothermic === 'boolean' ? { exothermic: paramsObj.exothermic } : {}),
            ...(typeof paramsObj.catalyst === 'boolean' ? { catalyst: paramsObj.catalyst } : {}),
          },
          annotations,
          ...(timelineEvents.length >= 2 ? { timelineEvents } : {}),
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const ACTUAL_GRAPH_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short graph title (3-7 words).' },
    xLabel: { type: 'string', description: 'X axis quantity name.' },
    yLabel: { type: 'string', description: 'Y axis quantity name.' },
    xUnit: { type: 'string', description: 'Optional short unit e.g. "m", "s", "rad".' },
    yUnit: { type: 'string', description: 'Optional short unit e.g. "m", "m/s", "kJ".' },
    xMin: { type: 'number' },
    xMax: { type: 'number' },
    yMin: { type: 'number' },
    yMax: { type: 'number' },
    referenceSlopeDeg: {
      type: 'number',
      description: 'Optional inclined plane angle in degrees (positive for up-slope, negative for down-slope) if plotting projectile on inclined plane.',
    },
    series: {
      type: 'array',
      description: '1 to 3 mathematical/scientific curves, each with 12 to 28 accurately sampled (x,y) points.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          dashed: { type: 'boolean' },
          points: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
              },
              required: ['x', 'y'],
            },
          },
        },
        required: ['id', 'label', 'points'],
      },
    },
    keyPoints: {
      type: 'array',
      description: '1 to 4 highlighted points like Peak, Range, Impact, or Equilibrium.',
      items: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          y: { type: 'number' },
          label: { type: 'string' },
        },
        required: ['x', 'y'],
      },
    },
    caption: { type: 'string' },
  },
  required: ['title', 'xLabel', 'yLabel', 'xMin', 'xMax', 'yMin', 'yMax', 'series'],
};

const SCHEMATIC_SCHEMA = {
  type: 'object',
  properties: {
    kind: {
      type: 'string',
      description:
        'Strictly one of: "inclined_projectile", "kinematics_vectors", "forces_incline", "optics_ray", "circuit_loop", "reaction_profile", "bio_process", "custom_concept".',
    },
    title: { type: 'string' },
    summary: { type: 'string' },
    formula: { type: 'string' },
    parts: {
      type: 'array',
      description: '3 to 4 labeled schematic parts or vector components.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          detail: { type: 'string' },
          badge: { type: 'string' },
        },
        required: ['id', 'label'],
      },
    },
  },
  required: ['kind', 'title', 'summary', 'parts'],
};

const VALID_SCHEMATIC_KINDS = [
  'inclined_projectile',
  'kinematics_vectors',
  'forces_incline',
  'optics_ray',
  'circuit_loop',
  'reaction_profile',
  'bio_process',
  'custom_concept',
] as const;

function matchesInclinedContext(contextText: string): boolean {
  return /\b(inclin\w*|slope\w*|ramp\w*|wedge\w*|tilted\s+plane|rough\s+plane|smooth\s+plane|up\s+the\s+plane|down\s+the\s+plane)\b/i.test(
    contextText
  );
}

function matchesOpticsContext(contextText: string): boolean {
  return /\b(lens\w*|mirror\w*|optic\w*|ray\w*|focal|refract\w*|reflect\w*|prism|snell|magnification|convex|concave|aperture)\b/i.test(
    contextText
  );
}

function matchesCircuitContext(contextText: string): boolean {
  return /\b(circuit\w*|resistor\w*|resistance|ohm\w*|volt\w*|current|amp\w*|battery|emf|capacitor\w*|inductor\w*|kirchhoff|wheatstone|series|parallel|rc\s+circuit|rlc)\b/i.test(
    contextText
  );
}

function matchesKinematicsLineContext(contextText: string): boolean {
  return /\b(kinematic\w*|uniform\s+accel|constant\s+accel|straight[\s-]line|v\s*=\s*u\s*\+\s*at|s\s*=\s*ut|displacement|final\s+velocity|initial\s+velocity|stopping\s+distance)\b/i.test(
    contextText
  );
}

function normalizeActualGraph(raw: unknown, contextText = '') {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  const title = sanitizeLabel(g.title, 'Plotted Coordinate Graph', 80);
  const xLabel = sanitizeLabel(g.xLabel, 'x', 40);
  const yLabel = sanitizeLabel(g.yLabel, 'y', 40);
  const rawSeries = Array.isArray(g.series) ? g.series : [];
  const series = rawSeries
    .slice(0, 3)
    .map((s, idx) => {
      if (!s || typeof s !== 'object') return null;
      const so = s as Record<string, unknown>;
      const ptsRaw = Array.isArray(so.points) ? so.points : [];
      const points = ptsRaw
        .map((p) => {
          if (!p || typeof p !== 'object') return null;
          const po = p as Record<string, unknown>;
          if (typeof po.x !== 'number' || typeof po.y !== 'number') return null;
          if (!Number.isFinite(po.x) || !Number.isFinite(po.y)) return null;
          return { x: Number(po.x.toFixed(3)), y: Number(po.y.toFixed(3)) };
        })
        .filter((p): p is { x: number; y: number } => Boolean(p));
      if (points.length < 2) return null;
      return {
        id: sanitizeLabel(so.id, `series-${idx + 1}`, 24),
        label: sanitizeLabel(so.label, `Curve ${idx + 1}`, 40),
        dashed: Boolean(so.dashed),
        points,
      };
    })
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  if (series.length === 0) return null;

  const allX = series.flatMap((s) => s.points.map((p) => p.x));
  const allY = series.flatMap((s) => s.points.map((p) => p.y));
  const computedXMin = Math.min(...allX);
  const computedXMax = Math.max(...allX);
  const computedYMin = Math.min(...allY);
  const computedYMax = Math.max(...allY);

  const xMin = typeof g.xMin === 'number' && Number.isFinite(g.xMin) ? g.xMin : computedXMin;
  const xMax = typeof g.xMax === 'number' && Number.isFinite(g.xMax) ? g.xMax : computedXMax;
  const yMin = typeof g.yMin === 'number' && Number.isFinite(g.yMin) ? g.yMin : computedYMin;
  const yMax = typeof g.yMax === 'number' && Number.isFinite(g.yMax) ? g.yMax : computedYMax;

  const keyPoints = (Array.isArray(g.keyPoints) ? g.keyPoints : [])
    .slice(0, 5)
    .map((kp) => {
      if (!kp || typeof kp !== 'object') return null;
      const kpo = kp as Record<string, unknown>;
      if (typeof kpo.x !== 'number' || typeof kpo.y !== 'number') return null;
      if (!Number.isFinite(kpo.x) || !Number.isFinite(kpo.y)) return null;
      return {
        x: Number(kpo.x.toFixed(3)),
        y: Number(kpo.y.toFixed(3)),
        ...(typeof kpo.label === 'string' && kpo.label.trim()
          ? { label: sanitizeLabel(kpo.label, '', 36) }
          : {}),
      };
    })
    .filter((kp): kp is NonNullable<typeof kp> => Boolean(kp));

  return {
    title,
    xLabel,
    yLabel,
    xUnit: sanitizeLabel(g.xUnit, '', 16) || undefined,
    yUnit: sanitizeLabel(g.yUnit, '', 16) || undefined,
    xMin: xMin < xMax ? xMin : computedXMin,
    xMax: xMax > xMin ? xMax : computedXMax + 1,
    yMin: yMin < yMax ? yMin : computedYMin,
    yMax: yMax > yMin ? yMax : computedYMax + 1,
    ...(typeof g.referenceSlopeDeg === 'number' &&
    Number.isFinite(g.referenceSlopeDeg) &&
    (!contextText || matchesInclinedContext(contextText))
      ? { referenceSlopeDeg: g.referenceSlopeDeg }
      : {}),
    series,
    ...(keyPoints.length > 0 ? { keyPoints } : {}),
    caption: typeof g.caption === 'string' ? g.caption.trim() || undefined : undefined,
  };
}

function normalizeSchematic(raw: unknown, contextText = '') {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const rawKind = typeof s.kind === 'string' ? s.kind.trim().toLowerCase() : '';
  let kind = VALID_SCHEMATIC_KINDS.includes(rawKind as (typeof VALID_SCHEMATIC_KINDS)[number])
    ? rawKind
    : 'custom_concept';

  // Hard guard: never render a fixed cartoon template (especially inclined plane) if the user's question doesn't describe it!
  if (contextText) {
    if ((kind === 'inclined_projectile' || kind === 'forces_incline') && !matchesInclinedContext(contextText)) {
      kind = 'custom_concept';
    } else if (kind === 'optics_ray' && !matchesOpticsContext(contextText)) {
      kind = 'custom_concept';
    } else if (kind === 'circuit_loop' && !matchesCircuitContext(contextText)) {
      kind = 'custom_concept';
    } else if (kind === 'kinematics_vectors' && !matchesKinematicsLineContext(contextText)) {
      kind = 'custom_concept';
    }
  }
  const title = sanitizeLabel(s.title, 'Scientific Diagram', 72);
  const summary = typeof s.summary === 'string' ? s.summary.trim() : '';
  const partsRaw = Array.isArray(s.parts) ? s.parts : [];
  const parts = partsRaw
    .slice(0, 6)
    .map((p, idx) => {
      if (!p || typeof p !== 'object') return null;
      const po = p as Record<string, unknown>;
      const label = sanitizeLabel(po.label, '', 48);
      if (!label) return null;
      return {
        id: sanitizeLabel(po.id, `part-${idx + 1}`, 24),
        label,
        detail: typeof po.detail === 'string' ? po.detail.trim() || undefined : undefined,
        badge: sanitizeLabel(po.badge, '', 24) || undefined,
      };
    })
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  if (!summary || parts.length === 0) return null;
  return {
    kind,
    title,
    summary,
    formula: sanitizeLabel(s.formula, '', 96) || undefined,
    parts,
  };
}

const DIAGRAM_GRAPH_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subject: { type: 'string' },
    summary: { type: 'string' },
    formula: { type: 'string' },
    graph: ACTUAL_GRAPH_SCHEMA,
    schematic: SCHEMATIC_SCHEMA,
  },
  required: ['title', 'subject', 'summary', 'graph', 'schematic'],
};

app.post('/api/diagram-graph', async (req: Request, res: Response) => {
  const topicRaw = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const conditionRaw =
    typeof req.body?.conditionOrEquation === 'string' ? req.body.conditionOrEquation.trim() : '';
  const combined = `${topicRaw} ${conditionRaw}`.trim();
  if (combined.length < 3 || combined.length > 1500) {
    res.status(400).json({ error: 'Please enter a topic, equation, or scientific condition.' });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(combined, 'general_study', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const systemInstruction = `You are an all-subject academic graph and diagram generator strictly for educational study material.
OUTPUT LANGUAGE (MANDATORY): Write all titles, summaries, axis labels, series labels, and diagram labels in ${langConfig.name}. Keep enum keys exact lowercase English.
SAFETY: Never generate vulgar, explicit, offensive, or non-educational content.
Requirements:
- Support ANY academic subject: Physics, Chemistry, Biology, Mathematics, Statistics, Economics (supply/demand, elasticity, cost/revenue, break-even, Phillips curve), Commerce/Accountancy (compound interest, depreciation, profit/loss), Geography (climate, demographic transition, river profile), History (chronological growth/phases), Computer Science (Big-O complexity, algorithm steps), Psychology (learning/forgetting curve, normal distribution), and Literature (narrative tension / plot arc).
- Calculate 15 to 24 mathematically/conceptually ACCURATE (x, y) sample points for "graph.series" using exact formulas or well-known classroom curves.
- For projectile motion on an inclined plane ONLY (never for flat/unrelated questions!), set "referenceSlopeDeg" and sample the true parabola y(x).
- Provide clean min/max bounds and 2-3 "keyPoints" (Peak, Range, Intercept, Equilibrium, Break-even, Inflection, Climax).
- For "schematic.kind", choose "inclined_projectile" or "forces_incline" ONLY if the user explicitly mentions an inclined plane/ramp/slope; otherwise use "custom_concept" (or exact matching template like "optics_ray" / "circuit_loop").`;

  const prompt = `Target Language: ${langConfig.name}
Study Topic / Subject Concept: ${topicRaw || 'Custom Academic Query'}
Given Equations / Data / Conditions: ${conditionRaw || 'Standard classroom parameters'}

Produce BOTH a numerically plotted coordinate graph and a labeled explanatory diagram that strictly matches THIS exact study topic.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      DIAGRAM_GRAPH_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const graph = normalizeActualGraph(o.graph, combined);
        const schematic = normalizeSchematic(o.schematic, combined);
        const title = sanitizeLabel(o.title, topicRaw || 'Diagram & Graph', 80);
        const subject = sanitizeLabel(o.subject, 'Science', 40);
        const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
        if (!graph || !schematic || !summary) return null;
        if (!hasExpectedScript(`${title} ${summary}`, language)) return null;
        return {
          title,
          subject,
          summary,
          formula: sanitizeLabel(o.formula, '', 96) || undefined,
          graph,
          schematic,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

/* ------------------------------------------------------------------
   Custom Labeled Textbook Diagrams (free-tier declarative SVG JSON)
------------------------------------------------------------------ */
const TD_SAFE_HEX_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|none)$/;
const SAFE_PATH_D_RE = /^[MmLlHhVvCcSsQqTtZzAa0-9\s,.\-+eE]+$/;
const SAFE_POINTS_RE = /^[0-9\s,.\-+]+$/;
const VALID_DIAGRAM_CATEGORIES = new Set([
  'biology',
  'geography',
  'physics',
  'chemistry',
  'mathematics',
  'economics_commerce',
  'history_civics',
  'computer_science',
  'literature',
  'other',
]);
const VALID_SHAPE_KINDS = new Set([
  'rect',
  'circle',
  'ellipse',
  'line',
  'path',
  'polygon',
  'polyline',
  'text',
]);

function clampDiagramNum(raw: unknown, min: number, max: number): number | undefined {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
}

function sanitizeDiagramColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return TD_SAFE_HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

const TEXTBOOK_DIAGRAM_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subject: {
      type: 'string',
      enum: [
        'biology',
        'geography',
        'physics',
        'chemistry',
        'mathematics',
        'economics_commerce',
        'history_civics',
        'computer_science',
        'literature',
        'other',
      ],
    },
    subtitle: { type: 'string' },
    bgColor: { type: 'string' },
    shapes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          kind: {
            type: 'string',
            enum: ['rect', 'circle', 'ellipse', 'line', 'path', 'polygon', 'polyline', 'text'],
          },
          x: { type: 'number' },
          y: { type: 'number' },
          w: { type: 'number' },
          h: { type: 'number' },
          rx: { type: 'number' },
          cx: { type: 'number' },
          cy: { type: 'number' },
          r: { type: 'number' },
          ry: { type: 'number' },
          x1: { type: 'number' },
          y1: { type: 'number' },
          x2: { type: 'number' },
          y2: { type: 'number' },
          d: { type: 'string' },
          points: { type: 'string' },
          text: { type: 'string' },
          fontSize: { type: 'number' },
          align: { type: 'string', enum: ['start', 'middle', 'end'] },
          fill: { type: 'string' },
          stroke: { type: 'string' },
          strokeWidth: { type: 'number' },
          opacity: { type: 'number' },
          dashed: { type: 'boolean' },
          arrowEnd: { type: 'boolean' },
          arrowStart: { type: 'boolean' },
        },
        required: ['kind'],
      },
    },
    labels: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          partId: { type: 'string' },
          label: { type: 'string' },
          description: { type: 'string' },
          targetX: { type: 'number' },
          targetY: { type: 'number' },
          labelX: { type: 'number' },
          labelY: { type: 'number' },
          side: { type: 'string', enum: ['left', 'right'] },
        },
        required: ['label', 'description', 'targetX', 'targetY', 'labelX', 'labelY', 'side'],
      },
    },
    legend: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          color: { type: 'string' },
          label: { type: 'string' },
        },
        required: ['color', 'label'],
      },
    },
    keyPoints: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['title', 'subject', 'subtitle', 'shapes', 'labels', 'keyPoints'],
};

app.post('/api/textbook-diagram', async (req: Request, res: Response) => {
  const topicRaw = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const detailsRaw = typeof req.body?.details === 'string' ? req.body.details.trim() : '';
  const combined = `${topicRaw} ${detailsRaw}`.trim();

  if (combined.length < 3 || combined.length > 1800) {
    res.status(400).json({ error: 'Please describe the textbook diagram you want to draw (e.g. Human Kidney, Parts of a Flower, Volcano Cross-Section).' });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(combined, 'general_study', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const systemInstruction = `You are a master textbook illustrator designing clean, academically accurate 2D vector diagrams for ANY school/college subject (Biology, Geography, Physics, Chemistry, Mathematics, Economics, Commerce/Accountancy, History, Civics, Computer Science, Literature, Psychology) on an 800 x 520 canvas.
SAFETY: Strictly educational study diagrams only. Never draw vulgar, explicit, suggestive, violent-gore, or non-academic imagery.
OUTPUT LANGUAGE (MANDATORY): Write "title", "subtitle", "labels[].label", "labels[].description", "legend[].label", and "keyPoints" strictly in ${langConfig.name}. Keep enum keys exact lowercase English.

CANVAS & COMPOSITION RULES (800 x 520 viewBox):
- Draw the main diagram centered strictly inside x: 200..600, y: 60..460 so outer margins stay completely clear for callout labels!
- Left callout labels: place at labelX = 160 (side: "left"), spaced vertically between y = 85..435 (at least 50px apart so badges never overlap).
- Right callout labels: place at labelX = 640 (side: "right"), spaced vertically between y = 85..435 (at least 50px apart so badges never overlap).
- Each label's (targetX, targetY) MUST sit directly on the actual drawn organ/part/layer inside x: 200..600, y: 60..460!
- Include 12 to 28 layered shapes (ordered back-to-front: outlines/backgrounds first, interior chambers/layers/tubes/apparatus next, fine details/arrows last).
- Give important labeled parts an "id" matching "labels[].partId" so clicking highlights that part interactively.
- Use ONLY valid hex colors (#RRGGBB) or "none" with clear textbook contrast (soft warm paper/tint fills, dark crisp strokes like #202b43 or #3b2a22, meaningful accents: oxygenated #d94a4a, deoxygenated #3a6ea5, water #4da6d6, heat #e87a24, plant #4d9a51, earth/soil #8c5d3c).
- Use "bgColor": "#fdfaf3".
- For smooth anatomical organs, apparatus curves, vessels, and geological layers, prefer crisp SVG "path" commands (M, L, C, Q, Z), "ellipse", "circle", "rect", and "polygon" with realistic proportions.
- Never place duplicate overlapping text inside shapes; put all part names inside "labels" (5 to 8 key labeled parts) so students can toggle labels off to quiz themselves.
- Provide 2 to 4 concise "keyPoints" for exam revision and an optional 2 to 4 item "legend".`;

  const prompt = `Target Language: ${langConfig.name}
Diagram Topic: ${topicRaw || combined.slice(0, 120)}
Extra Details / Passage Context: ${detailsRaw || 'Standard school/college textbook labeled diagram'}

Draw a clear, accurate, richly layered labeled textbook diagram on the 800x520 canvas.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      TEXTBOOK_DIAGRAM_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, topicRaw || 'Textbook Diagram', 80);
        const subtitle = typeof o.subtitle === 'string' ? o.subtitle.trim().slice(0, 220) : '';
        const subjRaw = typeof o.subject === 'string' ? o.subject.trim().toLowerCase() : 'other';
        const subject = VALID_DIAGRAM_CATEGORIES.has(subjRaw) ? subjRaw : 'other';
        const bgColor = sanitizeDiagramColor(o.bgColor, '#fdfaf3');

        const rawShapes = Array.isArray(o.shapes) ? o.shapes : [];
        const shapes = rawShapes
          .slice(0, 36)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const s = item as Record<string, unknown>;
            const kind = typeof s.kind === 'string' ? s.kind.trim().toLowerCase() : '';
            if (!VALID_SHAPE_KINDS.has(kind)) return null;
            const base: Record<string, unknown> = {
              kind,
              fill: sanitizeDiagramColor(s.fill, 'none'),
              stroke: sanitizeDiagramColor(s.stroke, '#202b43'),
              strokeWidth: clampDiagramNum(s.strokeWidth, 0, 10) ?? 1.8,
              opacity: clampDiagramNum(s.opacity, 0.05, 1) ?? 1,
            };
            if (typeof s.id === 'string' && s.id.trim()) {
              base.id = s.id.trim().slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '');
            }
            if (s.dashed === true) base.dashed = true;
            if (s.arrowEnd === true) base.arrowEnd = true;
            if (s.arrowStart === true) base.arrowStart = true;

            if (kind === 'rect') {
              const x = clampDiagramNum(s.x, -40, 820);
              const y = clampDiagramNum(s.y, -40, 540);
              const w = clampDiagramNum(s.w, 1, 820);
              const h = clampDiagramNum(s.h, 1, 540);
              if (x === undefined || y === undefined || w === undefined || h === undefined) return null;
              base.x = x;
              base.y = y;
              base.w = w;
              base.h = h;
              const rx = clampDiagramNum(s.rx, 0, 120);
              if (rx !== undefined) base.rx = rx;
            } else if (kind === 'circle') {
              const cx = clampDiagramNum(s.cx, -20, 820);
              const cy = clampDiagramNum(s.cy, -20, 540);
              const r = clampDiagramNum(s.r, 1, 280);
              if (cx === undefined || cy === undefined || r === undefined) return null;
              base.cx = cx;
              base.cy = cy;
              base.r = r;
            } else if (kind === 'ellipse') {
              const cx = clampDiagramNum(s.cx, -20, 820);
              const cy = clampDiagramNum(s.cy, -20, 540);
              const rx = clampDiagramNum(s.rx, 1, 360);
              const ry = clampDiagramNum(s.ry, 1, 260);
              if (cx === undefined || cy === undefined || rx === undefined || ry === undefined) return null;
              base.cx = cx;
              base.cy = cy;
              base.rx = rx;
              base.ry = ry;
            } else if (kind === 'line') {
              const x1 = clampDiagramNum(s.x1, -20, 820);
              const y1 = clampDiagramNum(s.y1, -20, 540);
              const x2 = clampDiagramNum(s.x2, -20, 820);
              const y2 = clampDiagramNum(s.y2, -20, 540);
              if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) return null;
              base.x1 = x1;
              base.y1 = y1;
              base.x2 = x2;
              base.y2 = y2;
            } else if (kind === 'path') {
              const d = typeof s.d === 'string' ? s.d.trim() : '';
              if (!d || d.length > 1600 || !SAFE_PATH_D_RE.test(d)) return null;
              base.d = d;
            } else if (kind === 'polygon' || kind === 'polyline') {
              const pts = typeof s.points === 'string' ? s.points.trim() : '';
              if (!pts || pts.length > 1200 || !SAFE_POINTS_RE.test(pts)) return null;
              base.points = pts;
            } else if (kind === 'text') {
              const x = clampDiagramNum(s.x, 10, 790);
              const y = clampDiagramNum(s.y, 14, 510);
              const text = typeof s.text === 'string' ? s.text.trim().slice(0, 60) : '';
              if (x === undefined || y === undefined || !text) return null;
              base.x = x;
              base.y = y;
              base.text = text;
              base.fontSize = clampDiagramNum(s.fontSize, 9, 26) ?? 12;
              base.align = s.align === 'start' || s.align === 'end' ? s.align : 'middle';
            }
            return base;
          })
          .filter(Boolean);

        const rawLabels = Array.isArray(o.labels) ? o.labels : [];
        const labels = rawLabels
          .slice(0, 12)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const l = item as Record<string, unknown>;
            const label = sanitizeLabel(l.label, '', 42);
            const description = typeof l.description === 'string' ? l.description.trim().slice(0, 220) : '';
            const targetX = clampDiagramNum(l.targetX, 160, 640);
            const targetY = clampDiagramNum(l.targetY, 40, 480);
            const side: 'left' | 'right' = l.side === 'right' ? 'right' : 'left';
            const labelX = clampDiagramNum(l.labelX, 20, 780) ?? (side === 'left' ? 160 : 640);
            const labelY = clampDiagramNum(l.labelY, 50, 470) ?? 90 + idx * 48;
            if (!label || !description || targetX === undefined || targetY === undefined) return null;
            return {
              id: typeof l.id === 'string' && l.id.trim() ? l.id.trim().slice(0, 32) : `lbl-${idx + 1}`,
              partId:
                typeof l.partId === 'string' && l.partId.trim()
                  ? l.partId.trim().slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '')
                  : undefined,
              label,
              description,
              targetX,
              targetY,
              labelX,
              labelY,
              side,
            };
          })
          .filter(Boolean);

        if (shapes.length < 5 || labels.length < 2) return null;

        const legend = Array.isArray(o.legend)
          ? o.legend
              .slice(0, 6)
              .map((item) => {
                if (!item || typeof item !== 'object') return null;
                const lg = item as Record<string, unknown>;
                const label = sanitizeLabel(lg.label, '', 40);
                if (!label) return null;
                return { color: sanitizeDiagramColor(lg.color, '#641c32'), label };
              })
              .filter(Boolean)
          : undefined;

        const keyPoints = Array.isArray(o.keyPoints)
          ? o.keyPoints
              .filter((p): p is string => typeof p === 'string' && Boolean(p.trim()))
              .map((p) => p.trim().slice(0, 220))
              .slice(0, 5)
          : [];

        if (!hasExpectedScript(`${title} ${subtitle}`, language)) return null;

        return {
          id: `td-${Date.now()}`,
          title,
          subject,
          subtitle: subtitle || `Labeled textbook diagram of ${title}.`,
          bgColor,
          shapes,
          labels,
          legend,
          keyPoints,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const SOLVE_QUESTION_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short problem title (4-8 words).' },
    detectedTopic: { type: 'string', description: 'e.g. "Projectile on Inclined Plane", "Kinematics".' },
    needsMoreInfo: {
      type: 'boolean',
      description: 'True if key numeric values required to compute exact numeric answers are missing from the prompt/givens/comments.',
    },
    clarifyingQuestion: {
      type: 'string',
      description: 'Polite short question explaining what extra values/conditions are needed if needsMoreInfo is true.',
    },
    missingRequirements: {
      type: 'array',
      description: 'Specific missing input parameters to prompt the user for (0 to 4 items).',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          unit: { type: 'string' },
          reason: { type: 'string' },
          example: { type: 'string' },
        },
        required: ['key', 'label', 'reason'],
      },
    },
    summaryAnswer: {
      type: 'string',
      description: 'Direct concise final answer (either computed numeric results or symbolic derivation if waiting for missing numbers).',
    },
    results: {
      type: 'array',
      description: '2 to 6 key computed quantities or symbolic expressions.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          unit: { type: 'string' },
          formula: { type: 'string' },
        },
        required: ['label', 'value'],
      },
    },
    formulasUsed: {
      type: 'array',
      items: { type: 'string' },
    },
    steps: {
      type: 'array',
      description: '3 to 6 logical step-by-step derivation steps.',
      items: {
        type: 'object',
        properties: {
          stepNumber: { type: 'number' },
          title: { type: 'string' },
          expression: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['stepNumber', 'title', 'explanation'],
      },
    },
    graph: ACTUAL_GRAPH_SCHEMA,
    schematic: SCHEMATIC_SCHEMA,
    exactDiagram: {
      type: 'object',
      description: 'Optional exact coordinate/vector/FBD diagram matching the exact question (using axis bounds xMin..xMax, yMin..yMax, curves with optional shaded fillUnder, and shapes like arrow/box/circle/polygon/dot/pole).',
      properties: {
        title: { type: 'string' },
        subtitle: { type: 'string' },
        kind: { type: 'string', enum: ['fbd', 'complex_plane', 'calculus_integral', 'calculus_tangent', 'limits_continuity', 'differential_eq', 'physics_setup', 'geometry'] },
        axis: {
          type: 'object',
          properties: {
            xMin: { type: 'number' },
            xMax: { type: 'number' },
            yMin: { type: 'number' },
            yMax: { type: 'number' },
            xLabel: { type: 'string' },
            yLabel: { type: 'string' },
            showGrid: { type: 'boolean' },
            isComplexPlane: { type: 'boolean' },
          },
          required: ['xMin', 'xMax', 'yMin', 'yMax', 'xLabel', 'yLabel'],
        },
        curves: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              color: { type: 'string' },
              dashed: { type: 'boolean' },
              showArrow: { type: 'boolean' },
              fillUnder: {
                type: 'object',
                properties: {
                  xStart: { type: 'number' },
                  xEnd: { type: 'number' },
                  color: { type: 'string' },
                },
                required: ['xStart', 'xEnd'],
              },
              points: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { x: { type: 'number' }, y: { type: 'number' } },
                  required: ['x', 'y'],
                },
              },
            },
            required: ['label', 'points'],
          },
        },
        shapes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['arrow', 'line', 'dashed_line', 'box', 'circle', 'polygon', 'dot', 'open_dot', 'pole'] },
              x: { type: 'number' },
              y: { type: 'number' },
              x2: { type: 'number' },
              y2: { type: 'number' },
              w: { type: 'number' },
              h: { type: 'number' },
              r: { type: 'number' },
              points: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { x: { type: 'number' }, y: { type: 'number' } },
                  required: ['x', 'y'],
                },
              },
              rotationDeg: { type: 'number' },
              color: { type: 'string' },
              fill: { type: 'string' },
              dashed: { type: 'boolean' },
              label: { type: 'string' },
            },
            required: ['type', 'x', 'y'],
          },
        },
        annotations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              text: { type: 'string' },
              color: { type: 'string' },
              align: { type: 'string', enum: ['start', 'middle', 'end'] },
            },
            required: ['x', 'y', 'text'],
          },
        },
        legend: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              color: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['label', 'color'],
          },
        },
        caption: { type: 'string' },
      },
      required: ['title', 'kind', 'axis'],
    },
    suggestedScienceVisual: {
      type: 'string',
      description:
        'Optional matching interactive simulator from VALID_SCIENCE_KINDS e.g. "inclined_projectile", "projectile", "forces", "optics", "circuit", "reaction_energy", "supply_demand".',
    },
  },
  required: ['title', 'detectedTopic', 'needsMoreInfo', 'missingRequirements', 'summaryAnswer', 'results', 'formulasUsed', 'steps'],
};

app.post('/api/solve-question', async (req: Request, res: Response) => {
  const gist = typeof req.body?.gist === 'string' ? req.body.gist.trim() : '';
  const topic = sanitizeLabel(req.body?.topic, 'Auto-Detect', 56);
  const comments = typeof req.body?.comments === 'string' ? req.body.comments.trim() : '';
  const wantWhat = typeof req.body?.wantWhat === 'string' ? req.body.wantWhat.trim() : '';
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const givensRaw = Array.isArray(req.body?.givens) ? req.body.givens : [];
  const givensText = givensRaw
    .slice(0, 12)
    .map((g: unknown) => {
      if (!g || typeof g !== 'object') return '';
      const go = g as Record<string, unknown>;
      const sym = typeof go.symbol === 'string' ? go.symbol.trim() : '';
      const val = typeof go.value === 'string' ? go.value.trim() : '';
      const unit = typeof go.unit === 'string' ? go.unit.trim() : '';
      return sym && val ? `${sym} = ${val}${unit ? ` ${unit}` : ''}` : '';
    })
    .filter(Boolean)
    .join(', ');

  const clarifyingRaw =
    req.body?.clarifyingValues && typeof req.body.clarifyingValues === 'object'
      ? (req.body.clarifyingValues as Record<string, unknown>)
      : {};
  const clarifyingText = Object.entries(clarifyingRaw)
    .filter(([, v]) => typeof v === 'string' && v.trim())
    .map(([k, v]) => `${k} = ${String(v).trim()}`)
    .join(', ');

  const combinedInput = `${gist} ${givensText} ${comments} ${clarifyingText}`.trim();
  if (combinedInput.length < 4 || combinedInput.length > 4000) {
    res.status(400).json({ error: 'Please enter your question gist or given conditions to solve.' });
    return;
  }

  const guard = await checkContentAndSubjectGuard(combinedInput, 'stem_solver', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const requestedOutputs = Array.isArray(req.body?.requestedOutputs)
    ? req.body.requestedOutputs.filter((x: unknown): x is string => typeof x === 'string')
    : ['steps', 'numeric', 'graph', 'diagram'];

  const systemInstruction = `You are Lumen Problem & Condition Solver, an expert STEM & analytical tutor.
OUTPUT LANGUAGE (MANDATORY): Write all titles, explanations, clarifying questions, labels, and summaries strictly in ${langConfig.name}. Keep enum keys ("kind", "suggestedScienceVisual") in exact lowercase English.

CRITICAL BEHAVIOR:
1. Read the Question Gist, Given Parameters, Additional Conditions/Comments, and Clarifying Inputs carefully.
2. Check if critical numerical parameters are missing to compute the exact requested output (e.g., for projectile on inclined plane, we need initial speed v0, launch angle, and incline angle; for "time t is given", check if initial velocity u or acceleration a is provided or assumed from gravity).
   - If critical numeric inputs are missing AND the user didn't supply them in givens/comments/clarifyingValues:
     * Set "needsMoreInfo": true
     * Populate "missingRequirements" (1-4 clean items with key, label, unit, reason, example) so the UI can ask the user for those exact values!
     * STILL provide the exact symbolic formula derivation in "steps", "formulasUsed", and "summaryAnswer" (showing what is known symbolically, plus an illustrative graph using typical values noted in caption, or exact graph if enough info exists!).
   - If enough inputs ARE given (or it is a conceptual/qualitative question):
     * Set "needsMoreInfo": false and "missingRequirements": []
     * Solve accurately step-by-step and output exact calculated numbers with units!
3. Whenever "graph" is requested (or helpful), compute 15-24 accurate (x, y) data points matching the user's numbers (e.g. exact trajectory y(x) & incline line slope for projectile on inclined plane, v(t) & s(t) for kinematics given time t, F(x) vs x with shaded work area, a(t)/v(t)/x(t) for calculus in physics).
4. Populate "exactDiagram" with exact coordinates/shapes matching THIS specific question (never use a canned unrelated diagram!):
   - If the user's Question Gist conflicts with "Selected Topic", ALWAYS obey the user's actual Question Gist!
   - NEVER draw an inclined plane, ramp, wedge, or slope line ("referenceSlopeDeg", "inclined_projectile", "forces_incline") unless the user's question explicitly describes an inclined plane, slope, or ramp!
   - For FORCES / FBD / PULLEY problems: draw the ACTUAL setup (horizontal floor for flat blocks, vertical tension for hanging masses, pulley circle + ropes only if a pulley is mentioned, inclined wedge ONLY if an incline is mentioned) and exact labeled force arrows ("arrow" with x,y -> x2,y2 and exact values).
   - For INTEGRATION / WORK DONE / IMPULSE problems: draw the exact curve (e.g., F(x), a(t), v(t)) with "fillUnder" shaded over the exact integration limits [xStart, xEnd].
   - For DIFFERENTIATION / RATE OF CHANGE / LIMITS problems: draw the exact curve plus tangent line, dot, open_dot (holes), or dashed asymptotes.
   - For "schematic.kind", strictly use "custom_concept" unless the question literally matches one of the narrow fixed templates.
5. Handle calculus-based physics rigorously (definite/indefinite integration, chain/product rule differentiation, boundary/initial conditions like v(0)=2).`;

  const prompt = `Target Language: ${langConfig.name}
Selected Topic: ${topic}
Question Gist: ${gist || 'Not specified — see givens & comments'}
Structured Given Values: ${givensText || 'None entered'}
Extra Conditions / Comments: ${comments || 'None'}
Clarifying Values Provided: ${clarifyingText || 'None'}
Requested Outputs: ${requestedOutputs.join(', ')}${wantWhat ? `\nUser Specifically Asks For: ${wantWhat}` : ''}

Solve this problem cleanly, flag any missing required inputs if exact computation is blocked, and generate both the plotted graph and labeled scientific schematic.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      SOLVE_QUESTION_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, 'Problem Solution', 80);
        const detectedTopic = sanitizeLabel(o.detectedTopic, topic, 56);
        const summaryAnswer = typeof o.summaryAnswer === 'string' ? o.summaryAnswer.trim() : '';
        if (!summaryAnswer) return null;
        if (!hasExpectedScript(`${title} ${summaryAnswer}`, language)) return null;

        const missingRequirements = (Array.isArray(o.missingRequirements) ? o.missingRequirements : [])
          .slice(0, 4)
          .map((m, idx) => {
            if (!m || typeof m !== 'object') return null;
            const mo = m as Record<string, unknown>;
            const key = sanitizeLabel(mo.key, `param_${idx + 1}`, 32);
            const label = sanitizeLabel(mo.label, '', 52);
            const reason = typeof mo.reason === 'string' ? mo.reason.trim() : '';
            if (!label || !reason) return null;
            return {
              key,
              label,
              unit: sanitizeLabel(mo.unit, '', 16) || undefined,
              reason,
              example: sanitizeLabel(mo.example, '', 28) || undefined,
            };
          })
          .filter((item): item is NonNullable<typeof item> => Boolean(item));

        const results = (Array.isArray(o.results) ? o.results : [])
          .slice(0, 6)
          .map((r) => {
            if (!r || typeof r !== 'object') return null;
            const ro = r as Record<string, unknown>;
            const label = sanitizeLabel(ro.label, '', 52);
            const value = typeof ro.value === 'string' ? ro.value.trim() : '';
            if (!label || !value) return null;
            return {
              label,
              value,
              unit: sanitizeLabel(ro.unit, '', 18) || undefined,
              formula: sanitizeLabel(ro.formula, '', 64) || undefined,
            };
          })
          .filter((item): item is NonNullable<typeof item> => Boolean(item));

        const formulasUsed = (Array.isArray(o.formulasUsed) ? o.formulasUsed : [])
          .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
          .slice(0, 6);

        const steps = (Array.isArray(o.steps) ? o.steps : [])
          .slice(0, 7)
          .map((st, idx) => {
            if (!st || typeof st !== 'object') return null;
            const sto = st as Record<string, unknown>;
            const stTitle = sanitizeLabel(sto.title, `Step ${idx + 1}`, 64);
            const explanation = typeof sto.explanation === 'string' ? sto.explanation.trim() : '';
            if (!explanation) return null;
            return {
              stepNumber: typeof sto.stepNumber === 'number' ? sto.stepNumber : idx + 1,
              title: stTitle,
              expression:
                typeof sto.expression === 'string' ? sto.expression.trim() || undefined : undefined,
              explanation,
            };
          })
          .filter((item): item is NonNullable<typeof item> => Boolean(item));

        const questionContextText = `${gist} ${givensText} ${comments} ${wantWhat}`.trim();
        const graph = normalizeActualGraph(o.graph, questionContextText);
        const schematic = normalizeSchematic(o.schematic, questionContextText);
        const exactDiagram = normalizeExactDiagram(o.exactDiagram);
        const rawVis =
          typeof o.suggestedScienceVisual === 'string'
            ? o.suggestedScienceVisual.trim().toLowerCase()
            : '';
        const rawSuggestedVis = VALID_SCIENCE_KINDS.includes(rawVis as ScienceSimulationKind)
          ? (rawVis as ScienceSimulationKind)
          : null;
        const suggestedScienceVisual =
          rawSuggestedVis === 'inclined_projectile' && !matchesInclinedContext(questionContextText)
            ? null
            : rawSuggestedVis === 'optics' && !matchesOpticsContext(questionContextText)
              ? null
              : rawSuggestedVis === 'circuit' && !matchesCircuitContext(questionContextText)
                ? null
                : rawSuggestedVis;

        return {
          title,
          detectedTopic,
          needsMoreInfo: Boolean(o.needsMoreInfo) && missingRequirements.length > 0,
          clarifyingQuestion:
            typeof o.clarifyingQuestion === 'string'
              ? o.clarifyingQuestion.trim() || undefined
              : undefined,
          missingRequirements,
          summaryAnswer,
          results,
          formulasUsed,
          steps,
          graph,
          schematic,
          exactDiagram,
          suggestedScienceVisual,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const LITERATURE_SCHEMA = {
  type: 'object',
  properties: {
    genre: {
      type: 'string',
      description: 'One of: "poem", "story", "prose", "drama".',
    },
    title: {
      type: 'string',
      description: 'Concise literary title or theme heading in the target output language.',
    },
    toneAndMood: {
      type: 'string',
      description: '1 concise sentence describing tone, mood, and atmosphere in the target output language.',
    },
    rhymeAndMeter: {
      type: 'string',
      description: 'Optional rhyme scheme, meter, or narrative pacing note (e.g. "ABABCC rhyme · Iambic tetrameter" or "Third-person reflective pacing").',
    },
    centralTheme: {
      type: 'string',
      description: '2-3 crisp sentences capturing the deeper central message of the passage/poem/story.',
    },
    figuresOfSpeech: {
      type: 'array',
      description: '3 to 10 distinct figures of speech or literary devices detected in the text.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          device: {
            type: 'string',
            description: 'Device name such as Metaphor, Simile, Personification, Alliteration, Symbolism, Imagery, Hyperbole, Irony, Onomatopoeia, Oxymoron, Enjambment, Paradox, or Repetition.',
          },
          excerpt: {
            type: 'string',
            description: 'Exact short line or phrase quoted from the passage demonstrating this device.',
          },
          explanation: {
            type: 'string',
            description: 'Clear 1-2 sentence explanation of how the device works and what emotional/imagistic effect it creates.',
          },
          lineOrStanza: {
            type: 'string',
            description: 'Short locator such as "Line 1", "Stanza 2", or "Opening scene".',
          },
        },
        required: ['device', 'excerpt', 'explanation'],
      },
    },
    meaningBreakdown: {
      type: 'array',
      description: '2 to 6 key lines, stanzas, or narrative moments explaining both literal surface meaning and deeper symbolic/thematic meaning.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          excerpt: { type: 'string', description: 'Quoted stanza lines or key story beat.' },
          literalMeaning: { type: 'string', description: 'Plain-language literal surface meaning of what is happening or described.' },
          deeperMeaning: { type: 'string', description: 'Deeper symbolic, emotional, philosophical, or thematic meaning.' },
        },
        required: ['excerpt', 'literalMeaning', 'deeperMeaning'],
      },
    },
    themesAndSymbols: {
      type: 'array',
      description: '2 to 5 core themes, motifs, or symbols in the passage.',
      items: {
        type: 'object',
        properties: {
          symbolOrTheme: { type: 'string' },
          meaning: { type: 'string' },
        },
        required: ['symbolOrTheme', 'meaning'],
      },
    },
    vocabulary: {
      type: 'array',
      description: '2 to 5 expressive or archaic words/phrases explained in literary context.',
      items: {
        type: 'object',
        properties: {
          word: { type: 'string' },
          contextMeaning: { type: 'string' },
          toneEffect: { type: 'string' },
        },
        required: ['word', 'contextMeaning'],
      },
    },
  },
  required: [
    'genre',
    'title',
    'toneAndMood',
    'centralTheme',
    'figuresOfSpeech',
    'meaningBreakdown',
    'themesAndSymbols',
  ],
};

app.post('/api/literature', async (req: Request, res: Response) => {
  const rawParagraph = typeof req.body?.paragraph === 'string' ? req.body.paragraph.trim() : '';
  if (rawParagraph.length < 20 || rawParagraph.length > 4500) {
    res.status(400).json({ error: 'Please provide a poem, story excerpt, or literary passage between 20 and 4500 characters.' });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(rawParagraph, 'literature', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }
  const genreHintRaw = typeof req.body?.genreHint === 'string' ? req.body.genreHint.trim().toLowerCase() : '';
  const validGenres = ['poem', 'story', 'prose', 'drama'] as const;

  const systemInstruction = `You are Lumen Literary Scholar, a master literature teacher specializing in poetry, short stories, drama, and prose analysis.
OUTPUT LANGUAGE REQUIREMENT (MANDATORY):
Write ALL analysis fields ("title", "toneAndMood", "rhymeAndMeter", "centralTheme", "figuresOfSpeech" device/explanation/lineOrStanza, "meaningBreakdown" literalMeaning/deeperMeaning, "themesAndSymbols", and "vocabulary") in ${langConfig.name}. Keep quoted "excerpt" strings faithful to the original passage (or briefly glossed if needed) and keep "genre" strictly as one of: "poem", "story", "prose", "drama".

Rules:
1. Ground every figure of speech, meaning breakdown, and symbol strictly in the given passage—never fabricate lines that are not in the text.
2. In "figuresOfSpeech", detect genuine literary devices present in the passage (Simile, Metaphor, Personification, Alliteration, Imagery, Symbolism, Irony, Hyperbole, Paradox, Assonance, Onomatopoeia, Enjambment, Repetition, Foreshadowing, etc.) and quote the exact phrase.
3. In "meaningBreakdown", contrast the plain "literalMeaning" (what is physically described/occurring) with the "deeperMeaning" (emotional, symbolic, moral, or authorial intent).
4. In "themesAndSymbols", highlight key symbols, motifs, and overarching themes.
5. In "vocabulary", pick 2–5 notable poetic, archaic, or evocative words from the text and explain their nuance in context.`;

  const prompt = `Target Output Language: ${langConfig.name}
${genreHintRaw ? `Genre Hint: ${genreHintRaw}\n` : ''}
Literary Passage / Poem / Story Excerpt:
"""
${rawParagraph}
"""

Analyze the figures of speech, literal vs. deeper meaning across key lines/beats, themes & symbols, tone/mood, and literary vocabulary.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      LITERATURE_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const rawGenre = typeof o.genre === 'string' ? o.genre.trim().toLowerCase() : 'prose';
        const genre = (validGenres as readonly string[]).includes(rawGenre)
          ? (rawGenre as (typeof validGenres)[number])
          : 'prose';
        const title = sanitizeLabel(o.title, 'Literary Analysis', 88);
        const toneAndMood = typeof o.toneAndMood === 'string' ? o.toneAndMood.trim() : '';
        const centralTheme = typeof o.centralTheme === 'string' ? o.centralTheme.trim() : '';
        if (!toneAndMood || !centralTheme) return null;
        if (!hasExpectedScript(`${title} ${toneAndMood} ${centralTheme}`, language)) return null;

        const figuresOfSpeech = (Array.isArray(o.figuresOfSpeech) ? o.figuresOfSpeech : [])
          .slice(0, 12)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const fo = item as Record<string, unknown>;
            const device = sanitizeLabel(fo.device, '', 42);
            const excerpt = typeof fo.excerpt === 'string' ? fo.excerpt.trim() : '';
            const explanation = typeof fo.explanation === 'string' ? fo.explanation.trim() : '';
            if (!device || !excerpt || !explanation) return null;
            return {
              id: sanitizeLabel(fo.id, `fig_${idx + 1}`, 32),
              device,
              excerpt,
              explanation,
              lineOrStanza: sanitizeLabel(fo.lineOrStanza, '', 36) || undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const meaningBreakdown = (Array.isArray(o.meaningBreakdown) ? o.meaningBreakdown : [])
          .slice(0, 8)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const mo = item as Record<string, unknown>;
            const excerpt = typeof mo.excerpt === 'string' ? mo.excerpt.trim() : '';
            const literalMeaning = typeof mo.literalMeaning === 'string' ? mo.literalMeaning.trim() : '';
            const deeperMeaning = typeof mo.deeperMeaning === 'string' ? mo.deeperMeaning.trim() : '';
            if (!excerpt || !literalMeaning || !deeperMeaning) return null;
            return {
              id: sanitizeLabel(mo.id, `meaning_${idx + 1}`, 32),
              excerpt,
              literalMeaning,
              deeperMeaning,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (figuresOfSpeech.length === 0 && meaningBreakdown.length === 0) return null;

        const themesAndSymbols = (Array.isArray(o.themesAndSymbols) ? o.themesAndSymbols : [])
          .slice(0, 6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const to = item as Record<string, unknown>;
            const symbolOrTheme = sanitizeLabel(to.symbolOrTheme, '', 60);
            const meaning = typeof to.meaning === 'string' ? to.meaning.trim() : '';
            if (!symbolOrTheme || !meaning) return null;
            return { symbolOrTheme, meaning };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const vocabulary = (Array.isArray(o.vocabulary) ? o.vocabulary : [])
          .slice(0, 6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const vo = item as Record<string, unknown>;
            const word = sanitizeLabel(vo.word, '', 40);
            const contextMeaning = typeof vo.contextMeaning === 'string' ? vo.contextMeaning.trim() : '';
            if (!word || !contextMeaning) return null;
            return {
              word,
              contextMeaning,
              toneEffect: typeof vo.toneEffect === 'string' ? vo.toneEffect.trim() || undefined : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        return {
          genre,
          title,
          toneAndMood,
          rhymeAndMeter:
            typeof o.rhymeAndMeter === 'string' ? o.rhymeAndMeter.trim() || undefined : undefined,
          centralTheme,
          figuresOfSpeech,
          meaningBreakdown,
          themesAndSymbols,
          ...(vocabulary.length > 0 ? { vocabulary } : {}),
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const GRAMMAR_SOLVE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short descriptive title for this grammar exercise set.' },
    summary: { type: 'string', description: '1-2 sentence overview of the grammar concepts tested.' },
    detectedTopic: { type: 'string', description: 'Primary grammar category (e.g., Active & Passive Voice, Error Spotting, Tenses).' },
    items: {
      type: 'array',
      description: 'Each solved grammar question or corrected sentence from the input (1 to 15 items).',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          original: { type: 'string', description: 'Original question, prompt, or incorrect sentence.' },
          answer: { type: 'string', description: 'Exact solved or grammatically corrected sentence/answer.' },
          topic: { type: 'string', description: 'Specific grammar rule area for this item.' },
          ruleName: { type: 'string', description: 'Concise rule label (e.g., Subject-Verb Agreement, Past Perfect Passive).' },
          explanation: { type: 'string', description: 'Clear exam-ready explanation of why this answer is correct.' },
          steps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional 2-4 concise transformation steps (helpful for Voice, Narration, Synthesis, Transformation).',
          },
          errorNote: { type: 'string', description: 'Specific mistake spotted in the original sentence, if any.' },
        },
        required: ['original', 'answer', 'topic', 'ruleName', 'explanation'],
      },
    },
    quickTips: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 4 crisp exam memory tips covering the grammar patterns solved.',
    },
  },
  required: ['title', 'summary', 'detectedTopic', 'items', 'quickTips'],
};

app.post('/api/grammar-solve', async (req: Request, res: Response) => {
  const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (rawInput.length < 10 || rawInput.length > 4500) {
    res.status(400).json({ error: 'Please paste grammar questions or sentences between 10 and 4500 characters.' });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(rawInput, 'grammar', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }
  const topicHintRaw = typeof req.body?.topicHint === 'string' ? req.body.topicHint.trim() : 'auto';
  const topicLabels: Record<string, string> = {
    auto: 'Auto Detect (any grammar topic)',
    tenses: 'Tenses & Verb Forms',
    voice: 'Active & Passive Voice',
    narration: 'Direct & Indirect Speech (Narration)',
    error_spotting: 'Error Spotting & Sentence Correction',
    prepositions_articles: 'Prepositions, Articles & Determiners',
    clauses_synthesis: 'Clauses, Conjunctions & Sentence Synthesis',
    transformation: 'Sentence Transformation (Degrees, Simple/Compound/Complex, Question Tags)',
  };
  const topicLabel = topicLabels[topicHintRaw] || topicLabels.auto;

  const systemInstruction = `You are Lumen Grammar Coach, an accurate school & board-exam English grammar solver (CBSE, ICSE, ISC, WBCHSE, and university level).
OUTPUT LANGUAGE REQUIREMENT (MANDATORY):
Write explanatory fields ("title", "summary", "detectedTopic", "ruleName", "explanation", "steps", "errorNote", "quickTips") in ${langConfig.name}. Keep the "original" grammar question/sentence and the solved English "answer" in the exact language of the exercise itself (usually English, unless the student submitted a Bengali or Hindi grammar exercise).

Rules:
1. Solve EVERY numbered or separate question/sentence in the student's input—do not skip items.
2. For Fill-in-the-Blanks, Voice Change, Narration Change, Clauses, Transformation, Punctuation, or Error Spotting: provide the exact final complete sentence or answer in "answer".
3. Always state the exact grammar rule ("ruleName") and explain clearly *why* it applies ("explanation").
4. When a sentence transforms (Active↔Passive, Direct↔Indirect, Simple↔Complex), include 2–4 concise step-by-step moves in "steps".
5. If an input item is already grammatically correct, say so clearly and explain why in "explanation" without forcing unnecessary edits.
6. Provide 2–4 high-value exam memory tips in "quickTips".`;

  const prompt = `Target Explanation Language: ${langConfig.name}
Grammar Topic Focus: ${topicLabel}

Student Grammar Exercise / Sentences:
"""
${rawInput}
"""

Solve every question accurately with exact answers, grammar rules, explanations, transformation steps (where applicable), and quick memory tips.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      GRAMMAR_SOLVE_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, 'Grammar Solutions', 90);
        const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
        const detectedTopic = sanitizeLabel(o.detectedTopic, topicLabel, 64);
        if (!summary) return null;
        if (!hasExpectedScript(`${title} ${summary}`, language)) return null;

        const items = (Array.isArray(o.items) ? o.items : [])
          .slice(0, 15)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const io = item as Record<string, unknown>;
            const original = typeof io.original === 'string' ? io.original.trim() : '';
            const answer = typeof io.answer === 'string' ? io.answer.trim() : '';
            const topic = sanitizeLabel(io.topic, detectedTopic, 48);
            const ruleName = sanitizeLabel(io.ruleName, 'Grammar Rule', 64);
            const explanation = typeof io.explanation === 'string' ? io.explanation.trim() : '';
            if (!original || !answer || !explanation) return null;
            const steps = Array.isArray(io.steps)
              ? io.steps
                  .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
                  .slice(0, 5)
                  .map((s) => s.trim())
              : undefined;
            const errorNote = typeof io.errorNote === 'string' && io.errorNote.trim()
              ? io.errorNote.trim()
              : undefined;
            return {
              id: sanitizeLabel(io.id, `gram_${idx + 1}`, 32),
              original,
              answer,
              topic,
              ruleName,
              explanation,
              ...(steps && steps.length > 0 ? { steps } : {}),
              ...(errorNote ? { errorNote } : {}),
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (items.length === 0) return null;

        const quickTips = (Array.isArray(o.quickTips) ? o.quickTips : [])
          .filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
          .slice(0, 4)
          .map((t) => t.trim());

        return {
          title,
          summary,
          detectedTopic,
          items,
          quickTips,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const WRITING_LAB_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    overview: { type: 'string', description: 'Crisp summary, central takeaway, or task overview.' },
    formatLabel: { type: 'string', description: 'e.g., Formal Letter, Unseen Passage, Idioms & Phrasal Verbs, Essay Blueprint.' },
    toneOrStyle: { type: 'string', description: 'Register/tone (e.g., Formal, Analytical, Objective, Persuasive).' },
    modelDraft: { type: 'string', description: 'Complete polished model response/letter/essay/summary (for writing_skills or comprehension summary).' },
    structureSteps: {
      type: 'array',
      description: 'Ordered structural blueprint sections for letters, essays, reports, notices, speeches, or articles.',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          purpose: { type: 'string' },
          points: { type: 'array', items: { type: 'string' } },
        },
        required: ['heading', 'purpose', 'points'],
      },
    },
    checklist: {
      type: 'array',
      items: { type: 'string' },
      description: '3 to 6 exam marking-scheme checklist points.',
    },
    comprehensionQA: {
      type: 'array',
      description: '3 to 6 solved reading comprehension questions grounded strictly in the passage.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          question: { type: 'string' },
          answer: { type: 'string' },
          evidence: { type: 'string', description: 'Short phrase quoted from the passage supporting the answer.' },
          questionType: { type: 'string', description: 'Factual, Inference, Vocabulary, Main Idea, or Tone.' },
        },
        required: ['question', 'answer'],
      },
    },
    vocabIdioms: {
      type: 'array',
      description: '3 to 10 key vocabulary words, idioms, phrases, or phrasal verbs explained with usage examples.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          expression: { type: 'string' },
          kind: { type: 'string', description: 'Idiom, Phrasal Verb, Vocabulary, One-Word Substitution, or Figure.' },
          meaning: { type: 'string' },
          usageExample: { type: 'string' },
          synonymsOrAntonyms: { type: 'string' },
        },
        required: ['expression', 'kind', 'meaning', 'usageExample'],
      },
    },
  },
  required: ['title', 'overview'],
};

app.post('/api/writing-lab', async (req: Request, res: Response) => {
  const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (rawInput.length < 15 || rawInput.length > 4500) {
    res.status(400).json({ error: 'Please enter a passage, writing prompt, or idiom/vocabulary list between 15 and 4500 characters.' });
    return;
  }

  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'comprehension';
  const mode = (['comprehension', 'writing_skills', 'vocabulary_idioms'] as const).includes(
    modeRaw as 'comprehension' | 'writing_skills' | 'vocabulary_idioms'
  )
    ? (modeRaw as 'comprehension' | 'writing_skills' | 'vocabulary_idioms')
    : 'comprehension';

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(rawInput, 'writing', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const modeDirectives = {
    comprehension: `Focus on READING COMPREHENSION:
- Write a crisp 2-3 sentence summary in "overview" and identify the author's tone in "toneOrStyle".
- Populate "comprehensionQA" with 4-6 well-structured questions and answers (If the input includes questions, answer EVERY student question accurately first! Otherwise generate realistic board-exam Factual, Inference, Vocabulary, and Main Idea Q&As strictly grounded in the passage). Quote brief textual "evidence" for each.
- Populate "vocabIdioms" with 2-4 important words from the passage.`,
    writing_skills: `Focus on WRITING SKILLS (Formal/Informal Letter, Essay, Notice, Report, Email, Speech, or Article):
- Identify the exact exam format in "formatLabel" and register in "toneOrStyle".
- Build a clean section-by-section blueprint in "structureSteps" (3-5 sections showing what goes where).
- Write a complete, well-formatted, exam-ready model response in "modelDraft" (with realistic placeholders like [Your Name] or [Date] where needed, using line breaks for clean formatting).
- Add 4-5 marking-scheme rubric points in "checklist" (Format, Tone, Clarity, Grammar, Word Limit).
- Add 2-4 strong vocabulary/phrase upgrades in "vocabIdioms".`,
    vocabulary_idioms: `Focus on VOCABULARY, IDIOMS, PHRASAL VERBS & USAGE:
- Summarize the set/passage in "overview" and label the focus in "formatLabel".
- Populate "vocabIdioms" with 4-10 items explaining each word/idiom/phrasal verb, its exact "kind", crisp "meaning", natural exam-worthy "usageExample", and concise "synonymsOrAntonyms" where relevant.
- Add 3-4 practical usage tips in "checklist".`,
  };

  const systemInstruction = `You are Lumen Language & Writing Mentor, a master English & humanities teacher specializing in Reading Comprehension, Exam Writing Formats (letters, notices, essays, reports, articles, speeches), and Vocabulary/Idioms.
OUTPUT LANGUAGE REQUIREMENT (MANDATORY):
Write ALL explanation, overview, heading, checklist, and answer fields in ${langConfig.name}. Keep quoted evidence phrases, idioms, and English exam drafts accurate to the prompt's language.

${modeDirectives[mode]}`;

  const prompt = `Target Language: ${langConfig.name}
Selected Language Lab Mode: ${mode}

Student Input / Prompt / Passage:
"""
${rawInput}
"""

Produce complete, well-structured, exam-ready output for the selected mode.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      prompt,
      WRITING_LAB_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, 'Language Lab Output', 92);
        const overview = typeof o.overview === 'string' ? o.overview.trim() : '';
        if (!overview) return null;
        if (!hasExpectedScript(`${title} ${overview}`, language)) return null;

        const structureSteps = (Array.isArray(o.structureSteps) ? o.structureSteps : [])
          .slice(0, 6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const so = item as Record<string, unknown>;
            const heading = sanitizeLabel(so.heading, '', 64);
            const purpose = typeof so.purpose === 'string' ? so.purpose.trim() : '';
            const points = Array.isArray(so.points)
              ? so.points.filter((p): p is string => typeof p === 'string' && Boolean(p.trim())).slice(0, 5)
              : [];
            if (!heading || !purpose) return null;
            return { heading, purpose, points };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const comprehensionQA = (Array.isArray(o.comprehensionQA) ? o.comprehensionQA : [])
          .slice(0, 8)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const qo = item as Record<string, unknown>;
            const question = typeof qo.question === 'string' ? qo.question.trim() : '';
            const answer = typeof qo.answer === 'string' ? qo.answer.trim() : '';
            if (!question || !answer) return null;
            return {
              id: sanitizeLabel(qo.id, `qa_${idx + 1}`, 32),
              question,
              answer,
              evidence: typeof qo.evidence === 'string' && qo.evidence.trim() ? qo.evidence.trim() : undefined,
              questionType: typeof qo.questionType === 'string' && qo.questionType.trim() ? qo.questionType.trim() : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const vocabIdioms = (Array.isArray(o.vocabIdioms) ? o.vocabIdioms : [])
          .slice(0, 10)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const vo = item as Record<string, unknown>;
            const expression = sanitizeLabel(vo.expression, '', 64);
            const kind = sanitizeLabel(vo.kind, 'Vocabulary', 36);
            const meaning = typeof vo.meaning === 'string' ? vo.meaning.trim() : '';
            const usageExample = typeof vo.usageExample === 'string' ? vo.usageExample.trim() : '';
            if (!expression || !meaning || !usageExample) return null;
            return {
              id: sanitizeLabel(vo.id, `vi_${idx + 1}`, 32),
              expression,
              kind,
              meaning,
              usageExample,
              synonymsOrAntonyms:
                typeof vo.synonymsOrAntonyms === 'string' && vo.synonymsOrAntonyms.trim()
                  ? vo.synonymsOrAntonyms.trim()
                  : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const checklist = (Array.isArray(o.checklist) ? o.checklist : [])
          .filter((c): c is string => typeof c === 'string' && Boolean(c.trim()))
          .slice(0, 6)
          .map((c) => c.trim());

        const modelDraft =
          typeof o.modelDraft === 'string' && o.modelDraft.trim() ? o.modelDraft.trim() : undefined;

        if (!modelDraft && comprehensionQA.length === 0 && vocabIdioms.length === 0 && structureSteps.length === 0) {
          return null;
        }

        return {
          mode,
          title,
          overview,
          formatLabel: typeof o.formatLabel === 'string' && o.formatLabel.trim() ? o.formatLabel.trim() : undefined,
          toneOrStyle: typeof o.toneOrStyle === 'string' && o.toneOrStyle.trim() ? o.toneOrStyle.trim() : undefined,
          ...(modelDraft ? { modelDraft } : {}),
          ...(structureSteps.length > 0 ? { structureSteps } : {}),
          ...(checklist.length > 0 ? { checklist } : {}),
          ...(comprehensionQA.length > 0 ? { comprehensionQA } : {}),
          ...(vocabIdioms.length > 0 ? { vocabIdioms } : {}),
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const HISTORY_GEO_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    eraOrRegion: { type: 'string', description: 'Time period or geographic region covered.' },
    overview: { type: 'string' },
    timeline: {
      type: 'array',
      description: '3 to 7 chronological events (best for History or historical Geography processes).',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          event: { type: 'string' },
          significance: { type: 'string' },
          phase: { type: 'string' },
        },
        required: ['date', 'event', 'significance'],
      },
    },
    causeEffects: {
      type: 'array',
      description: '2 to 5 cause -> event/process -> impact chains.',
      items: {
        type: 'object',
        properties: {
          cause: { type: 'string' },
          eventOrProcess: { type: 'string' },
          impact: { type: 'string' },
        },
        required: ['cause', 'eventOrProcess', 'impact'],
      },
    },
    keyEntities: {
      type: 'array',
      description: '3 to 6 key historical figures/movements OR geographical features/regions/winds/soils.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          roleOrType: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['name', 'roleOrType', 'detail'],
      },
    },
    comparison: {
      type: 'object',
      properties: {
        labelA: { type: 'string' },
        labelB: { type: 'string' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              aspect: { type: 'string' },
              columnA: { type: 'string' },
              columnB: { type: 'string' },
            },
            required: ['aspect', 'columnA', 'columnB'],
          },
        },
      },
      required: ['labelA', 'labelB', 'rows'],
    },
    graph: ACTUAL_GRAPH_SCHEMA,
    recallCards: {
      type: 'array',
      description: '3 to 5 quick date/fact/location memory recall Q&As.',
      items: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          answer: { type: 'string' },
        },
        required: ['prompt', 'answer'],
      },
    },
    examTips: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 4 crisp exam tips.',
    },
  },
  required: ['title', 'eraOrRegion', 'overview', 'causeEffects', 'keyEntities', 'recallCards', 'examTips'],
};

app.post('/api/history-geo', async (req: Request, res: Response) => {
  const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (rawInput.length < 10 || rawInput.length > 4500) {
    res.status(400).json({ error: 'Please enter a History or Geography topic or passage between 10 and 4500 characters.' });
    return;
  }
  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'history';
  const mode: 'history' | 'geography' = modeRaw === 'geography' ? 'geography' : 'history';
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(rawInput, 'history_geo', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const modeDirective =
    mode === 'history'
      ? `Focus on HISTORY:
- Build a chronological "timeline" (4-7 dated events with significance & phase).
- Build 2-4 "causeEffects" chains (Root Cause -> Event/Turning Point -> Impact/Outcome).
- List 3-6 "keyEntities" (leaders, empires, treaties, or movements).
- Include a "comparison" table contrasting two relevant eras, camps, phases, or policies.
- Omit "graph" for History mode.
- Make "recallCards" focus on key dates, treaties, leaders, and consequences.`
      : `Focus on GEOGRAPHY:
- Build 2-5 "causeEffects" chains (Geographic Factor/Driver -> Physical or Human Process -> Spatial Impact).
- List 3-6 "keyEntities" (regions, rivers, winds, soils, biomes, or landforms).
- Include a "comparison" table contrasting two regions, seasons, windward/leeward sides, or landforms.
- Include a REAL numeric "graph" (12 points across months 1..12 or elevation/latitude) ONLY if climate/rainfall/temperature/population data naturally fits the topic (e.g., Climograph for Monsoon / Western Ghats vs Deccan).
- Make "recallCards" focus on locations, mechanisms, factors, and map facts.`;

  const systemInstruction = `You are Lumen Humanities Scholar specializing in Class 11–12 History and Geography.
OUTPUT LANGUAGE (MANDATORY): Write all titles, labels, tables, explanations, tips, and recall answers strictly in ${langConfig.name}.
${modeDirective}`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      `Mode: ${mode}\n\nStudent Input / Chapter / Question:\n"""\n${rawInput}\n"""`,
      HISTORY_GEO_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, mode === 'history' ? 'History Explorer' : 'Geography Desk', 92);
        const eraOrRegion = sanitizeLabel(o.eraOrRegion, mode === 'history' ? 'Historical Era' : 'Geographic Region', 64);
        const overview = typeof o.overview === 'string' ? o.overview.trim() : '';
        if (!overview) return null;
        if (!hasExpectedScript(`${title} ${overview}`, language)) return null;

        const timeline = (Array.isArray(o.timeline) ? o.timeline : [])
          .slice(0, 8)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const to = item as Record<string, unknown>;
            const date = sanitizeLabel(to.date, '', 36);
            const event = typeof to.event === 'string' ? to.event.trim() : '';
            const significance = typeof to.significance === 'string' ? to.significance.trim() : '';
            if (!date || !event || !significance) return null;
            return {
              date,
              event,
              significance,
              phase: typeof to.phase === 'string' && to.phase.trim() ? to.phase.trim() : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const causeEffects = (Array.isArray(o.causeEffects) ? o.causeEffects : [])
          .slice(0, 5)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const co = item as Record<string, unknown>;
            const cause = typeof co.cause === 'string' ? co.cause.trim() : '';
            const eventOrProcess = typeof co.eventOrProcess === 'string' ? co.eventOrProcess.trim() : '';
            const impact = typeof co.impact === 'string' ? co.impact.trim() : '';
            if (!cause || !eventOrProcess || !impact) return null;
            return { cause, eventOrProcess, impact };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const keyEntities = (Array.isArray(o.keyEntities) ? o.keyEntities : [])
          .slice(0, 6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const ko = item as Record<string, unknown>;
            const name = sanitizeLabel(ko.name, '', 56);
            const roleOrType = sanitizeLabel(ko.roleOrType, '', 42);
            const detail = typeof ko.detail === 'string' ? ko.detail.trim() : '';
            if (!name || !detail) return null;
            return { name, roleOrType, detail };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const compRaw = o.comparison && typeof o.comparison === 'object' ? (o.comparison as Record<string, unknown>) : null;
        const compRows = compRaw && Array.isArray(compRaw.rows)
          ? compRaw.rows
              .slice(0, 6)
              .map((r) => {
                if (!r || typeof r !== 'object') return null;
                const ro = r as Record<string, unknown>;
                const aspect = typeof ro.aspect === 'string' ? ro.aspect.trim() : '';
                const columnA = typeof ro.columnA === 'string' ? ro.columnA.trim() : '';
                const columnB = typeof ro.columnB === 'string' ? ro.columnB.trim() : '';
                if (!aspect || !columnA || !columnB) return null;
                return { aspect, columnA, columnB };
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
          : [];

        const recallCards = (Array.isArray(o.recallCards) ? o.recallCards : [])
          .slice(0, 6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const ro = item as Record<string, unknown>;
            const promptText = typeof ro.prompt === 'string' ? ro.prompt.trim() : '';
            const answer = typeof ro.answer === 'string' ? ro.answer.trim() : '';
            if (!promptText || !answer) return null;
            return { prompt: promptText, answer };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const examTips = (Array.isArray(o.examTips) ? o.examTips : [])
          .filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
          .slice(0, 4)
          .map((t) => t.trim());

        const validGraph = mode === 'geography' ? normalizeActualGraph(o.graph) : null;

        if (causeEffects.length === 0 && keyEntities.length === 0 && timeline.length === 0) return null;

        return {
          mode,
          title,
          eraOrRegion,
          overview,
          ...(timeline.length > 0 ? { timeline } : {}),
          causeEffects,
          keyEntities,
          ...(compRaw && compRows.length > 0
            ? {
                comparison: {
                  labelA: sanitizeLabel(compRaw.labelA, 'Group A', 40),
                  labelB: sanitizeLabel(compRaw.labelB, 'Group B', 40),
                  rows: compRows,
                },
              }
            : {}),
          ...(validGraph ? { graph: validGraph } : {}),
          recallCards,
          examTips,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const COMMERCE_SOLVE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    topic: { type: 'string' },
    summary: { type: 'string' },
    journalEntries: {
      type: 'array',
      description: 'Double-entry journal rows (for Accountancy transactions). Leave empty if not applicable.',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          particulars: { type: 'string' },
          debit: { type: 'string' },
          credit: { type: 'string' },
          narration: { type: 'string' },
        },
        required: ['date', 'particulars'],
      },
    },
    metrics: {
      type: 'array',
      description: 'Computed ratios, equilibrium P*/Q*, elasticity, profit, totals, or key values.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          formula: { type: 'string' },
          interpretation: { type: 'string' },
        },
        required: ['label', 'value'],
      },
    },
    steps: {
      type: 'array',
      items: { type: 'string' },
      description: 'Clear step-by-step workings or case-study reasoning.',
    },
    comparison: {
      type: 'object',
      properties: {
        labelA: { type: 'string' },
        labelB: { type: 'string' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              aspect: { type: 'string' },
              columnA: { type: 'string' },
              columnB: { type: 'string' },
            },
            required: ['aspect', 'columnA', 'columnB'],
          },
        },
      },
      required: ['labelA', 'labelB', 'rows'],
    },
    graph: ACTUAL_GRAPH_SCHEMA,
    examPoints: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 4 crisp exam tips/accounting rules/takeaways.',
    },
  },
  required: ['title', 'topic', 'summary', 'steps', 'examPoints'],
};

app.post('/api/commerce-solve', async (req: Request, res: Response) => {
  const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (rawInput.length < 10 || rawInput.length > 4500) {
    res.status(400).json({ error: 'Please enter a Commerce, Accountancy, or Economics problem between 10 and 4500 characters.' });
    return;
  }
  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'accountancy';
  const mode: 'accountancy' | 'economics' | 'business_studies' =
    modeRaw === 'economics'
      ? 'economics'
      : modeRaw === 'business_studies'
        ? 'business_studies'
        : 'accountancy';
  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(rawInput, 'commerce', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const modeDirectives = {
    accountancy: `Focus on ACCOUNTANCY:
- Use double-entry rules accurately (Real, Personal, Nominal / Modern Asset-Liability-Equity-Expense-Income).
- For transaction problems, populate "journalEntries" with balanced Debit and Credit rows (debit = credit for every entry) and clear "narration".
- For ratio/depreciation/trial balance/valuation numericals, compute exact numbers in "metrics" with "formula" and "interpretation", and show every calculation in "steps".
- Include a "comparison" table only if comparing two concepts (e.g., Capital vs Revenue, LIFO vs FIFO).`,
    economics: `Focus on ECONOMICS:
- Compute exact elasticity, equilibrium (P*, Q*), multiplier, GDP, cost/revenue metrics in "metrics" with "formula" and "interpretation".
- Show clear step-by-step derivations in "steps".
- Populate a mathematically accurate "graph" (10–20 points, e.g. Demand & Supply curves, Cost curves, or PPC) whenever a visual curve helps explain the question!
- Include a "comparison" table when contrasting two concepts (e.g., Micro vs Macro, Elastic vs Inelastic, Direct vs Indirect Tax).`,
    business_studies: `Focus on BUSINESS STUDIES:
- Identify the exact principle, management function, or marketing/finance concept tested in "topic" and "summary".
- Break down the case study or question step-by-step in "steps" quoting relevant clues from the prompt.
- Include a crisp "comparison" table if comparing two thinkers/methods/structures (e.g., Fayol vs Taylor, Shares vs Debentures).
- List key takeaways/headings for exam answers in "examPoints".`,
  };

  const systemInstruction = `You are Lumen Commerce & Economics Mentor specializing in Class 11–12 Accountancy, Economics, and Business Studies.
OUTPUT LANGUAGE (MANDATORY): Write all titles, summaries, workings, explanations, and exam points strictly in ${langConfig.name}. Keep numbers and accounting symbols (Dr., Cr., ₹/$) exact and balanced.
${modeDirectives[mode]}`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      `Mode: ${mode}\n\nStudent Question / Transactions / Case Study:\n"""\n${rawInput}\n"""`,
      COMMERCE_SOLVE_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, 'Commerce Solution', 92);
        const topic = sanitizeLabel(o.topic, mode, 56);
        const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
        if (!summary) return null;
        if (!hasExpectedScript(`${title} ${summary}`, language)) return null;

        const journalEntries = (Array.isArray(o.journalEntries) ? o.journalEntries : [])
          .slice(0, 16)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const jo = item as Record<string, unknown>;
            const date = sanitizeLabel(jo.date, '-', 24);
            const particulars = typeof jo.particulars === 'string' ? jo.particulars.trim() : '';
            if (!particulars) return null;
            return {
              date,
              particulars,
              debit: typeof jo.debit === 'string' && jo.debit.trim() ? jo.debit.trim() : undefined,
              credit: typeof jo.credit === 'string' && jo.credit.trim() ? jo.credit.trim() : undefined,
              narration: typeof jo.narration === 'string' && jo.narration.trim() ? jo.narration.trim() : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const metrics = (Array.isArray(o.metrics) ? o.metrics : [])
          .slice(0, 8)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const mo = item as Record<string, unknown>;
            const label = sanitizeLabel(mo.label, '', 52);
            const value = sanitizeLabel(mo.value, '', 48);
            if (!label || !value) return null;
            return {
              label,
              value,
              formula: typeof mo.formula === 'string' && mo.formula.trim() ? mo.formula.trim() : undefined,
              interpretation:
                typeof mo.interpretation === 'string' && mo.interpretation.trim()
                  ? mo.interpretation.trim()
                  : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const steps = (Array.isArray(o.steps) ? o.steps : [])
          .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
          .slice(0, 10)
          .map((s) => s.trim());

        const compRaw = o.comparison && typeof o.comparison === 'object' ? (o.comparison as Record<string, unknown>) : null;
        const compRows = compRaw && Array.isArray(compRaw.rows)
          ? compRaw.rows
              .slice(0, 6)
              .map((r) => {
                if (!r || typeof r !== 'object') return null;
                const ro = r as Record<string, unknown>;
                const aspect = typeof ro.aspect === 'string' ? ro.aspect.trim() : '';
                const columnA = typeof ro.columnA === 'string' ? ro.columnA.trim() : '';
                const columnB = typeof ro.columnB === 'string' ? ro.columnB.trim() : '';
                if (!aspect || !columnA || !columnB) return null;
                return { aspect, columnA, columnB };
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
          : [];

        const examPoints = (Array.isArray(o.examPoints) ? o.examPoints : [])
          .filter((e): e is string => typeof e === 'string' && Boolean(e.trim()))
          .slice(0, 5)
          .map((e) => e.trim());

        const validGraph = mode === 'economics' ? normalizeActualGraph(o.graph) : null;

        if (steps.length === 0 && journalEntries.length === 0 && metrics.length === 0) return null;

        return {
          mode,
          title,
          topic,
          summary,
          ...(journalEntries.length > 0 ? { journalEntries } : {}),
          ...(metrics.length > 0 ? { metrics } : {}),
          steps,
          ...(compRaw && compRows.length > 0
            ? {
                comparison: {
                  labelA: sanitizeLabel(compRaw.labelA, 'Concept A', 40),
                  labelB: sanitizeLabel(compRaw.labelB, 'Concept B', 40),
                  rows: compRows,
                },
              }
            : {}),
          ...(validGraph ? { graph: validGraph } : {}),
          examPoints,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const CHEMICAL_REACTION_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    reactionType: { type: 'string' },
    feasible: { type: 'boolean' },
    feasibilityNote: { type: 'string' },
    unbalancedEquation: { type: 'string' },
    balancedEquation: { type: 'string' },
    netIonicEquation: { type: 'string' },
    reactants: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          formula: { type: 'string' },
          name: { type: 'string' },
          coefficient: { type: 'string' },
          state: { type: 'string' },
          role: { type: 'string' },
          appearance: { type: 'string' },
        },
        required: ['formula', 'name', 'coefficient', 'state'],
      },
    },
    products: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          formula: { type: 'string' },
          name: { type: 'string' },
          coefficient: { type: 'string' },
          state: { type: 'string' },
          role: { type: 'string' },
          appearance: { type: 'string' },
        },
        required: ['formula', 'name', 'coefficient', 'state'],
      },
    },
    conditions: {
      type: 'object',
      properties: {
        temperature: { type: 'string' },
        pressure: { type: 'string' },
        catalyst: { type: 'string' },
        medium: { type: 'string' },
        summary: { type: 'string' },
      },
    },
    enthalpySign: { type: 'string', enum: ['exothermic', 'endothermic', 'neutral'] },
    enthalpyNote: { type: 'string' },
    observations: { type: 'array', items: { type: 'string' } },
    balancingSteps: { type: 'array', items: { type: 'string' } },
    atomCheck: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          element: { type: 'string' },
          leftCount: { type: 'number' },
          rightCount: { type: 'number' },
          balanced: { type: 'boolean' },
        },
        required: ['element', 'leftCount', 'rightCount', 'balanced'],
      },
    },
    realWorldUse: { type: 'string' },
    safetyNote: { type: 'string' },
    examTips: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'title',
    'reactionType',
    'feasible',
    'unbalancedEquation',
    'balancedEquation',
    'reactants',
    'products',
    'enthalpySign',
    'observations',
    'balancingSteps',
    'atomCheck',
    'examTips',
  ],
};

app.post('/api/chemical-reaction', async (req: Request, res: Response) => {
  const rawReactants = Array.isArray(req.body?.reactants) ? req.body.reactants : [];
  const cleanReactants = rawReactants
    .slice(0, 12)
    .map((item: unknown) => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const formula = typeof o.formula === 'string' ? o.formula.trim().slice(0, 80) : '';
      const state = typeof o.state === 'string' ? o.state.trim().slice(0, 12) : '';
      if (!formula) return null;
      return state && state !== 'auto' ? `${formula} (${state})` : formula;
    })
    .filter((x: string | null): x is string => Boolean(x));

  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const conditionsInput = typeof req.body?.conditions === 'string' ? req.body.conditions.trim().slice(0, 300) : '';

  const combinedInput = [
    cleanReactants.length > 0 ? `Reactants: ${cleanReactants.join(' + ')}` : '',
    conditionsInput ? `Conditions: ${conditionsInput}` : '',
    rawText,
  ]
    .filter(Boolean)
    .join('\n')
    .trim();

  if (combinedInput.length < 3 || combinedInput.length > 3500) {
    res.status(400).json({
      error: 'Please enter at least one or more reactants or describe a chemical reaction (3–3500 characters).',
    });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(combinedInput, 'chemistry', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const systemInstruction = `You are Lumen Chemistry Reaction Lab Tutor for Class 9–12 and undergraduate chemistry.
OUTPUT LANGUAGE (MANDATORY): Write all titles, chemical names, observations, balancing steps, notes, and exam tips strictly in ${langConfig.name}. Always keep chemical formulas, element symbols, state symbols (s, l, g, aq), and stoichiometric coefficients in standard IUPAC ASCII/Unicode notation (e.g., 2H2 + O2 -> 2H2O or 2H₂(g) + O₂(g) → 2H₂O(l)).

SCIENTIFIC ACCURACY RULES (STRICT):
1. Handle 1 reactant (decomposition/dissociation), 2 reactants, OR numerous reactants (3, 4, 5+ reactants, e.g., redox titrations, complex salt formation, multi-reagent organic/inorganic reactions).
2. Double-check EVERY single atom count on the left and right sides so "atomCheck" is 100% mathematically balanced (leftCount === rightCount and balanced: true for every element).
3. If a reaction DOES NOT occur under normal/stated conditions (e.g., Cu + dil. HCl, Au + H2O, Ag + ZnSO4), set "feasible": false, explain clearly in "feasibilityNote" (e.g., reactivity series / standard electrode potential), and still list the input reactants accurately with balanced "no reaction" details.
4. Keep "coefficient" as a clean string like "1", "2", "6". Keep "state" as "(s)", "(l)", "(g)", "(aq)", or "" if unspecified.
5. Note color changes, precipitates (↓), gases evolved (↑), heat/light, or effervescence in "observations".
6. Provide a clear, practical "safetyNote" (especially for strong acids, alkali metals, toxic gases, or exothermic reactions).
7. Use "→" in "balancedEquation" and "unbalancedEquation".`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      `Analyze and balance this chemical reaction:\n"""\n${combinedInput}\n"""`,
      CHEMICAL_REACTION_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, 'Chemical Reaction Analysis', 96);
        const reactionType = sanitizeLabel(o.reactionType, 'Chemical Reaction', 56);
        const balancedEquation = typeof o.balancedEquation === 'string' ? o.balancedEquation.trim() : '';
        const unbalancedEquation =
          typeof o.unbalancedEquation === 'string' && o.unbalancedEquation.trim()
            ? o.unbalancedEquation.trim()
            : balancedEquation;
        if (!balancedEquation) return null;

        const mapSpecies = (rawList: unknown) =>
          (Array.isArray(rawList) ? rawList : [])
            .slice(0, 12)
            .map((item) => {
              if (!item || typeof item !== 'object') return null;
              const so = item as Record<string, unknown>;
              const formula = typeof so.formula === 'string' ? so.formula.trim() : '';
              const name = sanitizeLabel(so.name, formula, 64);
              if (!formula) return null;
              const coeffRaw = typeof so.coefficient === 'string' ? so.coefficient.trim() : String(so.coefficient ?? '1');
              return {
                formula,
                name,
                coefficient: coeffRaw || '1',
                state: typeof so.state === 'string' ? so.state.trim().slice(0, 12) : '',
                role: typeof so.role === 'string' && so.role.trim() ? so.role.trim().slice(0, 48) : undefined,
                appearance:
                  typeof so.appearance === 'string' && so.appearance.trim()
                    ? so.appearance.trim().slice(0, 64)
                    : undefined,
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const reactants = mapSpecies(o.reactants);
        const products = mapSpecies(o.products);
        if (reactants.length === 0) return null;

        const condRaw = o.conditions && typeof o.conditions === 'object' ? (o.conditions as Record<string, unknown>) : {};
        const atomCheck = (Array.isArray(o.atomCheck) ? o.atomCheck : [])
          .slice(0, 16)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const ao = item as Record<string, unknown>;
            const element = sanitizeLabel(ao.element, '', 12);
            const leftCount = Number(ao.leftCount);
            const rightCount = Number(ao.rightCount);
            if (!element || !Number.isFinite(leftCount) || !Number.isFinite(rightCount)) return null;
            return {
              element,
              leftCount,
              rightCount,
              balanced: leftCount === rightCount,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const enthalpyRaw = typeof o.enthalpySign === 'string' ? o.enthalpySign.trim() : 'neutral';
        const enthalpySign: 'exothermic' | 'endothermic' | 'neutral' =
          enthalpyRaw === 'exothermic'
            ? 'exothermic'
            : enthalpyRaw === 'endothermic'
              ? 'endothermic'
              : 'neutral';

        const observations = (Array.isArray(o.observations) ? o.observations : [])
          .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
          .slice(0, 8)
          .map((s) => s.trim());
        const balancingSteps = (Array.isArray(o.balancingSteps) ? o.balancingSteps : [])
          .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
          .slice(0, 10)
          .map((s) => s.trim());
        const examTips = (Array.isArray(o.examTips) ? o.examTips : [])
          .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
          .slice(0, 6)
          .map((s) => s.trim());

        return {
          title,
          reactionType,
          feasible: o.feasible !== false,
          feasibilityNote:
            typeof o.feasibilityNote === 'string' && o.feasibilityNote.trim()
              ? o.feasibilityNote.trim()
              : undefined,
          unbalancedEquation,
          balancedEquation,
          netIonicEquation:
            typeof o.netIonicEquation === 'string' && o.netIonicEquation.trim()
              ? o.netIonicEquation.trim()
              : undefined,
          reactants,
          products,
          conditions: {
            temperature:
              typeof condRaw.temperature === 'string' && condRaw.temperature.trim()
                ? condRaw.temperature.trim()
                : undefined,
            pressure:
              typeof condRaw.pressure === 'string' && condRaw.pressure.trim()
                ? condRaw.pressure.trim()
                : undefined,
            catalyst:
              typeof condRaw.catalyst === 'string' && condRaw.catalyst.trim()
                ? condRaw.catalyst.trim()
                : undefined,
            medium:
              typeof condRaw.medium === 'string' && condRaw.medium.trim()
                ? condRaw.medium.trim()
                : undefined,
            summary:
              typeof condRaw.summary === 'string' && condRaw.summary.trim()
                ? condRaw.summary.trim()
                : undefined,
          },
          enthalpySign,
          enthalpyNote:
            typeof o.enthalpyNote === 'string' && o.enthalpyNote.trim() ? o.enthalpyNote.trim() : undefined,
          observations,
          balancingSteps,
          atomCheck,
          realWorldUse:
            typeof o.realWorldUse === 'string' && o.realWorldUse.trim() ? o.realWorldUse.trim() : undefined,
          safetyNote:
            typeof o.safetyNote === 'string' && o.safetyNote.trim() ? o.safetyNote.trim() : undefined,
          examTips,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const CODE_ERROR_CHECK_SCHEMA = {
  type: 'object',
  properties: {
    hasErrors: { type: 'boolean' },
    summary: { type: 'string' },
    errors: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          lineHint: { type: 'string' },
          kind: { type: 'string' },
          explanation: { type: 'string' },
          fixHint: { type: 'string' },
        },
        required: ['lineHint', 'kind', 'explanation', 'fixHint'],
      },
    },
    correctedCode: { type: 'string' },
    tip: { type: 'string' },
  },
  required: ['hasErrors', 'summary', 'errors', 'correctedCode', 'tip'],
};

const CODE_THEORY_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    category: { type: 'string' },
    simpleDefinition: { type: 'string' },
    keyConcepts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          explanation: { type: 'string' },
          example: { type: 'string' },
        },
        required: ['heading', 'explanation'],
      },
    },
    comparison: {
      type: 'object',
      properties: {
        labelA: { type: 'string' },
        labelB: { type: 'string' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              aspect: { type: 'string' },
              columnA: { type: 'string' },
              columnB: { type: 'string' },
            },
            required: ['aspect', 'columnA', 'columnB'],
          },
        },
      },
    },
    realWorldExamples: { type: 'array', items: { type: 'string' } },
    examTips: { type: 'array', items: { type: 'string' } },
  },
  required: ['title', 'category', 'simpleDefinition', 'keyConcepts', 'realWorldExamples', 'examTips'],
};

const CODE_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    hasError: { type: 'boolean' },
    stdout: { type: 'string' },
    errorMessage: { type: 'string' },
    explanation: { type: 'string' },
    traceSteps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          step: { type: 'string' },
          explanation: { type: 'string' },
          variableState: { type: 'string' },
        },
        required: ['step', 'explanation'],
      },
    },
  },
  required: ['hasError', 'stdout', 'explanation', 'traceSteps'],
};

app.post('/api/code-lab', async (req: Request, res: Response) => {
  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'error_check';
  const mode: 'error_check' | 'theory' | 'output' =
    modeRaw === 'theory' ? 'theory' : modeRaw === 'output' ? 'output' : 'error_check';

  const codingLangRaw = typeof req.body?.codingLanguage === 'string' ? req.body.codingLanguage.trim().toLowerCase() : 'python';
  const codingLanguage: 'python' | 'java' | 'html' | 'css' =
    codingLangRaw === 'java'
      ? 'java'
      : codingLangRaw === 'html'
        ? 'html'
        : codingLangRaw === 'css'
          ? 'css'
          : 'python';
  const languageLabel =
    codingLanguage === 'python'
      ? 'Python'
      : codingLanguage === 'java'
        ? 'Java'
        : codingLanguage === 'html'
          ? 'HTML'
          : 'CSS';

  const inputRaw = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  const stdinRaw = typeof req.body?.stdin === 'string' ? req.body.stdin.trim().slice(0, 800) : '';
  const theoryScope = typeof req.body?.theoryScope === 'string' ? req.body.theoryScope.trim() : 'general';

  if (inputRaw.length < 3 || inputRaw.length > 4500) {
    res.status(400).json({
      error:
        mode === 'theory'
          ? 'Please enter a computer science, coding, or AI topic (3–4500 characters).'
          : `Please enter your ${languageLabel} code snippet (3–4500 characters).`,
    });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(
    `${mode === 'theory' ? 'CS/AI topic' : `${languageLabel} code`}:\n${inputRaw}`,
    'computer_science',
    language
  );
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  try {
    if (mode === 'error_check') {
      const systemInstruction = `You are a friendly school-level coding tutor (Class 8–12 basics — NOT dense college compiler theory) checking ${languageLabel} code.
OUTPUT LANGUAGE (MANDATORY): Write "summary", "kind", "explanation", "fixHint", and "tip" strictly in ${langConfig.name}. Keep code inside "correctedCode" valid ${languageLabel} syntax!
RULES:
- Catch beginner mistakes clearly: missing colons/brackets/quotes/indentation/typos in Python; missing semicolons/braces/types/Main method issues in Java; unclosed tags/missing quotes/broken nesting/deprecated tags in HTML; missing semicolons/braces/invalid property names or values in CSS.
- Explain every error simply in 1 short sentence a school student can understand immediately.
- If the code has NO errors, set "hasErrors": false, "errors": [], return the clean code in "correctedCode", and give an encouraging note + 1 neat tip.
- Do NOT overcomplicate with advanced linters, college-level design patterns, or enterprise warnings.`;

      const result = await runStructuredJson(
        systemInstruction,
        `Check this ${languageLabel} code for beginner errors:\n\`\`\`${codingLanguage}\n${inputRaw}\n\`\`\``,
        CODE_ERROR_CHECK_SCHEMA,
        (parsed) => {
          if (!parsed || typeof parsed !== 'object') return null;
          const o = parsed as Record<string, unknown>;
          const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
          const correctedCode = typeof o.correctedCode === 'string' ? o.correctedCode : inputRaw;
          if (!summary) return null;
          const errors = (Array.isArray(o.errors) ? o.errors : [])
            .slice(0, 12)
            .map((item) => {
              if (!item || typeof item !== 'object') return null;
              const eo = item as Record<string, unknown>;
              const explanation = typeof eo.explanation === 'string' ? eo.explanation.trim() : '';
              const fixHint = typeof eo.fixHint === 'string' ? eo.fixHint.trim() : '';
              if (!explanation) return null;
              return {
                lineHint: sanitizeLabel(eo.lineHint, 'Code', 28),
                kind: sanitizeLabel(eo.kind, 'Syntax', 36),
                explanation,
                fixHint: fixHint || 'Check this line carefully.',
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
          return {
            codingLanguage,
            languageLabel,
            hasErrors: Boolean(o.hasErrors) && errors.length > 0,
            summary,
            errors,
            correctedCode,
            tip: typeof o.tip === 'string' && o.tip.trim() ? o.tip.trim() : 'Read your code top to bottom to spot missing punctuation.',
            language,
            createdAt: new Date().toISOString(),
          };
        },
        2,
        'low'
      );
      res.json(result);
      return;
    }

    if (mode === 'theory') {
      const systemInstruction = `You are a friendly school-level Computer Science & AI Basics teacher (Class 9–12 level).
OUTPUT LANGUAGE (MANDATORY): Write all titles, definitions, explanations, comparisons, real-world examples, and exam tips strictly in ${langConfig.name}. Keep code snippets/keywords (like print, for, class, <div>, display: flex, AI, ML) in standard English syntax.
Scope hint: ${theoryScope === 'general' ? 'General Computer Science / AI / Coding Basics' : languageLabel}.
RULES:
- Keep definitions crystal clear and beginner-friendly.
- Include short, concrete code or everyday examples inside "keyConcepts".
- Include a "comparison" table whenever contrasting two ideas (e.g., AI vs ML, List vs Tuple, if-else vs switch, HTML vs CSS, Compiled vs Interpreted).
- Finish with 2–4 crisp real-world examples and 3–4 exam tips.`;

      const result = await runStructuredJson(
        systemInstruction,
        `Explain this Computer Science / Coding / AI topic simply:\n"""\n${inputRaw}\n"""`,
        CODE_THEORY_SCHEMA,
        (parsed) => {
          if (!parsed || typeof parsed !== 'object') return null;
          const o = parsed as Record<string, unknown>;
          const title = sanitizeLabel(o.title, 'Computer Science Concept', 96);
          const category = sanitizeLabel(o.category, 'CS & AI Basics', 48);
          const simpleDefinition = typeof o.simpleDefinition === 'string' ? o.simpleDefinition.trim() : '';
          if (!simpleDefinition) return null;
          const keyConcepts = (Array.isArray(o.keyConcepts) ? o.keyConcepts : [])
            .slice(0, 8)
            .map((item) => {
              if (!item || typeof item !== 'object') return null;
              const co = item as Record<string, unknown>;
              const heading = sanitizeLabel(co.heading, '', 56);
              const explanation = typeof co.explanation === 'string' ? co.explanation.trim() : '';
              if (!heading || !explanation) return null;
              return {
                heading,
                explanation,
                example: typeof co.example === 'string' && co.example.trim() ? co.example.trim() : undefined,
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
          if (keyConcepts.length === 0) return null;
          const compRaw = o.comparison && typeof o.comparison === 'object' ? (o.comparison as Record<string, unknown>) : null;
          const compRows =
            compRaw && Array.isArray(compRaw.rows)
              ? compRaw.rows
                  .slice(0, 6)
                  .map((r) => {
                    if (!r || typeof r !== 'object') return null;
                    const ro = r as Record<string, unknown>;
                    const aspect = typeof ro.aspect === 'string' ? ro.aspect.trim() : '';
                    const columnA = typeof ro.columnA === 'string' ? ro.columnA.trim() : '';
                    const columnB = typeof ro.columnB === 'string' ? ro.columnB.trim() : '';
                    if (!aspect || !columnA || !columnB) return null;
                    return { aspect, columnA, columnB };
                  })
                  .filter((x): x is NonNullable<typeof x> => Boolean(x))
              : [];
          return {
            title,
            category,
            codingLanguage:
              theoryScope === 'python' || theoryScope === 'java' || theoryScope === 'html' || theoryScope === 'css'
                ? theoryScope
                : 'general',
            simpleDefinition,
            keyConcepts,
            ...(compRaw && compRows.length > 0
              ? {
                  comparison: {
                    labelA: sanitizeLabel(compRaw.labelA, 'Concept A', 40),
                    labelB: sanitizeLabel(compRaw.labelB, 'Concept B', 40),
                    rows: compRows,
                  },
                }
              : {}),
            realWorldExamples: (Array.isArray(o.realWorldExamples) ? o.realWorldExamples : [])
              .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
              .slice(0, 6)
              .map((s) => s.trim()),
            examTips: (Array.isArray(o.examTips) ? o.examTips : [])
              .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
              .slice(0, 5)
              .map((s) => s.trim()),
            language,
            createdAt: new Date().toISOString(),
          };
        },
        2,
        'low'
      );
      res.json(result);
      return;
    }

    // mode === 'output' (console tracer for Python / Java, or fallback summary)
    const systemInstruction = `You are an accurate ${languageLabel} dry-run execution simulator for school-level students.
Trace the given ${languageLabel} code carefully line by line (respecting loops, conditionals, integer division in Java vs float division in Python, string formatting, and any provided user input).
OUTPUT LANGUAGE (MANDATORY): Write "explanation", "errorMessage", and trace step explanations strictly in ${langConfig.name}. Keep "stdout" EXACTLY as the console would print it (preserving newlines and spaces, no extra commentary inside stdout!).
If the code has a syntax or runtime error that stops execution, set "hasError": true, put a simple beginner-friendly explanation in "errorMessage", and keep "stdout" empty or only what printed before the error.`;

    const result = await runStructuredJson(
      systemInstruction,
      `Simulate the exact console output of this ${languageLabel} code.\n\nCode:\n\`\`\`${codingLanguage}\n${inputRaw}\n\`\`\`${stdinRaw ? `\n\nProgram input (stdin):\n${stdinRaw}` : ''}`,
      CODE_OUTPUT_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const stdout = typeof o.stdout === 'string' ? o.stdout : '';
        const explanation = typeof o.explanation === 'string' ? o.explanation.trim() : '';
        if (!explanation && !stdout && !o.errorMessage) return null;
        const traceSteps = (Array.isArray(o.traceSteps) ? o.traceSteps : [])
          .slice(0, 10)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const to = item as Record<string, unknown>;
            const step = sanitizeLabel(to.step, 'Step', 36);
            const exp = typeof to.explanation === 'string' ? to.explanation.trim() : '';
            if (!exp) return null;
            return {
              step,
              explanation: exp,
              variableState:
                typeof to.variableState === 'string' && to.variableState.trim()
                  ? to.variableState.trim()
                  : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));
        return {
          codingLanguage,
          languageLabel,
          hasError: Boolean(o.hasError),
          stdout,
          errorMessage:
            typeof o.errorMessage === 'string' && o.errorMessage.trim()
              ? o.errorMessage.trim()
              : undefined,
          explanation: explanation || `Simulated ${languageLabel} output above.`,
          traceSteps,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'low'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const ALLOWED_DIAGRAM_KINDS = new Set([
  'fbd',
  'complex_plane',
  'calculus_integral',
  'calculus_tangent',
  'limits_continuity',
  'differential_eq',
  'physics_setup',
  'geometry',
]);
const ALLOWED_SHAPE_TYPES = new Set([
  'arrow',
  'line',
  'dashed_line',
  'box',
  'circle',
  'polygon',
  'dot',
  'open_dot',
  'pole',
]);

function safeDiagramColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && SAFE_HEX_COLOR_RE.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function normalizeExactDiagram(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const axisRaw = o.axis && typeof o.axis === 'object' ? (o.axis as Record<string, unknown>) : null;
  if (!axisRaw) return null;

  let xMin = Number(axisRaw.xMin);
  let xMax = Number(axisRaw.xMax);
  let yMin = Number(axisRaw.yMin);
  let yMax = Number(axisRaw.yMax);
  if (![xMin, xMax, yMin, yMax].every((n) => Number.isFinite(n))) return null;
  if (Math.abs(xMax - xMin) < 1e-6) {
    xMin -= 5;
    xMax += 5;
  }
  if (Math.abs(yMax - yMin) < 1e-6) {
    yMin -= 5;
    yMax += 5;
  }
  if (xMin > xMax) [xMin, xMax] = [xMax, xMin];
  if (yMin > yMax) [yMin, yMax] = [yMax, yMin];

  const kindRaw = typeof o.kind === 'string' ? o.kind.trim() : 'geometry';
  const kind = ALLOWED_DIAGRAM_KINDS.has(kindRaw) ? kindRaw : 'geometry';

  const curves = (Array.isArray(o.curves) ? o.curves : [])
    .slice(0, 6)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const co = item as Record<string, unknown>;
      const pts = (Array.isArray(co.points) ? co.points : [])
        .slice(0, 120)
        .map((p) => {
          if (!p || typeof p !== 'object') return null;
          const po = p as Record<string, unknown>;
          const x = Number(po.x);
          const y = Number(po.y);
          return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
        })
        .filter((p): p is { x: number; y: number } => Boolean(p));
      if (pts.length < 2) return null;
      const fillRaw =
        co.fillUnder && typeof co.fillUnder === 'object'
          ? (co.fillUnder as Record<string, unknown>)
          : null;
      const fStart = fillRaw ? Number(fillRaw.xStart) : NaN;
      const fEnd = fillRaw ? Number(fillRaw.xEnd) : NaN;
      return {
        id: `c-${idx}`,
        label: sanitizeLabel(co.label, `Curve ${idx + 1}`, 48),
        color: safeDiagramColor(co.color, ['#641c32', '#2563eb', '#059669', '#9c7426'][idx % 4]),
        dashed: Boolean(co.dashed),
        showArrow: Boolean(co.showArrow),
        ...(Number.isFinite(fStart) && Number.isFinite(fEnd) && fEnd > fStart
          ? {
              fillUnder: {
                xStart: fStart,
                xEnd: fEnd,
                color: safeDiagramColor(fillRaw?.color, '#641c32'),
              },
            }
          : {}),
        points: pts,
      };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const shapes = (Array.isArray(o.shapes) ? o.shapes : [])
    .slice(0, 28)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const so = item as Record<string, unknown>;
      const typeRaw = typeof so.type === 'string' ? so.type.trim() : '';
      if (!ALLOWED_SHAPE_TYPES.has(typeRaw)) return null;
      const x = Number(so.x);
      const y = Number(so.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      const pts = Array.isArray(so.points)
        ? so.points
            .slice(0, 12)
            .map((p) => {
              if (!p || typeof p !== 'object') return null;
              const po = p as Record<string, unknown>;
              const px = Number(po.x);
              const py = Number(po.y);
              return Number.isFinite(px) && Number.isFinite(py) ? { x: px, y: py } : null;
            })
            .filter((p): p is { x: number; y: number } => Boolean(p))
        : undefined;
      const toOptNum = (v: unknown): number | undefined => {
        if (v === null || v === undefined || v === '' || typeof v === 'boolean') return undefined;
        const n = Number(v);
        return Number.isFinite(n) ? n : undefined;
      };
      const x2 = toOptNum(so.x2);
      const y2 = toOptNum(so.y2);
      const w = toOptNum(so.w);
      const h = toOptNum(so.h);
      const r = toOptNum(so.r);
      const rotationDeg = toOptNum(so.rotationDeg);
      return {
        type: typeRaw,
        x,
        y,
        ...(x2 !== undefined ? { x2 } : {}),
        ...(y2 !== undefined ? { y2 } : {}),
        ...(w !== undefined ? { w: Math.max(0.05, w) } : {}),
        ...(h !== undefined ? { h: Math.max(0.05, h) } : {}),
        ...(r !== undefined ? { r: Math.max(0.05, r) } : {}),
        ...(pts && pts.length >= 3 ? { points: pts } : {}),
        ...(rotationDeg !== undefined ? { rotationDeg } : {}),
        color: safeDiagramColor(so.color, '#202b43'),
        ...(typeof so.fill === 'string' && SAFE_HEX_COLOR_RE.test(so.fill.trim())
          ? { fill: so.fill.trim() }
          : {}),
        dashed: Boolean(so.dashed),
        ...(typeof so.label === 'string' && so.label.trim()
          ? { label: so.label.trim().slice(0, 42) }
          : {}),
      };
    })
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const annotations = (Array.isArray(o.annotations) ? o.annotations : [])
    .slice(0, 14)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const ao = item as Record<string, unknown>;
      const x = Number(ao.x);
      const y = Number(ao.y);
      const text = typeof ao.text === 'string' ? ao.text.trim().slice(0, 48) : '';
      if (!Number.isFinite(x) || !Number.isFinite(y) || !text) return null;
      const alignRaw = ao.align;
      const align = alignRaw === 'start' || alignRaw === 'end' ? alignRaw : 'middle';
      return {
        x,
        y,
        text,
        color: safeDiagramColor(ao.color, '#202b43'),
        align,
      };
    })
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const legend = (Array.isArray(o.legend) ? o.legend : [])
    .slice(0, 8)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const lo = item as Record<string, unknown>;
      const label = sanitizeLabel(lo.label, '', 48);
      if (!label) return null;
      return {
        label,
        color: safeDiagramColor(lo.color, '#641c32'),
        ...(typeof lo.detail === 'string' && lo.detail.trim()
          ? { detail: lo.detail.trim().slice(0, 64) }
          : {}),
      };
    })
    .filter((l): l is NonNullable<typeof l> => Boolean(l));

  if (curves.length === 0 && shapes.length === 0) return null;

  return {
    title: sanitizeLabel(o.title, 'Question Diagram', 84),
    ...(typeof o.subtitle === 'string' && o.subtitle.trim()
      ? { subtitle: o.subtitle.trim().slice(0, 96) }
      : {}),
    kind,
    axis: {
      xMin,
      xMax,
      yMin,
      yMax,
      xLabel: sanitizeLabel(axisRaw.xLabel, 'x', 24),
      yLabel: sanitizeLabel(axisRaw.yLabel, 'y', 24),
      showGrid: axisRaw.showGrid !== false,
      isComplexPlane: Boolean(axisRaw.isComplexPlane),
    },
    ...(curves.length > 0 ? { curves } : {}),
    ...(shapes.length > 0 ? { shapes } : {}),
    ...(annotations.length > 0 ? { annotations } : {}),
    ...(legend.length > 0 ? { legend } : {}),
    ...(typeof o.caption === 'string' && o.caption.trim()
      ? { caption: o.caption.trim().slice(0, 140) }
      : {}),
  };
}

const MATHS_SOLVE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    chapter: { type: 'string' },
    finalAnswer: { type: 'string' },
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          unit: { type: 'string' },
          formula: { type: 'string' },
        },
        required: ['label', 'value'],
      },
    },
    formulasUsed: { type: 'array', items: { type: 'string' } },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          stepNumber: { type: 'number' },
          title: { type: 'string' },
          expression: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['stepNumber', 'title', 'explanation'],
      },
    },
    exactDiagram: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        subtitle: { type: 'string' },
        kind: { type: 'string', enum: ['fbd', 'complex_plane', 'calculus_integral', 'calculus_tangent', 'limits_continuity', 'differential_eq', 'physics_setup', 'geometry'] },
        axis: {
          type: 'object',
          properties: {
            xMin: { type: 'number' },
            xMax: { type: 'number' },
            yMin: { type: 'number' },
            yMax: { type: 'number' },
            xLabel: { type: 'string' },
            yLabel: { type: 'string' },
            showGrid: { type: 'boolean' },
            isComplexPlane: { type: 'boolean' },
          },
          required: ['xMin', 'xMax', 'yMin', 'yMax', 'xLabel', 'yLabel'],
        },
        curves: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              color: { type: 'string' },
              dashed: { type: 'boolean' },
              showArrow: { type: 'boolean' },
              fillUnder: {
                type: 'object',
                properties: {
                  xStart: { type: 'number' },
                  xEnd: { type: 'number' },
                  color: { type: 'string' },
                },
                required: ['xStart', 'xEnd'],
              },
              points: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { x: { type: 'number' }, y: { type: 'number' } },
                  required: ['x', 'y'],
                },
              },
            },
            required: ['label', 'points'],
          },
        },
        shapes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['arrow', 'line', 'dashed_line', 'box', 'circle', 'polygon', 'dot', 'open_dot', 'pole'] },
              x: { type: 'number' },
              y: { type: 'number' },
              x2: { type: 'number' },
              y2: { type: 'number' },
              w: { type: 'number' },
              h: { type: 'number' },
              r: { type: 'number' },
              points: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { x: { type: 'number' }, y: { type: 'number' } },
                  required: ['x', 'y'],
                },
              },
              rotationDeg: { type: 'number' },
              color: { type: 'string' },
              fill: { type: 'string' },
              dashed: { type: 'boolean' },
              label: { type: 'string' },
            },
            required: ['type', 'x', 'y'],
          },
        },
        annotations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              text: { type: 'string' },
              color: { type: 'string' },
              align: { type: 'string', enum: ['start', 'middle', 'end'] },
            },
            required: ['x', 'y', 'text'],
          },
        },
        legend: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              color: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['label', 'color'],
          },
        },
        caption: { type: 'string' },
      },
      required: ['title', 'kind', 'axis'],
    },
    examTips: { type: 'array', items: { type: 'string' } },
  },
  required: ['title', 'chapter', 'finalAnswer', 'results', 'formulasUsed', 'steps', 'exactDiagram', 'examTips'],
};

app.post('/api/maths-solve', async (req: Request, res: Response) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const chapter = sanitizeLabel(req.body?.chapter, 'auto', 40);
  if (question.length < 4 || question.length > 4000) {
    res.status(400).json({ error: 'Please enter a mathematics question (4–4000 characters).' });
    return;
  }

  const language = resolveLanguage(req.body?.language);
  const langConfig = LANGUAGE_INSTRUCTIONS[language];

  const guard = await checkContentAndSubjectGuard(question, 'maths', language);
  if (!guard.allowed) {
    res.status(422).json({
      error: guard.error,
      guardReason: guard.reason,
      detectedSubject: guard.detectedSubject,
      suggestedSection: guard.suggestedSection,
    });
    return;
  }

  const systemInstruction = `You are Lumen Advanced Mathematics & Calculus Tutor (Class 11–12, JEE/NEET/Engineering Maths, Complex Analysis).
OUTPUT LANGUAGE (MANDATORY): Write titles, chapter, finalAnswer, step explanations, annotations, and exam tips strictly in ${langConfig.name}. Keep math symbols, equations, Re(z), Im(z), and Greek letters exact.

EXACT DIAGRAM RULES (CRITICAL — THE DIAGRAM MUST EXACTLY REPRESENT THIS SPECIFIC QUESTION!):
1. Always return a mathematically accurate "exactDiagram" using clean coordinate bounds (axis.xMin..xMax, axis.yMin..yMax) where the main feature fills ~70-85% of the frame with breathing room.
2. For COMPLEX INTEGRATION (Cauchy's theorem, residue theorem, contour integrals):
   - Set kind: "complex_plane", axis.isComplexPlane: true, axis.xLabel: "Re(z)", axis.yLabel: "Im(z)".
   - Draw the EXACT contour C (e.g., circle via a 25–40 point closed curve or "circle" shape, or semicircular contour C_R via 25 points along the upper arc + straight segment along real axis) with "showArrow": true to show counterclockwise orientation!
   - Mark EVERY pole/singularity explicitly with shape { type: "pole", x: re, y: im, color: "#dc2626", label: "z = i (inside)" } (inside vs outside clearly labeled!).
3. For DEFINITE INTEGRATION / AREA BETWEEN CURVES:
   - Set kind: "calculus_integral".
   - Plot 20–40 EXACT (x, y) points for each function in the problem.
   - Use "fillUnder": { xStart: a, xEnd: b, color: "#641c32" } on the integrand curve over the exact integration limits [a, b]!
   - Add vertical dashed lines at x = a and x = b with labels.
4. For DIFFERENTIATION / TANGENTS / NORMALS / MAXIMA & MINIMA:
   - Set kind: "calculus_tangent".
   - Plot 25–40 EXACT (x, y) points for f(x).
   - Add the EXACT tangent line (solid #2563eb) and normal line (dashed #9c7426) through the exact point (x0, f(x0))!
   - Place a "dot" at (x0, f(x0)) and extrema/inflection points with crisp coordinate labels.
5. For LIMITS, CONTINUITY, DIFFERENTIABILITY, PIECEWISE FUNCTIONS & ASYMPTOTES (LHL, RHL, LHD, RHD, L'Hôpital's rule, Squeeze theorem, removable/jump/infinite discontinuities, Taylor/Maclaurin series):
   - Set kind: "limits_continuity".
   - CRITICAL: Plot EACH piecewise branch or each side of a vertical asymptote as a SEPARATE curve — NEVER join points across a jump discontinuity or asymptote!
   - Use shape { type: "dot", x, y, color: "#059669", label: "f(a) = ..." } (SOLID dot) for included/defined points!
   - Use shape { type: "open_dot", x, y, color: "#dc2626", label: "Hole / LHL / RHL" } (HOLLOW open circle) for excluded endpoints, removable holes (e.g., (0, 1) for sin(x)/x), or missing points on jump discontinuities!
   - Use shape { type: "dashed_line" } for vertical asymptotes (x = a), horizontal asymptotes / limit lines (y = L), or left/right derivative reference tangents (LHD/RHD) at sharp corners like |x - 1|.
   - In the solution steps, explicitly compute and compare LHL (lim x→a⁻), RHL (lim x→a⁺), and f(a) for continuity; and LHD, RHD for differentiability!
   - In results cards, list LHL, RHL, f(a) (or LHD/RHD), and final verdict (Continuous / Removable / Jump / Infinite Discontinuity / Non-differentiable corner).
6. For DIFFERENTIAL EQUATIONS:
   - Set kind: "differential_eq". Plot the exact particular solution curve passing through the initial condition dot (x0, y0) plus 1–2 dashed family curves.
7. For VECTORS / GEOMETRY / FBD:
   - Plot exact vectors using { type: "arrow", x, y, x2, y2, color, label }.
8. Double-check EVERY arithmetic step, limit, derivative, integral, residue, and final answer so it is 100% mathematically correct! Use colors from: #641c32, #2563eb, #059669, #9c7426, #dc2626, #202b43.`;

  try {
    const result = await runStructuredJson(
      systemInstruction,
      `Chapter hint: ${chapter}\n\nQuestion:\n"""\n${question}\n"""`,
      MATHS_SOLVE_SCHEMA,
      (parsed) => {
        if (!parsed || typeof parsed !== 'object') return null;
        const o = parsed as Record<string, unknown>;
        const title = sanitizeLabel(o.title, 'Mathematics Solution', 96);
        const chapterLabel = sanitizeLabel(o.chapter, 'Calculus & Mathematics', 56);
        const finalAnswer = typeof o.finalAnswer === 'string' ? o.finalAnswer.trim() : '';
        if (!finalAnswer) return null;

        const results = (Array.isArray(o.results) ? o.results : [])
          .slice(0, 6)
          .map((r) => {
            if (!r || typeof r !== 'object') return null;
            const ro = r as Record<string, unknown>;
            const label = sanitizeLabel(ro.label, '', 52);
            const value = typeof ro.value === 'string' ? ro.value.trim() : '';
            if (!label || !value) return null;
            return {
              label,
              value,
              unit: sanitizeLabel(ro.unit, '', 18) || undefined,
              formula: sanitizeLabel(ro.formula, '', 64) || undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const formulasUsed = (Array.isArray(o.formulasUsed) ? o.formulasUsed : [])
          .filter((f): f is string => typeof f === 'string' && Boolean(f.trim()))
          .slice(0, 8)
          .map((f) => f.trim());

        const steps = (Array.isArray(o.steps) ? o.steps : [])
          .slice(0, 10)
          .map((st, idx) => {
            if (!st || typeof st !== 'object') return null;
            const sto = st as Record<string, unknown>;
            const stTitle = sanitizeLabel(sto.title, `Step ${idx + 1}`, 72);
            const explanation = typeof sto.explanation === 'string' ? sto.explanation.trim() : '';
            if (!explanation) return null;
            return {
              stepNumber: typeof sto.stepNumber === 'number' ? sto.stepNumber : idx + 1,
              title: stTitle,
              expression:
                typeof sto.expression === 'string' && sto.expression.trim()
                  ? sto.expression.trim()
                  : undefined,
              explanation,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const exactDiagram = normalizeExactDiagram(o.exactDiagram);
        if (!exactDiagram || steps.length === 0) return null;

        const examTips = (Array.isArray(o.examTips) ? o.examTips : [])
          .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
          .slice(0, 5)
          .map((s) => s.trim());

        return {
          title,
          chapter: chapterLabel,
          finalAnswer,
          results,
          formulasUsed,
          steps,
          exactDiagram,
          examTips,
          language,
          createdAt: new Date().toISOString(),
        };
      },
      2,
      'medium'
    );
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const viteModuleName = 'vite';
    const { createServer: createViteServer } = (await import(
      /* @vite-ignore */ viteModuleName
    )) as typeof import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Textbook Helper server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;


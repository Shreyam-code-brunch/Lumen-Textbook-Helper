import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Bug,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Loader2,
  MessageSquare,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  AppView,
  CodeErrorCheckData,
  CodeLabTab,
  CodeOutputData,
  CodeTheoryData,
  CodingLanguage,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
} from '../types/study';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

interface ComputerCodingLabProps {
  language: OutputLanguage;
  onNavigateView?: (view: AppView) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const CODING_LANGUAGES: { id: CodingLanguage; label: string; ext: string }[] = [
  { id: 'python', label: 'Python', ext: '.py' },
  { id: 'java', label: 'Java', ext: '.java' },
  { id: 'html', label: 'HTML', ext: '.html' },
  { id: 'css', label: 'CSS', ext: '.css' },
];

const ERROR_PRESETS: Record<CodingLanguage, string> = {
  python: `marks = 85
if marks >= 40
    print("Passed!")
else
    print("Try again"`,
  java: `public class Main {
    public static void main(String[] args) {
        int a = 10
        int b = 5;
        System.out.println("Sum is: " + (a + b))
    }
}`,
  html: `<div class="card">
  <h2>My Study Page<h2>
  <p>Welcome to HTML basics.
  <a href=https://example.com>Learn More</a>
</div>`,
  css: `.card {
  background-color: #f8efd6
  colr: #202b43;
  padding: 16px;
  border-radius: 12px
`,
};

const OUTPUT_PRESETS: Record<CodingLanguage, string> = {
  python: `total = 0
for i in range(1, 5):
    total += i * 2
    print("Step", i, "->", total)
print("Final total:", total)`,
  java: `public class Main {
    public static void main(String[] args) {
        int sum = 0;
        for (int i = 1; i <= 4; i++) {
            sum += i * i;
            System.out.println("i=" + i + " sum=" + sum);
        }
        System.out.println("Done: " + sum);
    }
}`,
  html: `<div style="font-family: sans-serif; padding: 16px; background: #fffdfa; border: 2px solid #d4af61; border-radius: 12px;">
  <h2 style="color: #641c32; margin: 0 0 8px;">Hello from HTML!</h2>
  <p style="color: #202b43; margin: 0 0 12px;">Edit this code and watch the live preview update instantly.</p>
  <button style="background: #641c32; color: #f5ebd7; border: none; padding: 8px 14px; border-radius: 8px;">Sample Button</button>
</div>`,
  css: `.card {
  font-family: system-ui, sans-serif;
  background: #f8efd6;
  border: 2px solid #641c32;
  border-radius: 14px;
  padding: 18px;
  max-width: 340px;
}
.title {
  color: #641c32;
  margin: 0 0 6px;
}
.text {
  color: #202b43;
  margin: 0 0 12px;
  line-height: 1.5;
}
.btn {
  background: #202b43;
  color: #f5ebd7;
  border: none;
  border-radius: 8px;
  padding: 8px 14px;
  font-weight: 600;
}`,
};

const DEFAULT_CSS_SAMPLE_HTML = `<div class="card">
  <h2 class="title">CSS Live Preview</h2>
  <p class="text">Edit your CSS rules on the left to restyle this card immediately.</p>
  <button class="btn">Styled Button</button>
</div>`;

const THEORY_PRESETS: { label: string; scope: CodingLanguage | 'general'; text: string }[] = [
  { label: 'What is AI & Machine Learning?', scope: 'general', text: 'Explain Artificial Intelligence (AI) and Machine Learning (ML) simply with everyday examples and a comparison table.' },
  { label: 'Python: List vs Tuple', scope: 'python', text: 'Explain the difference between Lists and Tuples in Python with simple beginner examples.' },
  { label: 'Java: OOP Basics', scope: 'java', text: 'Explain Class, Object, Inheritance, and Encapsulation in Java for school students.' },
  { label: 'HTML: Common Tags', scope: 'html', text: 'Explain HTML document structure and basic tags like head, body, h1, p, a, img, ul, and div.' },
  { label: 'CSS: Box Model', scope: 'css', text: 'Explain the CSS Box Model (content, padding, border, margin) and how it controls layout.' },
  { label: 'Loops vs Conditionals', scope: 'general', text: 'Explain loops (for/while) vs conditionals (if/else) in simple words for beginners.' },
];

function getLanguageLabel(lang: CodingLanguage): string {
  return CODING_LANGUAGES.find((l) => l.id === lang)?.label || 'Python';
}

export function ComputerCodingLab({
  language,
  onNavigateView,
  onAskAssistant,
  onNotify,
}: ComputerCodingLabProps) {
  const [activeTab, setActiveTab] = useState<CodeLabTab>('error_check');
  const [codingLang, setCodingLang] = useState<CodingLanguage>('python');

  // 1. Error Checker state
  const [errorCode, setErrorCode] = useState<string>(ERROR_PRESETS.python);
  const [errorResult, setErrorResult] = useState<CodeErrorCheckData | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [errorGuard, setErrorGuard] = useState<GuardNotice | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedFixed, setCopiedFixed] = useState(false);

  // 2. Theory state
  const [theoryScope, setTheoryScope] = useState<CodingLanguage | 'general'>('general');
  const [theoryInput, setTheoryInput] = useState('');
  const [theoryResult, setTheoryResult] = useState<CodeTheoryData | null>(null);
  const [isLoadingTheory, setIsLoadingTheory] = useState(false);
  const [theoryGuard, setTheoryGuard] = useState<GuardNotice | null>(null);
  const [theoryMsg, setTheoryMsg] = useState<string | null>(null);

  // 3. Output Shower state
  const [runCode, setRunCode] = useState<string>(OUTPUT_PRESETS.python);
  const [stdinText, setStdinText] = useState('');
  const [cssSampleHtml, setCssSampleHtml] = useState(DEFAULT_CSS_SAMPLE_HTML);
  const [outputResult, setOutputResult] = useState<CodeOutputData | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [outputGuard, setOutputGuard] = useState<GuardNotice | null>(null);
  const [outputMsg, setOutputMsg] = useState<string | null>(null);

  const selectedLangMeta = CODING_LANGUAGES.find((l) => l.id === codingLang) || CODING_LANGUAGES[0];

  const handleSelectCodingLang = (nextLang: CodingLanguage) => {
    setCodingLang(nextLang);
    setErrorMsg(null);
    setErrorGuard(null);
    setOutputMsg(null);
    setOutputGuard(null);
    // Load friendly sample if current code matches one of the untouched presets
    if (Object.values(ERROR_PRESETS).includes(errorCode)) {
      setErrorCode(ERROR_PRESETS[nextLang]);
    }
    if (Object.values(OUTPUT_PRESETS).includes(runCode)) {
      setRunCode(OUTPUT_PRESETS[nextLang]);
    }
    setOutputResult(null);
  };

  // Safe sandboxed srcDoc for live HTML & CSS preview (no scripts enabled)
  const webPreviewSrcDoc = useMemo(() => {
    if (codingLang === 'html') {
      return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>body{margin:12px;font-family:system-ui,-apple-system,sans-serif;color:#182230;background:#ffffff;}</style></head><body>${runCode}</body></html>`;
    }
    if (codingLang === 'css') {
      return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>body{margin:16px;font-family:system-ui,-apple-system,sans-serif;background:#faf7f2;}${runCode}</style></head><body>${cssSampleHtml}</body></html>`;
    }
    return '';
  }, [codingLang, runCode, cssSampleHtml]);

  const handleCheckErrors = async () => {
    const trimmed = errorCode.trim();
    if (trimmed.length < 3 || isChecking) return;
    setIsChecking(true);
    setErrorMsg(null);
    setErrorGuard(null);
    try {
      const response = await fetchWithBackoff('/api/code-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'error_check',
          codingLanguage: codingLang,
          input: trimmed,
          language,
        }),
      });
      const payload = await parseJsonSafe<
        CodeErrorCheckData & {
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || !payload.summary) {
        if (payload?.guardReason) {
          setErrorGuard({
            reason: payload.guardReason,
            message: payload.error || 'Please enter a valid coding snippet.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload?.error || 'Could not check your code right now.');
      }
      setErrorResult({
        codingLanguage: payload.codingLanguage || codingLang,
        languageLabel: payload.languageLabel || selectedLangMeta.label,
        hasErrors: Boolean(payload.hasErrors),
        summary: payload.summary,
        errors: Array.isArray(payload.errors) ? payload.errors : [],
        correctedCode: payload.correctedCode ?? trimmed,
        tip: payload.tip || 'Double-check punctuation and indentation.',
        language: payload.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      });
      onNotify?.('ok', `Checked ${selectedLangMeta.label} code.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error check failed.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleAskTheory = async (overrideText?: string, overrideScope?: CodingLanguage | 'general') => {
    const query = (overrideText ?? theoryInput).trim();
    const scope = overrideScope ?? theoryScope;
    if (query.length < 3 || isLoadingTheory) return;
    setIsLoadingTheory(true);
    setTheoryMsg(null);
    setTheoryGuard(null);
    try {
      const response = await fetchWithBackoff('/api/code-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'theory',
          codingLanguage: scope === 'general' ? 'python' : scope,
          theoryScope: scope,
          input: query,
          language,
        }),
      });
      const payload = await parseJsonSafe<
        CodeTheoryData & {
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || !payload.title || !payload.simpleDefinition) {
        if (payload?.guardReason) {
          setTheoryGuard({
            reason: payload.guardReason,
            message: payload.error || 'Please enter a Computer Science or AI topic.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload?.error || 'Could not load theory notes right now.');
      }
      setTheoryResult({
        title: payload.title,
        category: payload.category || 'CS & AI Basics',
        codingLanguage: payload.codingLanguage || scope,
        simpleDefinition: payload.simpleDefinition,
        keyConcepts: Array.isArray(payload.keyConcepts) ? payload.keyConcepts : [],
        comparison: payload.comparison,
        realWorldExamples: Array.isArray(payload.realWorldExamples) ? payload.realWorldExamples : [],
        examTips: Array.isArray(payload.examTips) ? payload.examTips : [],
        language: payload.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      });
      onNotify?.('ok', `Notes ready for "${payload.title}".`);
    } catch (err) {
      setTheoryMsg(err instanceof Error ? err.message : 'Theory lookup failed.');
    } finally {
      setIsLoadingTheory(false);
    }
  };

  const handleRunOutput = async () => {
    const trimmed = runCode.trim();
    if (trimmed.length < 2 || isRunning) return;
    if (codingLang === 'html' || codingLang === 'css') {
      onNotify?.('ok', `Live ${selectedLangMeta.label} preview refreshed.`);
      return;
    }
    setIsRunning(true);
    setOutputMsg(null);
    setOutputGuard(null);
    try {
      const response = await fetchWithBackoff('/api/code-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'output',
          codingLanguage: codingLang,
          input: trimmed,
          stdin: stdinText.trim(),
          language,
        }),
      });
      const payload = await parseJsonSafe<
        CodeOutputData & {
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || (!payload.stdout && !payload.explanation && !payload.errorMessage)) {
        if (payload?.guardReason) {
          setOutputGuard({
            reason: payload.guardReason,
            message: payload.error || 'Please enter a valid coding snippet.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload?.error || 'Could not simulate output right now.');
      }
      setOutputResult({
        codingLanguage: payload.codingLanguage || codingLang,
        languageLabel: payload.languageLabel || selectedLangMeta.label,
        hasError: Boolean(payload.hasError),
        stdout: payload.stdout || '',
        errorMessage: payload.errorMessage,
        explanation: payload.explanation || '',
        traceSteps: Array.isArray(payload.traceSteps) ? payload.traceSteps : [],
        language: payload.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      });
      onNotify?.('ok', `${selectedLangMeta.label} output ready.`);
    } catch (err) {
      setOutputMsg(err instanceof Error ? err.message : 'Output simulation failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopyFixed = async () => {
    if (!errorResult) return;
    try {
      await navigator.clipboard.writeText(errorResult.correctedCode);
      setCopiedFixed(true);
      onNotify?.('ok', 'Fixed code copied.');
      window.setTimeout(() => setCopiedFixed(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy code.');
    }
  };

  const handleSendFixedToOutput = () => {
    if (!errorResult) return;
    setCodingLang(errorResult.codingLanguage);
    setRunCode(errorResult.correctedCode);
    setOutputResult(null);
    setActiveTab('output');
    onNotify?.('ok', `Loaded fixed ${errorResult.languageLabel} code into Output Shower.`);
  };

  const renderLanguagePicker = (contextLabel: string) => (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-paper px-3 py-2">
      <div className="flex items-center gap-2 text-xs">
        <span className="font-semibold text-ink-muted">{contextLabel}:</span>
        <span className="font-mono font-bold text-[#641c32] dark:text-[#f4a4b8]">
          {selectedLangMeta.label} ({selectedLangMeta.ext})
        </span>
      </div>
      <div role="group" aria-label="Choose coding language" className="flex flex-wrap items-center gap-1">
        {CODING_LANGUAGES.map((lang) => {
          const active = codingLang === lang.id;
          return (
            <button
              key={lang.id}
              type="button"
              onClick={() => handleSelectCodingLang(lang.id)}
              aria-pressed={active}
              className={`min-h-[30px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#641c32] text-[#f5ebd7]'
                  : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8]'
              }`}
            >
              {lang.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header + 3-tab Switcher */}
      <section className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule/80 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              <Code2 className="h-4 w-4" aria-hidden="true" />
              <span>Computer &amp; Coding Basics</span>
            </p>
            <h2 className="font-display mt-1 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-2xl">
              Python, Java, HTML &amp; CSS — Error Checker, Theory &amp; Output
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">
              School-friendly coding helper: spot simple syntax mistakes, revise CS &amp; AI concepts, and see live or traced output in {LANGUAGE_MAP[language].label}.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Computer & Coding tools"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-rule bg-paper p-1 shrink-0"
          >
            {[
              { id: 'error_check' as CodeLabTab, label: 'Error Checker', icon: Bug },
              { id: 'theory' as CodeLabTab, label: 'Theory & AI', icon: BookOpenCheck },
              { id: 'output' as CodeLabTab, label: 'Output Shower', icon: Terminal },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#641c32] text-[#f5ebd7]'
                      : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1. ERROR CHECKER */}
        {activeTab === 'error_check' && (
          <div className="mt-5 space-y-4">
            {renderLanguagePicker('Checking language')}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <MediaInputToolbar
                language={language}
                disabled={isChecking}
                maxChars={4500}
                onTextExtracted={(txt) => {
                  setErrorCode((prev) => (prev.trim() ? `${prev.trim()}\n${txt}` : txt).slice(0, 4500));
                  setErrorMsg(null);
                  setErrorGuard(null);
                }}
                onNotify={onNotify}
              />
              <button
                type="button"
                onClick={() => {
                  setErrorCode(ERROR_PRESETS[codingLang]);
                  setErrorResult(null);
                }}
                className="rounded-lg border border-rule bg-paper px-3 py-1.5 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap cursor-pointer"
              >
                Load sample {selectedLangMeta.label} bug
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-rule bg-[#1a2232]">
              <div className="flex items-center justify-between border-b border-white/10 bg-[#121826] px-3.5 py-2 text-[11px] font-mono text-[#f5ebd7]/85">
                <span>Selected Language: <strong className="text-[#d4af61]">{selectedLangMeta.label}</strong></span>
                <span className="text-[#f5ebd7]/55">code{selectedLangMeta.ext}</span>
              </div>
              <textarea
                rows={8}
                value={errorCode}
                onChange={(e) => {
                  setErrorCode(e.target.value);
                  setErrorMsg(null);
                }}
                spellCheck={false}
                maxLength={4500}
                placeholder={`Paste your ${selectedLangMeta.label} code here to find beginner mistakes...`}
                className="w-full resize-y bg-[#1a2232] px-4 py-3 font-mono text-[13px] leading-relaxed text-[#f5ebd7] placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-muted">
                Checks simple syntax, missing brackets/colons/semicolons, tags &amp; typos (beginner-friendly).
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorCode('');
                    setErrorResult(null);
                    setErrorGuard(null);
                    setErrorMsg(null);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 text-xs font-semibold text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCheckErrors()}
                  disabled={errorCode.trim().length < 3 || isChecking}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#641c32] px-5 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-55 whitespace-nowrap cursor-pointer"
                >
                  {isChecking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Checking {selectedLangMeta.label}...</span>
                    </>
                  ) : (
                    <>
                      <Bug className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                      <span>Check {selectedLangMeta.label} Errors</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {errorGuard && (
              <GuardNoticeBanner
                notice={errorGuard}
                onDismiss={() => setErrorGuard(null)}
                onNavigateView={onNavigateView}
              />
            )}
            {errorMsg && !errorGuard && (
              <div className="flex items-center gap-2 rounded-xl border border-coral-err/30 bg-coral-soft px-4 py-3 text-xs font-medium text-coral-err">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* 2. THEORY & AI BASICS */}
        {activeTab === 'theory' && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-paper px-3 py-2">
              <span className="text-xs font-semibold text-ink-muted">Topic focus:</span>
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { id: 'general' as const, label: 'All CS & AI' },
                  ...CODING_LANGUAGES.map((l) => ({ id: l.id, label: l.label })),
                ].map((opt) => {
                  const active = theoryScope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheoryScope(opt.id)}
                      className={`min-h-[30px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#641c32] text-[#f5ebd7]'
                          : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
                Presets:
              </span>
              {THEORY_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTheoryScope(p.scope);
                    setTheoryInput(p.text);
                    void handleAskTheory(p.text, p.scope);
                  }}
                  className="rounded-lg border border-rule bg-paper px-2.5 py-1 text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:bg-[#f5ebd7]/75 dark:hover:bg-[#2b251b]/75 hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <MediaInputToolbar
              language={language}
              disabled={isLoadingTheory}
              maxChars={3000}
              onTextExtracted={(txt) => {
                setTheoryInput((prev) => (prev.trim() ? `${prev.trim()}\n${txt}` : txt).slice(0, 3000));
                setTheoryMsg(null);
                setTheoryGuard(null);
              }}
              onNotify={onNotify}
            />

            <textarea
              rows={3}
              value={theoryInput}
              onChange={(e) => {
                setTheoryInput(e.target.value);
                setTheoryMsg(null);
              }}
              maxLength={3000}
              placeholder="Ask about any coding concept or AI topic — e.g., 'What is Artificial Intelligence?', 'Explain Python loops', 'Difference between HTML and CSS', or 'What is a variable in Java?'"
              className="w-full resize-y rounded-xl border border-rule bg-paper px-4 py-3 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setTheoryInput('');
                  setTheoryResult(null);
                  setTheoryGuard(null);
                  setTheoryMsg(null);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 text-xs font-semibold text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={() => void handleAskTheory()}
                disabled={theoryInput.trim().length < 3 || isLoadingTheory}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#641c32] px-5 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-55 whitespace-nowrap cursor-pointer"
              >
                {isLoadingTheory ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Explaining...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                    <span>Explain Concept</span>
                  </>
                )}
              </button>
            </div>

            {theoryGuard && (
              <GuardNoticeBanner
                notice={theoryGuard}
                onDismiss={() => setTheoryGuard(null)}
                onNavigateView={onNavigateView}
              />
            )}
            {theoryMsg && !theoryGuard && (
              <div className="flex items-center gap-2 rounded-xl border border-coral-err/30 bg-coral-soft px-4 py-3 text-xs font-medium text-coral-err">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{theoryMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* 3. OUTPUT SHOWER */}
        {activeTab === 'output' && (
          <div className="mt-5 space-y-4">
            {renderLanguagePicker('Output language')}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-muted">
                {codingLang === 'html' || codingLang === 'css'
                  ? `Instant live sandboxed preview for ${selectedLangMeta.label} (updates as you type).`
                  : `Shows exact console output and a beginner step-by-step trace for ${selectedLangMeta.label}.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setRunCode(OUTPUT_PRESETS[codingLang]);
                  if (codingLang === 'css') setCssSampleHtml(DEFAULT_CSS_SAMPLE_HTML);
                  setOutputResult(null);
                }}
                className="rounded-lg border border-rule bg-paper px-3 py-1.5 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap cursor-pointer"
              >
                Load {selectedLangMeta.label} example
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Editor Panel */}
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-rule bg-[#1a2232]">
                  <div className="flex items-center justify-between border-b border-white/10 bg-[#121826] px-3.5 py-2 text-[11px] font-mono text-[#f5ebd7]/85">
                    <span>Input · <strong className="text-[#d4af61]">{selectedLangMeta.label}</strong></span>
                    <span className="text-[#f5ebd7]/55">main{selectedLangMeta.ext}</span>
                  </div>
                  <textarea
                    rows={10}
                    value={runCode}
                    onChange={(e) => {
                      setRunCode(e.target.value);
                      setOutputMsg(null);
                    }}
                    spellCheck={false}
                    maxLength={4500}
                    placeholder={`Write your ${selectedLangMeta.label} code here...`}
                    className="w-full resize-y bg-[#1a2232] px-4 py-3 font-mono text-[13px] leading-relaxed text-[#f5ebd7] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {codingLang === 'css' && (
                  <label className="block text-[11px] font-semibold text-ink-muted">
                    Sample HTML to preview your CSS on (editable)
                    <textarea
                      rows={4}
                      value={cssSampleHtml}
                      onChange={(e) => setCssSampleHtml(e.target.value)}
                      spellCheck={false}
                      className="mt-1 w-full resize-y rounded-xl border border-rule bg-paper px-3 py-2 font-mono text-xs text-[#202b43] dark:text-[#f3f0e8]"
                    />
                  </label>
                )}

                {(codingLang === 'python' || codingLang === 'java') && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-semibold text-ink-muted">
                      Optional Program Input (stdin — one value per line if your code uses input()/Scanner)
                      <textarea
                        rows={2}
                        value={stdinText}
                        onChange={(e) => setStdinText(e.target.value)}
                        placeholder="e.g., 5"
                        className="mt-1 w-full resize-y rounded-xl border border-rule bg-paper px-3 py-2 font-mono text-xs text-[#202b43] dark:text-[#f3f0e8]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleRunOutput()}
                      disabled={runCode.trim().length < 2 || isRunning}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#641c32] px-5 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-55 cursor-pointer"
                    >
                      {isRunning ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Running {selectedLangMeta.label}...</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 fill-current text-[#d4af61]" aria-hidden="true" />
                          <span>Show {selectedLangMeta.label} Output</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Output Panel */}
              <div className="flex flex-col overflow-hidden rounded-xl border border-rule bg-paper">
                <div className="flex items-center justify-between border-b border-rule bg-[#f8efd6]/65 dark:bg-[#272013]/65 px-3.5 py-2 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                    <span>Output</span>
                  </span>
                  <span className="font-mono font-bold text-[#641c32] dark:text-[#f4a4b8]">
                    Language: {selectedLangMeta.label}
                  </span>
                </div>

                {codingLang === 'html' || codingLang === 'css' ? (
                  <iframe
                    title={`Live ${selectedLangMeta.label} preview`}
                    sandbox=""
                    srcDoc={webPreviewSrcDoc}
                    className="min-h-[260px] w-full flex-1 bg-white"
                  />
                ) : (
                  <div className="flex-1 bg-[#121826] p-4 font-mono text-[13px] leading-relaxed text-[#d9f99d] overflow-auto min-h-[260px]">
                    {isRunning ? (
                      <div className="flex items-center gap-2 text-[#f5ebd7]/75">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Tracing {selectedLangMeta.label} execution...</span>
                      </div>
                    ) : outputResult ? (
                      outputResult.hasError ? (
                        <div className="space-y-2 text-[#fca5a5]">
                          <p className="font-bold">Oops — error in {outputResult.languageLabel}:</p>
                          <p className="whitespace-pre-wrap">{outputResult.errorMessage || outputResult.explanation}</p>
                        </div>
                      ) : (
                        <pre className="whitespace-pre-wrap break-words text-[#e2e8f0]">
                          {outputResult.stdout || '(No console output printed)'}
                        </pre>
                      )
                    ) : (
                      <p className="text-slate-400">
                        Click &ldquo;Show {selectedLangMeta.label} Output&rdquo; to see the console result here.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {outputGuard && (
              <GuardNoticeBanner
                notice={outputGuard}
                onDismiss={() => setOutputGuard(null)}
                onNavigateView={onNavigateView}
              />
            )}
            {outputMsg && !outputGuard && (
              <div className="flex items-center gap-2 rounded-xl border border-coral-err/30 bg-coral-soft px-4 py-3 text-xs font-medium text-coral-err">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{outputMsg}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* RESULT PANEL 1: ERROR CHECKER */}
      {activeTab === 'error_check' && errorResult && (
        <section className="stagger-rise space-y-5 rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-4">
            <div>
              <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                Error Check Result · Language: <span className="font-mono">{errorResult.languageLabel}</span>
              </p>
              <h3 className="font-display mt-1 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {errorResult.hasErrors
                  ? `Found ${errorResult.errors.length} beginner issue${errorResult.errors.length > 1 ? 's' : ''}`
                  : 'Looks clean! No errors found'}
              </h3>
              <p className="mt-1 text-sm text-[#202b43]/80 dark:text-[#d5dbe7]">{errorResult.summary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyFixed()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] cursor-pointer"
              >
                {copiedFixed ? <Check className="h-3.5 w-3.5 text-emerald-ok" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedFixed ? 'Copied' : 'Copy Fixed Code'}</span>
              </button>
              <button
                type="button"
                onClick={handleSendFixedToOutput}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#202b43] px-3.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#172033] cursor-pointer"
              >
                <span>See {errorResult.languageLabel} Output</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
              </button>
            </div>
          </div>

          {errorResult.hasErrors ? (
            <div className="space-y-2.5">
              {errorResult.errors.map((err, i) => (
                <div key={i} className="rounded-xl border border-coral-err/25 bg-coral-soft/45 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-coral-err">{err.lineHint}</span>
                    <span aria-hidden="true" className="text-rule">·</span>
                    <span className="font-semibold text-[#202b43] dark:text-[#f3f0e8]">{err.kind}</span>
                  </div>
                  <p className="mt-1 text-[#202b43]/90 dark:text-[#eef0f6]">{err.explanation}</p>
                  <p className="mt-1 font-medium text-[#641c32] dark:text-[#f4a4b8]">Fix: {err.fixHint}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-ok/25 bg-emerald-soft/60 px-4 py-3 text-xs font-semibold text-emerald-ok">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Your {errorResult.languageLabel} code follows the basics cleanly.</span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-rule bg-[#1a2232]">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#121826] px-3.5 py-2 text-[11px] font-mono text-[#f5ebd7]/85">
              <span>Clean Corrected Code</span>
              <span className="font-bold text-[#d4af61]">{errorResult.languageLabel}</span>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#f5ebd7]">
              {errorResult.correctedCode}
            </pre>
          </div>

          <p className="rounded-xl border border-[#d4af61]/45 bg-[#f8efd6]/55 dark:bg-[#272013]/55 px-4 py-2.5 text-xs text-[#202b43] dark:text-[#f3f0e8]">
            <strong className="text-[#641c32] dark:text-[#f4a4b8]">Quick tip:</strong> {errorResult.tip}
          </p>
        </section>
      )}

      {/* RESULT PANEL 2: THEORY & AI BASICS */}
      {activeTab === 'theory' && theoryResult && (
        <section className="stagger-rise space-y-5 rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-4">
            <div>
              <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                {theoryResult.category}
                {theoryResult.codingLanguage && theoryResult.codingLanguage !== 'general'
                  ? ` · ${getLanguageLabel(theoryResult.codingLanguage)}`
                  : ''}
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {theoryResult.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                {theoryResult.simpleDefinition}
              </p>
            </div>
            {onAskAssistant && (
              <button
                type="button"
                onClick={() =>
                  onAskAssistant(`Give me 3 practice questions and simple answers on: ${theoryResult.title}`)
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#202b43] px-3.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#172033] shrink-0 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                <span>Quiz Me with Lumen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {theoryResult.keyConcepts.map((kc, i) => (
              <div key={i} className="rounded-xl border border-rule bg-paper p-4">
                <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">{kc.heading}</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">{kc.explanation}</p>
                {kc.example && (
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[#1a2232] px-3 py-2 font-mono text-[11px] text-[#f5ebd7]">
                    {kc.example}
                  </pre>
                )}
              </div>
            ))}
          </div>

          {theoryResult.comparison && theoryResult.comparison.rows.length > 0 && (
            <div className="rounded-xl border border-rule bg-paper p-4">
              <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {theoryResult.comparison.labelA} vs {theoryResult.comparison.labelB}
              </h4>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-rule text-[11px] text-ink-muted">
                      <th className="py-1.5 pr-3 font-semibold">Feature</th>
                      <th className="py-1.5 pr-3 font-semibold">{theoryResult.comparison.labelA}</th>
                      <th className="py-1.5 font-semibold">{theoryResult.comparison.labelB}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule/70">
                    {theoryResult.comparison.rows.map((r, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-3 font-semibold text-[#202b43] dark:text-[#f3f0e8]">{r.aspect}</td>
                        <td className="py-2 pr-3 text-[#202b43]/85 dark:text-[#eef0f6]">{r.columnA}</td>
                        <td className="py-2 text-[#202b43]/85 dark:text-[#eef0f6]">{r.columnB}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {theoryResult.realWorldExamples.length > 0 && (
              <div className="rounded-xl border border-rule bg-paper p-4">
                <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Real-World Examples</h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#202b43]/85 dark:text-[#eef0f6]">
                  {theoryResult.realWorldExamples.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              </div>
            )}
            {theoryResult.examTips.length > 0 && (
              <div className="rounded-xl border border-rule bg-paper p-4">
                <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Exam Tips</h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#202b43]/85 dark:text-[#eef0f6]">
                  {theoryResult.examTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* RESULT PANEL 3: DRY-RUN TRACE FOR PYTHON & JAVA */}
      {activeTab === 'output' && outputResult && (codingLang === 'python' || codingLang === 'java') && (
        <section className="stagger-rise space-y-4 rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
              How This Output Was Produced
            </h3>
            <span className="font-mono text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">
              Language: {outputResult.languageLabel}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">{outputResult.explanation}</p>
          {outputResult.traceSteps.length > 0 && (
            <ol className="space-y-2 text-xs">
              {outputResult.traceSteps.map((st, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-rule bg-paper px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono font-bold text-[#641c32] dark:text-[#f4a4b8]">{st.step}: </span>
                    <span className="text-[#202b43]/90 dark:text-[#eef0f6]">{st.explanation}</span>
                  </div>
                  {st.variableState && (
                    <span className="rounded-md bg-sheet border border-rule px-2 py-0.5 font-mono text-[11px] text-[#202b43] dark:text-[#f3f0e8] shrink-0">
                      {st.variableState}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}

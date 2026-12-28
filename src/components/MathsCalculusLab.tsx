import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sigma,
  Sparkles,
} from 'lucide-react';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import {
  AppView,
  GuardNotice,
  LANGUAGE_MAP,
  MathsChapter,
  MathsSolveData,
  OutputLanguage,
} from '../types/study';
import { ExactDiagramCanvas } from './ExactDiagramCanvas';
import { GuardNoticeBanner } from './GuardNoticeBanner';
import { MediaInputToolbar } from './MediaInputToolbar';

interface MathsCalculusLabProps {
  language: OutputLanguage;
  onNavigateView?: (view: AppView) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const MATHS_CHAPTERS: { id: MathsChapter; label: string }[] = [
  { id: 'auto', label: 'Auto-Detect' },
  { id: 'complex_integration', label: 'Complex Integration' },
  { id: 'differentiation', label: 'Differentiation' },
  { id: 'integration', label: 'Integration' },
  { id: 'differential_eq', label: 'Differential Eq.' },
  { id: 'vectors_matrices', label: 'Vectors & Matrices' },
  { id: 'limits_series', label: 'Limits, Continuity & Series' },
];

interface MathsPreset {
  id: string;
  label: string;
  chapter: MathsChapter;
  question: string;
}

const MATHS_PRESETS: readonly MathsPreset[] = [
  {
    id: 'cauchy-integral',
    label: 'Complex: Cauchy Integral',
    chapter: 'complex_integration',
    question:
      'Evaluate the complex contour integral ∮_C (1 / (z² + 1)) dz where C is the positively oriented circle |z - i| = 1. Show the poles on the Argand plane, identify which pole lies inside C, and apply Cauchy’s Integral Formula.',
  },
  {
    id: 'residue-semicircle',
    label: 'Complex: Residue Theorem',
    chapter: 'complex_integration',
    question:
      'Use an upper semicircular contour in the complex plane and the Residue Theorem to evaluate ∫_{-∞}^{∞} dx / (x² + 4). Plot the semicircular contour, orientation arrows, and the pole at z = 2i.',
  },
  {
    id: 'tangent-normal',
    label: 'Diff: Tangent & Normal',
    chapter: 'differentiation',
    question:
      'Find the equations of the tangent and normal lines to the curve f(x) = x³ - 3x at x = 2. Also identify local extrema and plot f(x), the tangent, the normal, and the point of tangency.',
  },
  {
    id: 'area-between',
    label: 'Integral: Area Between Curves',
    chapter: 'integration',
    question:
      'Find the exact area enclosed between the parabola y = x² and the line y = 2x from x = 0 to x = 2. Shade the enclosed region and mark both intersection points.',
  },
  {
    id: 'definite-sin',
    label: 'Integral: ∫₀^π sin(x) dx',
    chapter: 'integration',
    question:
      'Evaluate the definite integral ∫₀^π sin(x) dx step by step and show the shaded area under the curve y = sin(x) between x = 0 and x = π.',
  },
  {
    id: 'ode-decay',
    label: 'ODE: dy/dx = -y, y(0) = 2',
    chapter: 'differential_eq',
    question:
      'Solve the first-order differential equation dy/dx = -y with initial condition y(0) = 2. Plot the particular solution curve y(x) = 2e^{-x}, mark y(0) = 2, and show the initial tangent slope.',
  },
  {
    id: 'limit-sinc',
    label: 'Limit: sin(x)/x (Hole)',
    chapter: 'limits_series',
    question:
      'Evaluate lim_{x→0} sin(x)/x using the Squeeze Theorem or L’Hôpital’s Rule. State LHL and RHL, explain why x = 0 is a removable discontinuity, and plot y = sin(x)/x with an open hole at (0, 1) and dashed line y = 1.',
  },
  {
    id: 'continuity-piecewise',
    label: 'Continuity: Piecewise Jump',
    chapter: 'limits_series',
    question:
      'Check the continuity of the piecewise function f(x) = { x² + 1 for x < 2; 3 for x = 2; 2x + 1 for x > 2 } at x = 2. Compute LHL, RHL, and f(2), plot each branch separately, and mark filled vs open dots at x = 2.',
  },
  {
    id: 'differentiability-abs',
    label: 'Differentiability: |x - 1|',
    chapter: 'limits_series',
    question:
      'Examine whether f(x) = |x - 1| is continuous and differentiable at x = 1. Compare LHL, RHL, f(1), LHD, and RHD, and plot the V-shaped graph with the sharp corner and left/right slopes.',
  },
];

export function MathsCalculusLab({
  language,
  onNavigateView,
  onAskAssistant,
  onNotify,
}: MathsCalculusLabProps) {
  const [chapter, setChapter] = useState<MathsChapter>('complex_integration');
  const [question, setQuestion] = useState<string>(MATHS_PRESETS[0].question);
  const [isSolving, setIsSolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardNotice, setGuardNotice] = useState<GuardNotice | null>(null);
  const [result, setResult] = useState<MathsSolveData | null>(null);

  const handleSolve = async () => {
    const trimmed = question.trim();
    if (trimmed.length < 4) {
      setError('Please enter a mathematics or calculus question to solve.');
      return;
    }

    setIsSolving(true);
    setError(null);
    setGuardNotice(null);

    try {
      const response = await fetchWithBackoff('/api/maths-solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapter,
          question: trimmed,
          language,
        }),
      });

      const parsed = await parseJsonSafe<
        MathsSolveData & {
          error?: string;
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);

      if (!response.ok || !parsed.finalAnswer || !parsed.exactDiagram) {
        if (parsed.guardReason) {
          setGuardNotice({
            reason: parsed.guardReason,
            message: parsed.error || 'This input does not belong in the Maths & Calculus Lab.',
            detectedSubject: parsed.detectedSubject,
            suggestedSection: parsed.suggestedSection,
          });
        }
        throw new Error(parsed.error || 'Could not solve this maths question right now.');
      }

      const normalized: MathsSolveData = {
        title: parsed.title || 'Maths Solution',
        chapter: parsed.chapter || chapter,
        finalAnswer: parsed.finalAnswer,
        results: Array.isArray(parsed.results) ? parsed.results : [],
        formulasUsed: Array.isArray(parsed.formulasUsed) ? parsed.formulasUsed : [],
        steps: Array.isArray(parsed.steps) ? parsed.steps : [],
        exactDiagram: parsed.exactDiagram,
        examTips: Array.isArray(parsed.examTips) ? parsed.examTips : [],
        language: parsed.language || language,
        createdAt: parsed.createdAt || new Date().toISOString(),
      };

      setResult(normalized);
      onNotify?.('ok', `Solved "${normalized.title}" with exact side-by-side diagram.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Maths solver encountered an error.';
      setError(msg);
      onNotify?.('error', msg);
    } finally {
      setIsSolving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <section className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              Mathematics & Calculus Lab · {LANGUAGE_MAP[language].shortLabel}
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-2xl">
              Limits, Continuity, Calculus & Complex Integration
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-[#202b43]/75 dark:text-[#d5dbe7]">
              Solve limits (LHL/RHL, L’Hôpital), continuity & differentiability (holes, jumps, corners, asymptotes), complex contour integrals, derivatives, definite integrals, ODEs, and vectors with an exact diagram placed sideways to your solution.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af61]/70 bg-[#f8efd6] dark:bg-[#272013] px-2.5 py-1 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8]">
            <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Side-by-Side Solution & Plot</span>
          </span>
        </div>

        {/* Chapter Switcher */}
        <div className="mt-4">
          <p className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Select Chapter / Topic</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {MATHS_CHAPTERS.map((ch) => {
              const active = chapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChapter(ch.id)}
                  className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7] shadow-xs'
                      : 'border-rule bg-paper/60 text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* One-Click Presets */}
        <div className="mt-4">
          <p className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
            Quick Example Questions
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {MATHS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setChapter(preset.chapter);
                  setQuestion(preset.question);
                  setError(null);
                  setGuardNotice(null);
                }}
                className="min-h-[32px] rounded-lg border border-rule bg-paper/70 px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Media Import Toolbar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3">
          <span className="text-xs font-medium text-ink-muted">Import maths problem from:</span>
          <MediaInputToolbar
            language={language}
            disabled={isSolving}
            maxChars={4000}
            onTextExtracted={(extracted) => {
              setQuestion(extracted);
              setError(null);
              setGuardNotice(null);
            }}
            onNotify={onNotify}
          />
        </div>

        {/* Question Input */}
        <label className="mt-3 block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
          <span>Problem Statement</span>
          <textarea
            rows={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Check continuity of f(x) = { x²+1 for x<2; 3 for x=2; 2x+1 for x>2 } at x=2, evaluate lim_{x→0} sin(x)/x, or solve ∮_C (e^z/(z-1)) dz around |z|=2..."
            className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] p-3 font-mono text-xs leading-relaxed text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none sm:text-sm"
          />
        </label>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setQuestion('');
              setError(null);
              setGuardNotice(null);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper/70 px-3.5 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSolve()}
            disabled={isSolving}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#641c32] px-5 py-2 text-xs font-bold text-[#f5ebd7] transition-colors hover:bg-[#481224] disabled:opacity-60 cursor-pointer"
          >
            {isSolving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Solving & Drawing Exact Diagram...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                <span>Solve with Exact Diagram</span>
              </>
            )}
          </button>
        </div>

        {/* Guard / Error Notice */}
        {guardNotice ? (
          <div className="mt-3">
            <GuardNoticeBanner
              notice={guardNotice}
              onDismiss={() => {
                setGuardNotice(null);
                setError(null);
              }}
              onNavigateView={onNavigateView}
            />
          </div>
        ) : (
          error && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-[#311418] px-3.5 py-2.5 text-xs text-red-900 dark:text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )
        )}
      </section>

      {/* Side-by-Side Solution (Left) + Exact Diagram (Right, Sticky) */}
      {result && (
        <section className="stagger-rise space-y-5 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_12px_36px_-18px_rgba(32,43,67,0.2)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">{result.chapter}</p>
              <h3 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {result.title}
              </h3>
            </div>
            {onAskAssistant && (
              <button
                type="button"
                onClick={() =>
                  onAskAssistant(
                    `Can you give me one more practice problem similar to "${result.title}" (${result.chapter}) and hint at how to set up the diagram?`
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] px-3 py-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f1e1b5] cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Practice Similar Problem</span>
              </button>
            )}
          </div>

          {/* Sideways Grid: Left Solution (7 cols) | Right Sticky Diagram (5 cols) */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            {/* LEFT: Answer, Key Results, Formulas, Derivation, Exam Tips */}
            <div className="space-y-4 lg:col-span-7">
              {/* Final Answer Banner */}
              <div className="rounded-xl border border-[#641c32]/30 dark:border-[#d9708e]/30 bg-[#f8efd6]/65 dark:bg-[#272013]/65 px-4 py-3.5">
                <p className="text-[11px] font-bold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
                  Final Answer
                </p>
                <p className="mt-1 font-mono text-sm font-bold leading-relaxed text-[#202b43] dark:text-[#f3f0e8] tabular-nums sm:text-base">
                  {result.finalAnswer}
                </p>
              </div>

              {/* Key Results Grid */}
              {result.results.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {result.results.map((item, idx) => (
                    <div key={idx} className="rounded-xl border border-rule bg-paper/65 px-3.5 py-2.5">
                      <p className="text-[11px] text-ink-muted">{item.label}</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                        {item.value}
                        {item.unit ? ` ${item.unit}` : ''}
                      </p>
                      {item.formula && (
                        <p className="mt-0.5 font-mono text-[10.5px] text-[#641c32] dark:text-[#f4a4b8]">
                          {item.formula}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Key Formulas */}
              {result.formulasUsed.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-rule/80 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                    <BookOpen className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                    <span>Formulas Used:</span>
                  </span>
                  {result.formulasUsed.map((eq, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-rule bg-paper/70 px-2.5 py-1 font-mono text-[11px] text-[#641c32] dark:text-[#f4a4b8]"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              )}

              {/* Step-by-Step Derivation */}
              {result.steps.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <h4 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                    Step-by-Step Solution
                  </h4>
                  <div className="space-y-2">
                    {result.steps.map((st, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-rule bg-paper/45 px-4 py-3 text-sm"
                      >
                        <p className="text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">
                          Step {st.stepNumber || idx + 1} · {st.title}
                        </p>
                        {st.expression && (
                          <p className="mt-1 rounded-md bg-sheet/80 px-2.5 py-1 font-mono text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                            {st.expression}
                          </p>
                        )}
                        <p className="mt-1.5 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                          {st.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Exam Tips */}
              {result.examTips.length > 0 && (
                <div className="rounded-xl border border-[#d4af61]/70 bg-[#fdf6e7] px-4 py-3">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">
                    <Lightbulb className="h-3.5 w-3.5 text-[#9c7426] dark:text-[#f0c96e]" aria-hidden="true" />
                    <span>Exam & Method Tips</span>
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                    {result.examTips.map((tip, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="font-bold text-[#9c7426] dark:text-[#f0c96e]">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* RIGHT: Sticky Exact Question Diagram */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <ExactDiagramCanvas diagram={result.exactDiagram} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

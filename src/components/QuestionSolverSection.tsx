import { useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import {
  AppView,
  GivenConditionItem,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
  ScienceSimulationKind,
  SolvedQuestionResponse,
} from '../types/study';
import { SchematicRenderer, ScientificGraphCanvas } from './ScientificGraphCanvas';
import { ExactDiagramCanvas } from './ExactDiagramCanvas';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

interface QuestionSolverSectionProps {
  language: OutputLanguage;
  onLaunchSimulator?: (kind: ScienceSimulationKind) => void;
  onNavigateView?: (view: AppView) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const SOLVER_TOPICS = [
  'Auto-Detect',
  'Calculus in Physics (Integration & Differentiation)',
  'Projectile on Inclined Plane',
  'Kinematics (Time & Motion)',
  'Forces & Inclined Plane',
  'Optics & Waves',
  'Electricity & Circuits',
  'Chemistry & Kinetics',
  'Biology & Processes',
  'Economics & Graphs',
] as const;

interface SolverPreset {
  id: string;
  label: string;
  topic: string;
  gist: string;
  comments: string;
  wantWhat: string;
  givens: Omit<GivenConditionItem, 'id'>[];
}

const SOLVER_PRESETS: readonly SolverPreset[] = [
  {
    id: 'chem-buffer',
    label: 'Chem: pH & Buffer Solution',
    topic: 'Chemistry & Kinetics',
    gist: 'Calculate the pH of a buffer solution containing 0.20 M acetic acid (CH₃COOH) and 0.15 M sodium acetate (CH₃COONa). Ka of acetic acid is 1.8 × 10⁻⁵.',
    comments: 'Use Henderson-Hasselbalch equation: pH = pKa + log([Salt]/[Acid]).',
    wantWhat: 'Find pKa, log ratio, and exact buffer pH with step-by-step working.',
    givens: [
      { symbol: '[Acid]', value: '0.20', unit: 'M' },
      { symbol: '[Salt]', value: '0.15', unit: 'M' },
      { symbol: 'Ka', value: '1.8e-5', unit: '' },
    ],
  },
  {
    id: 'bio-genetics',
    label: 'Bio: Dihybrid Cross Ratio',
    topic: 'Biology & Processes',
    gist: 'In a Mendel dihybrid cross between round yellow seeds (RrYy) and round yellow seeds (RrYy), calculate the expected phenotypic ratio and probability of getting pure homozygous recessive round green seeds (rr yy).',
    comments: 'Assume independent assortment and standard 9:3:3:1 Mendelian distribution.',
    wantWhat: 'List phenotypic distribution percentages and probability fraction for rr yy.',
    givens: [
      { symbol: 'Parents', value: 'RrYy × RrYy', unit: '' },
      { symbol: 'Traits', value: 'Seed Shape & Color', unit: '' },
    ],
  },
  {
    id: 'econ-market',
    label: 'Econ: Consumer Surplus & Equilibrium',
    topic: 'Economics & Graphs',
    gist: 'Given market demand Qd = 100 - 2P and supply Qs = 10 + 3P, find equilibrium price P* and quantity Q*, and calculate total consumer surplus at market equilibrium.',
    comments: 'Set Qd = Qs to solve for P*, then compute area of consumer surplus triangle.',
    wantWhat: 'Find P*, Q*, consumer surplus in currency, and plot S & D market graph.',
    givens: [
      { symbol: 'Qd', value: '100 - 2P', unit: '' },
      { symbol: 'Qs', value: '10 + 3P', unit: '' },
    ],
  },
  {
    id: 'inclined-proj',
    label: 'Physics: Projectile on Incline',
    topic: 'Projectile on Inclined Plane',
    gist: 'A ball is projected up an inclined plane of inclination β = 20° with initial speed v₀ = 28 m/s at an angle of 35° above the incline.',
    comments: 'g = 9.81 m/s², neglect air resistance. Launching UP the incline.',
    wantWhat: 'Find time of flight, range along the incline, and plot trajectory with slope line.',
    givens: [
      { symbol: 'v₀', value: '28', unit: 'm/s' },
      { symbol: 'α (above slope)', value: '35', unit: 'deg' },
      { symbol: 'β (incline)', value: '20', unit: 'deg' },
    ],
  },
  {
    id: 'given-time',
    label: 'Physics: Given Time Kinematics',
    topic: 'Kinematics (Time & Motion)',
    gist: 'A car starts with initial velocity u = 8 m/s and accelerates uniformly for time t = 5 s at a = 2.4 m/s².',
    comments: 'Time t is given. Assume straight-line motion without friction losses.',
    wantWhat: 'Calculate final velocity v, displacement s, and plot v(t) and s(t) graphs.',
    givens: [
      { symbol: 't', value: '5', unit: 's' },
      { symbol: 'u', value: '8', unit: 'm/s' },
      { symbol: 'a', value: '2.4', unit: 'm/s²' },
    ],
  },
  {
    id: 'var-accel',
    label: 'Physics: Variable Accel (Calculus)',
    topic: 'Calculus in Physics (Integration & Differentiation)',
    gist: 'A particle moves along the x-axis with variable acceleration a(t) = 6t - 2 m/s². Initially at t = 0, v(0) = 3 m/s and x(0) = 0 m.',
    comments: 'Use integration v(t) = ∫ a(t) dt and x(t) = ∫ v(t) dt with initial conditions.',
    wantWhat: 'Find v(t), x(t), values at t = 4 s, and draw the exact v(t) curve with shaded displacement area.',
    givens: [
      { symbol: 'a(t)', value: '6t - 2', unit: 'm/s²' },
      { symbol: 'v(0)', value: '3', unit: 'm/s' },
      { symbol: 't', value: '4', unit: 's' },
    ],
  },
];

const QUICK_GIVENS = [
  { symbol: 't', unit: 's' },
  { symbol: 'v₀', unit: 'm/s' },
  { symbol: 'a', unit: 'm/s²' },
  { symbol: 'θ', unit: 'deg' },
  { symbol: 'β', unit: 'deg' },
  { symbol: 'm', unit: 'kg' },
  { symbol: 'μ', unit: '' },
];

export function QuestionSolverSection({
  language,
  onLaunchSimulator,
  onNavigateView,
  onNotify,
}: QuestionSolverSectionProps) {
  const [topic, setTopic] = useState<string>('Auto-Detect');
  const [gist, setGist] = useState<string>('');
  const [comments, setComments] = useState<string>('');
  const [wantWhat, setWantWhat] = useState<string>('');
  const [givens, setGivens] = useState<GivenConditionItem[]>([]);
  const [reqSteps, setReqSteps] = useState(true);
  const [reqNumeric, setReqNumeric] = useState(true);
  const [reqGraph, setReqGraph] = useState(true);
  const [reqDiagram, setReqDiagram] = useState(true);

  const [isSolving, setIsSolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardNotice, setGuardNotice] = useState<GuardNotice | null>(null);
  const [solution, setSolution] = useState<SolvedQuestionResponse | null>(null);
  const [clarifyingInputs, setClarifyingInputs] = useState<Record<string, string>>({});

  const applyPreset = (preset: SolverPreset) => {
    setTopic(preset.topic);
    setGist(preset.gist);
    setComments(preset.comments);
    setWantWhat(preset.wantWhat);
    setGivens(preset.givens.map((g, idx) => ({ ...g, id: `g-${Date.now()}-${idx}` })));
    setClarifyingInputs({});
    setSolution(null);
    setGuardNotice(null);
    setError(null);
  };

  const handleClearForm = () => {
    setTopic('Auto-Detect');
    setGist('');
    setComments('');
    setWantWhat('');
    setGivens([]);
    setClarifyingInputs({});
    setSolution(null);
    setGuardNotice(null);
    setError(null);
  };

  const addGivenRow = (symbol = '', unit = '') => {
    setGivens((prev) => [
      ...prev,
      { id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, symbol, value: '', unit },
    ]);
  };

  const updateGivenRow = (id: string, field: keyof Omit<GivenConditionItem, 'id'>, val: string) => {
    setGivens((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: val } : item)));
  };

  const removeGivenRow = (id: string) => {
    setGivens((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSolve = async (extraClarifying?: Record<string, string>) => {
    if (!gist.trim() && givens.every((g) => !g.value.trim()) && !comments.trim()) {
      setError('Please enter your question, paste a problem, or choose an example preset above.');
      return;
    }

    const requestedOutputs = [
      reqSteps ? 'steps' : '',
      reqNumeric ? 'numeric' : '',
      reqGraph ? 'graph' : '',
      reqDiagram ? 'diagram' : '',
    ].filter(Boolean);

    setIsSolving(true);
    setError(null);
    setGuardNotice(null);
    if (!extraClarifying) setSolution(null);

    try {
      const response = await fetchWithBackoff('/api/solve-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          gist,
          givens: givens.map(({ symbol, value, unit }) => ({ symbol, value, unit })),
          comments,
          wantWhat,
          requestedOutputs: requestedOutputs.length > 0 ? requestedOutputs : ['steps', 'numeric', 'graph', 'diagram'],
          clarifyingValues: extraClarifying || clarifyingInputs,
          language,
        }),
      });

      const payload = await parseJsonSafe<
        SolvedQuestionResponse & {
          error?: string;
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || !payload.summaryAnswer) {
        if (payload.guardReason) {
          setGuardNotice({
            reason: payload.guardReason,
            message: payload.error || 'This input does not belong in the STEM Question Solver.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload.error || 'Could not solve this problem right now.');
      }

      const normalized: SolvedQuestionResponse = {
        title: payload.title || 'Problem Solution',
        detectedTopic: payload.detectedTopic || topic,
        needsMoreInfo: Boolean(payload.needsMoreInfo),
        clarifyingQuestion: payload.clarifyingQuestion,
        missingRequirements: Array.isArray(payload.missingRequirements)
          ? payload.missingRequirements
          : [],
        summaryAnswer: payload.summaryAnswer,
        results: Array.isArray(payload.results) ? payload.results : [],
        formulasUsed: Array.isArray(payload.formulasUsed) ? payload.formulasUsed : [],
        steps: Array.isArray(payload.steps) ? payload.steps : [],
        graph: payload.graph ?? null,
        schematic: payload.schematic ?? null,
        exactDiagram: payload.exactDiagram ?? null,
        suggestedScienceVisual: payload.suggestedScienceVisual ?? null,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      setSolution(normalized);
      if (normalized.needsMoreInfo && normalized.missingRequirements.length > 0) {
        const nextMap: Record<string, string> = { ...(extraClarifying || clarifyingInputs) };
        normalized.missingRequirements.forEach((m) => {
          if (nextMap[m.key] === undefined) nextMap[m.key] = '';
        });
        setClarifyingInputs(nextMap);
      }
      onNotify?.(
        'ok',
        payload.needsMoreInfo
          ? 'Symbolic solution ready — enter missing values below to compute exact numbers.'
          : 'Problem solved with graph & scientific diagram.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Problem solver encountered an error.';
      setError(msg);
      onNotify?.('error', msg);
    } finally {
      setIsSolving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Guided Input Form */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              Guided Question & Condition Solver · {LANGUAGE_MAP[language].shortLabel}
            </p>
            <h3 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Enter Problem Gist, Given Values & Extra Conditions
            </h3>
            <p className="mt-1 text-xs text-[#202b43]/75 dark:text-[#d5dbe7]">
              Provide whatever you have (given time, incline angle, speed, comments, or partial notes). If key numbers are missing, Lumen asks for the exact values required.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SOLVER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="min-h-[32px] rounded-lg border border-rule bg-paper/70 px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {/* Topic chips */}
          <div>
            <label className="block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Topic / Subject Domain</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SOLVER_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    topic === t
                      ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                      : 'border-rule bg-paper/55 text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Voice, Camera, Photo & PDF Input Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3">
            <span className="text-xs font-medium text-ink-muted">Import problem from:</span>
            <MediaInputToolbar
              language={language}
              disabled={isSolving}
              maxChars={3000}
              onTextExtracted={(extracted) => {
                setTopic('Auto-Detect');
                setGist(extracted);
                setComments('');
                setWantWhat('');
                setGivens([]);
                setSolution(null);
                setGuardNotice(null);
                setError(null);
              }}
              onNotify={onNotify}
            />
          </div>

          {/* Problem Gist + Comments */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <label className="block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <span>Question / Problem Gist</span>
              <textarea
                rows={4}
                value={gist}
                onChange={(e) => setGist(e.target.value)}
                placeholder="e.g. A ball is launched up an inclined plane of 20 deg at 28 m/s. Or: Time t = 4s is given, find final velocity and displacement..."
                className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] p-3 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
              />
            </label>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Conditions & Comments (assumptions, constraints, direction)</span>
                <textarea
                  rows={2}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="e.g. g = 9.81 m/s², neglect air resistance, shooting down the incline, find value at t = 2s..."
                  className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] p-2.5 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
                />
              </label>

              <label className="block text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>What Do You Specifically Require?</span>
                <input
                  type="text"
                  value={wantWhat}
                  onChange={(e) => setWantWhat(e.target.value)}
                  placeholder="e.g. Find range along slope, flight time, and plot y vs x graph"
                  className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Structured Given Values */}
          <div className="rounded-xl border border-rule bg-paper/55 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                Given Values & Known Variables
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_GIVENS.map((qg) => (
                  <button
                    key={qg.symbol}
                    type="button"
                    onClick={() => addGivenRow(qg.symbol, qg.unit)}
                    className="rounded-md border border-rule bg-sheet px-2 py-0.5 font-mono text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
                  >
                    +{qg.symbol}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addGivenRow('', '')}
                  className="inline-flex items-center gap-1 rounded-md border border-[#641c32]/40 dark:border-[#d9708e]/40 bg-[#f8efd6] dark:bg-[#272013] px-2.5 py-0.5 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Field</span>
                </button>
              </div>
            </div>

            {givens.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {givens.map((row) => (
                  <div
                    key={row.id}
                    className="flex min-w-0 items-center gap-1.5 rounded-lg border border-rule bg-sheet p-1.5"
                  >
                    <input
                      type="text"
                      value={row.symbol}
                      onChange={(e) => updateGivenRow(row.id, 'symbol', e.target.value)}
                      placeholder="Sym (t)"
                      aria-label="Variable symbol"
                      className="w-16 sm:w-20 min-w-0 rounded-md bg-paper/60 px-2 py-1 font-mono text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] focus:outline-none"
                    />
                    <span className="text-xs font-bold text-ink-muted">=</span>
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => updateGivenRow(row.id, 'value', e.target.value)}
                      placeholder="Value"
                      aria-label="Variable value"
                      className="min-w-0 flex-1 rounded-md bg-paper/60 px-2 py-1 font-mono text-xs text-[#202b43] dark:text-[#f3f0e8] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.unit || ''}
                      onChange={(e) => updateGivenRow(row.id, 'unit', e.target.value)}
                      placeholder="Unit"
                      aria-label="Variable unit"
                      className="w-14 rounded-md bg-paper/60 px-1.5 py-1 font-mono text-xs text-ink-muted focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeGivenRow(row.id)}
                      aria-label="Remove variable"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-ink-muted hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Output options + Solve CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#202b43] dark:text-[#f3f0e8]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reqSteps}
                  onChange={(e) => setReqSteps(e.target.checked)}
                  className="accent-[#641c32]"
                />
                <span>Step-by-Step Solution</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reqNumeric}
                  onChange={(e) => setReqNumeric(e.target.checked)}
                  className="accent-[#641c32]"
                />
                <span>Computed Results</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reqGraph}
                  onChange={(e) => setReqGraph(e.target.checked)}
                  className="accent-[#641c32]"
                />
                <span>Actual Plotted Graph</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reqDiagram}
                  onChange={(e) => setReqDiagram(e.target.checked)}
                  className="accent-[#641c32]"
                />
                <span>Scientific Diagram</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearForm}
                disabled={isSolving}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rule bg-paper/70 px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 disabled:opacity-60 cursor-pointer"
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
                    <span>Solving & Plotting...</span>
                  </>
                ) : (
                  <>
                    <Calculator className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                    <span>Solve & Plot Graph</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {guardNotice ? (
            <GuardNoticeBanner
              notice={guardNotice}
              onDismiss={() => {
                setGuardNotice(null);
                setError(null);
              }}
              onNavigateView={onNavigateView}
            />
          ) : (
            error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-[#311418] px-3.5 py-2.5 text-xs text-red-900 dark:text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Results & Missing Information Clarification Section */}
      {solution && (
        <div className="stagger-rise space-y-5 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_12px_36px_-18px_rgba(32,43,67,0.2)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">{solution.detectedTopic}</p>
              <h3 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {solution.title}
              </h3>
            </div>
            {solution.suggestedScienceVisual && onLaunchSimulator && (
              <button
                type="button"
                onClick={() => onLaunchSimulator(solution.suggestedScienceVisual!)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] px-3 py-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f1e1b5] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Interactive Simulator</span>
              </button>
            )}
          </div>

          {/* Ask What Is Required Prompt when inputs are incomplete */}
          {solution.needsMoreInfo && solution.missingRequirements.length > 0 && (
            <div className="rounded-xl border border-[#d4af61] bg-[#fdf6e7] p-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9c7426] dark:text-[#f0c96e]" />
                <div className="flex-1 space-y-3">
                  <div>
                    <h4 className="text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                      Additional Values Needed for Exact Numeric Output
                    </h4>
                    <p className="mt-0.5 text-xs text-[#202b43]/80 dark:text-[#d5dbe7]">
                      {solution.clarifyingQuestion ||
                        'Please enter the missing parameters below to calculate exact values and update the graph:'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {solution.missingRequirements.map((reqItem) => (
                      <label
                        key={reqItem.key}
                        className="rounded-lg border border-[#d4af61]/60 bg-sheet p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                          <span>{reqItem.label}</span>
                          {reqItem.unit && (
                            <span className="font-mono text-[11px] text-[#641c32] dark:text-[#f4a4b8]">
                              {reqItem.unit}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-ink-muted">{reqItem.reason}</p>
                        <input
                          type="text"
                          value={clarifyingInputs[reqItem.key] || ''}
                          onChange={(e) =>
                            setClarifyingInputs((prev) => ({
                              ...prev,
                              [reqItem.key]: e.target.value,
                            }))
                          }
                          placeholder={reqItem.example || `Enter ${reqItem.label}`}
                          className="mt-2 w-full rounded-md border border-rule bg-paper/70 px-2.5 py-1.5 font-mono text-xs text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSolve(clarifyingInputs)}
                    disabled={isSolving}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#641c32] px-4 py-1.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
                  >
                    {isSolving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#d4af61]" />
                    )}
                    <span>Submit Missing Values & Recalculate</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Side-by-Side Solution (Left) + Exact Diagram / Graph (Right, Sticky) */}
          {(() => {
            const hasVisuals = Boolean(solution.exactDiagram || solution.graph || solution.schematic);
            return (
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                {/* Left Column: Final Output, Computed Results, Equations & Steps */}
                <div className={`space-y-4 ${hasVisuals ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
                  {/* Direct Final Answer */}
                  <div className="rounded-xl border border-[#641c32]/25 dark:border-[#d9708e]/25 bg-[#f8efd6]/55 dark:bg-[#272013]/55 px-4 py-3.5">
                    <p className="text-[11px] font-bold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
                      Final Output
                    </p>
                    <p className="mt-1 text-sm font-medium leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                      {solution.summaryAnswer}
                    </p>
                  </div>

                  {/* Computed Quantities */}
                  {solution.results.length > 0 && (
                    <div
                      className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
                        hasVisuals ? '' : 'lg:grid-cols-4'
                      }`}
                    >
                      {solution.results.map((r, idx) => (
                        <div key={idx} className="rounded-xl border border-rule bg-paper/65 px-3.5 py-2.5">
                          <p className="text-[11px] text-ink-muted">{r.label}</p>
                          <p className="mt-0.5 font-mono text-base font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                            {r.value}
                            {r.unit ? ` ${r.unit}` : ''}
                          </p>
                          {r.formula && (
                            <p className="mt-0.5 font-mono text-[10.5px] text-[#641c32] dark:text-[#f4a4b8]">{r.formula}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Formulas & Step-by-Step Solution */}
                  {solution.formulasUsed.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-rule/80 pt-4 text-xs">
                      <span className="font-semibold text-[#202b43] dark:text-[#f3f0e8]">Key Equations:</span>
                      {solution.formulasUsed.map((eq, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-rule bg-paper/70 px-2.5 py-1 font-mono text-[11px] text-[#641c32] dark:text-[#f4a4b8]"
                        >
                          {eq}
                        </span>
                      ))}
                    </div>
                  )}

                  {solution.steps.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                        Step-by-Step Derivation
                      </h4>
                      <div className="space-y-2">
                        {solution.steps.map((st, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-rule bg-paper/45 px-4 py-3 text-sm"
                          >
                            <p className="text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">
                              Step {st.stepNumber || idx + 1} · {st.title}
                            </p>
                            {st.expression && (
                              <p className="mt-1 font-mono text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                                {st.expression}
                              </p>
                            )}
                            <p className="mt-1 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                              {st.explanation}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Sticky Exact Diagram (primary) + Graph + fallback Schematic only if no exactDiagram */}
                {hasVisuals && (
                  <div className="space-y-4 lg:col-span-5 lg:sticky lg:top-24">
                    {solution.exactDiagram && <ExactDiagramCanvas diagram={solution.exactDiagram} />}
                    {solution.graph && <ScientificGraphCanvas graph={solution.graph} />}
                    {!solution.exactDiagram && solution.schematic && (
                      <SchematicRenderer schematic={solution.schematic} />
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AppView,
  ChemicalReactionData,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
} from '../types/study';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

interface ReactantRow {
  id: string;
  formula: string;
  state: string;
}

interface ChemicalReactionLabProps {
  language: OutputLanguage;
  onNavigateView?: (view: AppView) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

interface ReactionPreset {
  id: string;
  label: string;
  mode: 'reactants' | 'text';
  reactants?: { formula: string; state: string }[];
  conditions?: string;
  text?: string;
}

const QUICK_CHEMICALS = [
  'NaOH',
  'HCl',
  'H2SO4',
  'Fe',
  'CuSO4',
  'AgNO3',
  'NaCl',
  'CH4',
  'O2',
  'H2O',
  'CO2',
  'CaCO3',
  'Zn',
  'NH3',
  'N2',
  'H2',
  'KMnO4',
  'H2C2O4',
];

const REACTION_PRESETS: ReactionPreset[] = [
  {
    id: 'neutralization',
    label: 'NaOH + H₂SO₄',
    mode: 'reactants',
    reactants: [
      { formula: 'NaOH', state: 'aq' },
      { formula: 'H2SO4', state: 'aq' },
    ],
    conditions: 'Room temperature, aqueous medium',
  },
  {
    id: 'displacement',
    label: 'Fe + CuSO₄',
    mode: 'reactants',
    reactants: [
      { formula: 'Fe', state: 's' },
      { formula: 'CuSO4', state: 'aq' },
    ],
    conditions: 'Aqueous solution',
  },
  {
    id: 'redox_3',
    label: 'KMnO₄ + H₂C₂O₄ + H₂SO₄ (3 reactants)',
    mode: 'reactants',
    reactants: [
      { formula: 'KMnO4', state: 'aq' },
      { formula: 'H2C2O4', state: 'aq' },
      { formula: 'H2SO4', state: 'aq' },
    ],
    conditions: 'Warm (60 °C), acidic medium',
  },
  {
    id: 'haber',
    label: 'Haber Process',
    mode: 'reactants',
    reactants: [
      { formula: 'N2', state: 'g' },
      { formula: 'H2', state: 'g' },
    ],
    conditions: '450 °C, 200 atm, Fe catalyst',
  },
  {
    id: 'decomposition',
    label: 'CaCO₃ Thermal Decomposition',
    mode: 'reactants',
    reactants: [{ formula: 'CaCO3', state: 's' }],
    conditions: 'Heat (Δ, ~900 °C)',
  },
  {
    id: 'no_reaction',
    label: 'Cu + dil. HCl (Feasibility)',
    mode: 'reactants',
    reactants: [
      { formula: 'Cu', state: 's' },
      { formula: 'HCl', state: 'aq' },
    ],
    conditions: 'Room temperature, dilute acid',
  },
  {
    id: 'text_photosynthesis',
    label: 'Photosynthesis (Text)',
    mode: 'text',
    text: 'Carbon dioxide and water react in the presence of sunlight and chlorophyll to produce glucose and oxygen gas.',
  },
];

let nextRowId = 10;
function makeRow(formula = '', state = 'auto'): ReactantRow {
  nextRowId += 1;
  return { id: `r-${nextRowId}`, formula, state };
}

export function ChemicalReactionLab({
  language,
  onNavigateView,
  onAskAssistant,
  onNotify,
}: ChemicalReactionLabProps) {
  const [inputMode, setInputMode] = useState<'reactants' | 'text'>('reactants');
  const [reactants, setReactants] = useState<ReactantRow[]>([
    { id: 'r-1', formula: 'KMnO4', state: 'aq' },
    { id: 'r-2', formula: 'H2C2O4', state: 'aq' },
    { id: 'r-3', formula: 'H2SO4', state: 'aq' },
  ]);
  const [conditions, setConditions] = useState('Warm (60 °C), acidic medium');
  const [textInput, setTextInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardNotice, setGuardNotice] = useState<GuardNotice | null>(null);
  const [result, setResult] = useState<ChemicalReactionData | null>(null);
  const [copied, setCopied] = useState(false);

  const filledReactants = reactants.filter((r) => r.formula.trim().length > 0);
  const canSubmit =
    inputMode === 'reactants'
      ? filledReactants.length >= 1
      : textInput.trim().length >= 3;

  const handleAddRow = (formula = '', state = 'auto') => {
    if (reactants.length >= 10) {
      onNotify?.('error', 'You can add up to 10 reactants at once.');
      return;
    }
    setReactants((prev) => [...prev, makeRow(formula, state)]);
  };

  const handleQuickChemical = (formula: string) => {
    setInputMode('reactants');
    setReactants((prev) => {
      const emptyIdx = prev.findIndex((r) => !r.formula.trim());
      if (emptyIdx >= 0) {
        const copy = prev.slice();
        copy[emptyIdx] = { ...copy[emptyIdx], formula };
        return copy;
      }
      if (prev.length >= 10) return prev;
      return [...prev, makeRow(formula, 'auto')];
    });
  };

  const handleUpdateRow = (id: string, field: 'formula' | 'state', value: string) => {
    setReactants((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleRemoveRow = (id: string) => {
    setReactants((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleApplyPreset = (preset: ReactionPreset) => {
    setError(null);
    setGuardNotice(null);
    if (preset.mode === 'reactants' && preset.reactants) {
      setInputMode('reactants');
      setReactants(preset.reactants.map((r) => makeRow(r.formula, r.state)));
      setConditions(preset.conditions || '');
    } else if (preset.text) {
      setInputMode('text');
      setTextInput(preset.text);
      setConditions('');
    }
  };

  const handleClear = () => {
    if (inputMode === 'reactants') {
      setReactants([makeRow('', 'auto'), makeRow('', 'auto')]);
      setConditions('');
    } else {
      setTextInput('');
    }
    setError(null);
    setGuardNotice(null);
  };

  const handleAnalyze = async () => {
    if (!canSubmit || isLoading) return;
    setIsLoading(true);
    setError(null);
    setGuardNotice(null);
    try {
      const response = await fetchWithBackoff('/api/chemical-reaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          inputMode === 'reactants'
            ? {
                reactants: filledReactants.map((r) => ({
                  formula: r.formula.trim(),
                  state: r.state,
                })),
                conditions: conditions.trim(),
                language,
              }
            : {
                text: textInput.trim(),
                conditions: conditions.trim(),
                language,
              }
        ),
      });
      const payload = await parseJsonSafe<
        ChemicalReactionData & {
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || !payload.balancedEquation || !payload.title) {
        if (payload?.guardReason) {
          setGuardNotice({
            reason: payload.guardReason,
            message: payload.error || 'Please enter a genuine chemistry reaction or reactants.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload?.error || 'Could not analyze this chemical reaction right now.');
      }
      setResult({
        title: payload.title,
        reactionType: payload.reactionType || 'Chemical Reaction',
        feasible: payload.feasible !== false,
        feasibilityNote: payload.feasibilityNote,
        unbalancedEquation: payload.unbalancedEquation || payload.balancedEquation,
        balancedEquation: payload.balancedEquation,
        netIonicEquation: payload.netIonicEquation,
        reactants: Array.isArray(payload.reactants) ? payload.reactants : [],
        products: Array.isArray(payload.products) ? payload.products : [],
        conditions: payload.conditions || {},
        enthalpySign: payload.enthalpySign || 'neutral',
        enthalpyNote: payload.enthalpyNote,
        observations: Array.isArray(payload.observations) ? payload.observations : [],
        balancingSteps: Array.isArray(payload.balancingSteps) ? payload.balancingSteps : [],
        atomCheck: Array.isArray(payload.atomCheck) ? payload.atomCheck : [],
        realWorldUse: payload.realWorldUse,
        safetyNote: payload.safetyNote,
        examTips: Array.isArray(payload.examTips) ? payload.examTips : [],
        language: payload.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      });
      onNotify?.('ok', `Balanced equation ready for "${payload.title}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reaction analysis failed.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyEquation = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.balancedEquation);
      setCopied(true);
      onNotify?.('ok', 'Balanced equation copied.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy to clipboard.');
    }
  };

  const conditionParts = result
    ? [
        result.conditions.temperature,
        result.conditions.pressure,
        result.conditions.catalyst,
        result.conditions.medium,
      ].filter(Boolean)
    : [];

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <section className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule/80 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <span>Chemical Reactions Lab</span>
            </p>
            <h2 className="font-display mt-1 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-2xl">
              Combine Reactants or Write Any Equation
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">
              Add 1 to 10 reactants with phases, or describe the reaction in plain text (including voice, photo, or PDF). Get balanced equations, atom verification, observations, and safety notes in {LANGUAGE_MAP[language].label}.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Reaction input style"
            className="flex items-center gap-1 rounded-xl border border-rule bg-paper p-1 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'reactants'}
              onClick={() => {
                setInputMode('reactants');
                setGuardNotice(null);
                setError(null);
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                inputMode === 'reactants'
                  ? 'bg-[#641c32] text-[#f5ebd7]'
                  : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              Add Reactants
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              onClick={() => {
                setInputMode('text');
                setGuardNotice(null);
                setError(null);
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                inputMode === 'text'
                  ? 'bg-[#641c32] text-[#f5ebd7]'
                  : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              Write in Text
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
            Presets:
          </span>
          {REACTION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="rounded-lg border border-rule bg-paper px-2.5 py-1 text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:bg-[#f5ebd7]/75 dark:hover:bg-[#2b251b]/75 hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Reactants Builder Mode */}
        {inputMode === 'reactants' ? (
          <div className="mt-5 space-y-4">
            <div className="space-y-2.5">
              {reactants.map((row, index) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
                >
                  <span className="inline-flex h-9 w-8 items-center justify-center rounded-lg bg-paper font-mono text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] border border-rule shrink-0">
                    {index === 0 ? `R${index + 1}` : '+'}
                  </span>
                  <input
                    type="text"
                    value={row.formula}
                    onChange={(e) => handleUpdateRow(row.id, 'formula', e.target.value)}
                    placeholder={`Reactant ${index + 1} (e.g., H2SO4, Iron, Ethanol)`}
                    aria-label={`Reactant ${index + 1} formula or name`}
                    className="min-h-[40px] flex-1 min-w-[180px] rounded-xl border border-rule bg-paper px-3.5 text-sm font-medium text-[#202b43] dark:text-[#f3f0e8] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet"
                  />
                  <select
                    value={row.state}
                    onChange={(e) => handleUpdateRow(row.id, 'state', e.target.value)}
                    aria-label={`Reactant ${index + 1} physical state`}
                    className="min-h-[40px] rounded-xl border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] shrink-0"
                  >
                    <option value="auto">Auto state</option>
                    <option value="s">(s) Solid</option>
                    <option value="l">(l) Liquid</option>
                    <option value="g">(g) Gas</option>
                    <option value="aq">(aq) Aqueous</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(row.id)}
                    disabled={reactants.length <= 1}
                    aria-label={`Remove reactant ${index + 1}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rule bg-paper text-ink-muted hover:border-coral-err/40 hover:text-coral-err disabled:opacity-35 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleAddRow()}
                disabled={reactants.length >= 10}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-dashed border-[#641c32]/45 dark:border-[#d9708e]/45 bg-[#f5ebd7]/45 dark:bg-[#231f17]/45 px-3.5 py-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Another Reactant ({reactants.length}/10)</span>
              </button>

              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-medium text-ink-muted mr-1">Quick add:</span>
                {QUICK_CHEMICALS.slice(0, 10).map((chem) => (
                  <button
                    key={chem}
                    type="button"
                    onClick={() => handleQuickChemical(chem)}
                    className="rounded-md border border-rule bg-paper px-2 py-0.5 font-mono text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    {chem}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-medium text-ink-muted mr-1">More:</span>
              {QUICK_CHEMICALS.slice(10).map((chem) => (
                <button
                  key={chem}
                  type="button"
                  onClick={() => handleQuickChemical(chem)}
                  className="rounded-md border border-rule bg-paper px-2 py-0.5 font-mono text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                >
                  {chem}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Free-form Text Mode with Voice, Camera, Photo, PDF */
          <div className="mt-5 space-y-3">
            <MediaInputToolbar
              language={language}
              disabled={isLoading}
              maxChars={3000}
              onTextExtracted={(extracted) => {
                setTextInput((prev) => (prev.trim() ? `${prev.trim()}\n${extracted}` : extracted).slice(0, 3000));
                setError(null);
                setGuardNotice(null);
              }}
              onNotify={onNotify}
            />
            <textarea
              rows={4}
              value={textInput}
              onChange={(e) => {
                setTextInput(e.target.value);
                setError(null);
              }}
              maxLength={3000}
              placeholder="Write reactants, an unbalanced equation, or a word problem — e.g. 'Fe + CuSO4', 'KMnO4 + FeSO4 + H2SO4', or 'Sodium carbonate reacts with dilute hydrochloric acid'."
              className="w-full resize-y rounded-xl border border-rule bg-paper px-4 py-3 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet"
            />
          </div>
        )}

        {/* Conditions + Actions */}
        <div className="mt-4 flex flex-col gap-3 border-t border-rule/80 pt-4 sm:flex-row sm:items-end sm:justify-between">
          <label className="flex-1 text-xs font-medium text-ink-muted">
            Optional Conditions (heat, catalyst, pressure, acid/base medium)
            <input
              type="text"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              placeholder="e.g., Heat (Δ), Sunlight, Fe catalyst, conc. H2SO4, room temp"
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-rule bg-paper px-3.5 text-sm text-[#202b43] dark:text-[#f3f0e8] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet"
            />
          </label>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClear}
              disabled={isLoading}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-4 text-xs font-semibold text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              onClick={() => void handleAnalyze()}
              disabled={!canSubmit || isLoading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#641c32] px-5 text-xs font-bold text-[#f5ebd7] shadow-sm transition-colors hover:bg-[#481224] disabled:opacity-55 whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Balancing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#d4af61] shrink-0" aria-hidden="true" />
                  <span>Balance &amp; Analyze</span>
                </>
              )}
            </button>
          </div>
        </div>

        {guardNotice && (
          <div className="mt-4">
            <GuardNoticeBanner
              notice={guardNotice}
              onDismiss={() => setGuardNotice(null)}
              onNavigateView={onNavigateView}
            />
          </div>
        )}

        {error && !guardNotice && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-coral-err/30 bg-coral-soft px-4 py-3 text-xs font-medium text-coral-err"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Output Reaction Stage */}
      {result && (
        <section className="stagger-rise space-y-5 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_12px_36px_-20px_rgba(32,43,67,0.18)] sm:p-7">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="text-[#641c32] dark:text-[#f4a4b8]">{result.reactionType}</span>
                <span aria-hidden="true" className="text-rule">·</span>
                <span
                  className={
                    result.enthalpySign === 'exothermic'
                      ? 'text-coral-err'
                      : result.enthalpySign === 'endothermic'
                        ? 'text-cobalt'
                        : 'text-ink-muted'
                  }
                >
                  {result.enthalpySign === 'exothermic'
                    ? 'Exothermic (releases heat)'
                    : result.enthalpySign === 'endothermic'
                      ? 'Endothermic (absorbs heat)'
                      : 'Thermally neutral / negligible'}
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {result.title}
              </h3>
              {result.enthalpyNote && (
                <p className="text-xs text-ink-muted">{result.enthalpyNote}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyEquation()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-ok" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Equation'}</span>
              </button>
              {onAskAssistant && (
                <button
                  type="button"
                  onClick={() =>
                    onAskAssistant(
                      `Explain the mechanism, limiting-reagent tips, and exam questions for this chemical reaction: ${result.balancedEquation}`
                    )
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#202b43] px-3.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#172033] whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                  <span>Ask Lumen</span>
                </button>
              )}
            </div>
          </div>

          {/* Feasibility Alert */}
          {!result.feasible && (
            <div className="flex items-start gap-2.5 rounded-xl border border-marigold/45 bg-marigold-soft px-4 py-3 text-sm text-[#202b43] dark:text-[#f3f0e8]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
              <div>
                <p className="font-bold text-amber-900 dark:text-amber-200">No Spontaneous Reaction Under Stated Conditions</p>
                {result.feasibilityNote && (
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-950/85">
                    {result.feasibilityNote}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Balanced Equation Display */}
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#f8efd6]/75 dark:from-[#231e13]/75 via-paper to-sheet p-5 text-center">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[#641c32] dark:text-[#f4a4b8] uppercase">
              Balanced Chemical Equation
            </p>
            <p className="mt-2 font-mono text-lg font-bold tracking-tight text-[#202b43] dark:text-[#f3f0e8] sm:text-2xl break-words">
              {result.balancedEquation}
            </p>
            {result.unbalancedEquation && result.unbalancedEquation !== result.balancedEquation && (
              <p className="mt-2 text-xs text-ink-muted">
                Unbalanced / skeleton:{' '}
                <span className="font-mono text-[#202b43]/80 dark:text-[#d5dbe7]">{result.unbalancedEquation}</span>
              </p>
            )}
            {result.netIonicEquation && (
              <p className="mt-1.5 text-xs text-ink-muted">
                Net ionic:{' '}
                <span className="font-mono font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                  {result.netIonicEquation}
                </span>
              </p>
            )}
          </div>

          {/* Visual Reactants -> Conditions -> Products Flow */}
          <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-11">
            {/* Reactants */}
            <div className="space-y-2 lg:col-span-5">
              <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Reactants ({result.reactants.length})
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {result.reactants.map((sp, i) => (
                  <div
                    key={`react-${sp.formula}-${i}`}
                    className="rounded-xl border border-rule bg-paper p-3"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                        {sp.coefficient && sp.coefficient !== '1' ? `${sp.coefficient} ` : ''}
                        {sp.formula}
                        {sp.state ? <span className="ml-0.5 text-xs font-medium text-ink-muted">{sp.state}</span> : null}
                      </p>
                      {sp.role && (
                        <span className="text-[10px] font-semibold text-[#641c32] dark:text-[#f4a4b8]">{sp.role}</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#202b43]/80 dark:text-[#d5dbe7]">{sp.name}</p>
                    {sp.appearance && (
                      <p className="mt-0.5 text-[11px] text-ink-muted">{sp.appearance}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Center Arrow & Conditions */}
            <div className="flex flex-col items-center justify-center gap-1.5 py-2 text-center lg:col-span-1">
              <ArrowRight className="h-6 w-6 rotate-90 text-[#641c32] dark:text-[#f4a4b8] lg:rotate-0" aria-hidden="true" />
              {conditionParts.length > 0 && (
                <p className="max-w-[140px] text-[10px] font-semibold leading-snug text-[#641c32] dark:text-[#f4a4b8]">
                  {conditionParts.join(' · ')}
                </p>
              )}
            </div>

            {/* Products */}
            <div className="space-y-2 lg:col-span-5">
              <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Products ({result.products.length})
              </p>
              {result.products.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  {result.products.map((sp, i) => (
                    <div
                      key={`prod-${sp.formula}-${i}`}
                      className="rounded-xl border border-emerald-ok/25 bg-emerald-soft/40 p-3"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                          {sp.coefficient && sp.coefficient !== '1' ? `${sp.coefficient} ` : ''}
                          {sp.formula}
                          {sp.state ? <span className="ml-0.5 text-xs font-medium text-ink-muted">{sp.state}</span> : null}
                        </p>
                        {sp.role && (
                          <span className="text-[10px] font-semibold text-emerald-ok">{sp.role}</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#202b43]/80 dark:text-[#d5dbe7]">{sp.name}</p>
                      {sp.appearance && (
                        <p className="mt-0.5 text-[11px] text-ink-muted">{sp.appearance}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-rule bg-paper p-4 text-center text-xs text-ink-muted">
                  No new products formed under stated conditions.
                </div>
              )}
            </div>
          </div>

          {/* Atom Verification Table + Step-by-step Balancing */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {result.atomCheck.length > 0 && (
              <div className="rounded-xl border border-rule bg-paper p-4 lg:col-span-5">
                <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Atom-by-Atom Balance Check
                </h4>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-rule text-[11px] text-ink-muted">
                        <th className="py-1.5 font-semibold">Element</th>
                        <th className="py-1.5 text-right font-semibold">Left</th>
                        <th className="py-1.5 text-right font-semibold">Right</th>
                        <th className="py-1.5 text-right font-semibold">Check</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule/70 font-mono tabular-nums">
                      {result.atomCheck.map((row) => (
                        <tr key={row.element}>
                          <td className="py-1.5 font-bold text-[#202b43] dark:text-[#f3f0e8]">{row.element}</td>
                          <td className="py-1.5 text-right text-[#202b43] dark:text-[#f3f0e8]">{row.leftCount}</td>
                          <td className="py-1.5 text-right text-[#202b43] dark:text-[#f3f0e8]">{row.rightCount}</td>
                          <td className="py-1.5 text-right font-sans">
                            {row.balanced ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-ok">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                OK
                              </span>
                            ) : (
                              <span className="font-semibold text-coral-err">Check</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className={`rounded-xl border border-rule bg-paper p-4 ${result.atomCheck.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
              <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                How to Balance (Step-by-Step)
              </h4>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#202b43]/90 dark:text-[#eef0f6]">
                {result.balancingSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sheet border border-rule font-mono text-[10px] font-bold text-[#641c32] dark:text-[#f4a4b8]">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Observations + Uses + Safety + Exam Tips */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {result.observations.length > 0 && (
              <div className="rounded-xl border border-rule bg-paper p-4">
                <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Lab Observations
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                  {result.observations.map((obs, i) => (
                    <li key={i}>{obs}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.examTips.length > 0 && (
              <div className="rounded-xl border border-rule bg-paper p-4">
                <h4 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Exam Tips &amp; Key Points
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                  {result.examTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {(result.realWorldUse || result.safetyNote) && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {result.realWorldUse && (
                <div className="rounded-xl border border-rule bg-sheet p-4 text-xs leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
                  <p className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Real-World Application</p>
                  <p className="mt-1">{result.realWorldUse}</p>
                </div>
              )}
              {result.safetyNote && (
                <div className="flex items-start gap-2.5 rounded-xl border border-coral-err/25 bg-coral-soft/55 p-4 text-xs leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-coral-err" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-coral-err">Lab Safety Note</p>
                    <p className="mt-0.5 text-[#202b43]/85 dark:text-[#eef0f6]">{result.safetyNote}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

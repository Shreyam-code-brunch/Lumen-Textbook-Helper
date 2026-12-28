import { useState } from 'react';
import {
  Briefcase,
  Calculator,
  Check,
  Copy,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  AppView,
  CommerceSolveData,
  CommerceTab,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
} from '../types/study';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';
import { ScientificGraphCanvas } from './ScientificGraphCanvas';

interface CommerceDeskViewProps {
  data?: CommerceSolveData;
  sourceText: string;
  language: OutputLanguage;
  isGenerating: boolean;
  guardNotice?: GuardNotice | null;
  onDismissGuardNotice?: () => void;
  onNavigateView?: (view: AppView) => void;
  onSolve: (input: string, mode: CommerceTab) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

interface CommercePreset {
  id: string;
  mode: CommerceTab;
  label: string;
  text: string;
}

const PRESETS: CommercePreset[] = [
  {
    id: 'journal_entries',
    mode: 'accountancy',
    label: 'Journal Entries Set',
    text:
      'Pass Journal Entries for April 2026:\n- Apr 1: Started business with cash ₹2,00,000 and furniture ₹50,000.\n- Apr 4: Purchased goods from Verma Traders on credit ₹40,000.\n- Apr 8: Sold goods for cash ₹30,000.\n- Apr 12: Paid ₹38,500 to Verma Traders in full settlement.\n- Apr 15: Paid office rent by cheque ₹12,000.',
  },
  {
    id: 'ratios_problem',
    mode: 'accountancy',
    label: 'Accounting Ratios',
    text:
      'Current Assets = ₹4,50,000, Inventory = ₹1,20,000, Prepaid Expenses = ₹30,000, Current Liabilities = ₹2,00,000, Total Debt = ₹3,60,000, Shareholders Equity = ₹6,00,000. Calculate Current Ratio, Quick Ratio, and Debt-to-Equity Ratio and interpret liquidity & solvency.',
  },
  {
    id: 'econ_eq',
    mode: 'economics',
    label: 'Equilibrium & Demand Shift',
    text:
      'Demand is Qd = 120 - 2P and Supply is Qs = 20 + 3P. Find equilibrium price P* and quantity Q*, calculate price elasticity of demand at equilibrium, and show what happens if demand increases to Qd2 = 150 - 2P with a graph.',
  },
  {
    id: 'fayol_case',
    mode: 'business_studies',
    label: 'Fayol vs Taylor Case Study',
    text:
      'A garment factory notices workers receive conflicting instructions from two different supervisors, causing delays and low morale. Meanwhile, the manager wants to standardize cutting times and introduce fair piece-rate incentives. Identify the principles violated and applied, and compare Fayol and Taylor.',
  },
];

export function CommerceDeskView({
  data,
  sourceText,
  language,
  isGenerating,
  guardNotice,
  onDismissGuardNotice,
  onNavigateView,
  onSolve,
  onAskAssistant,
  onNotify,
}: CommerceDeskViewProps) {
  const [mode, setMode] = useState<CommerceTab>(data?.mode || 'accountancy');
  const [inputText, setInputText] = useState('');
  const [copied, setCopied] = useState(false);

  const visiblePresets = PRESETS.filter((p) => p.mode === mode);
  const canLoadChapter = sourceText.trim().length >= 20;

  const handleSubmit = () => {
    const trimmed = inputText.trim();
    if (trimmed.length < 10) {
      onNotify?.('error', 'Please enter at least 10 characters for your Commerce or Economics problem.');
      return;
    }
    onSolve(trimmed, mode);
  };

  const handlePreset = (preset: CommercePreset) => {
    setMode(preset.mode);
    setInputText(preset.text);
    onSolve(preset.text, preset.mode);
  };

  const handleCopy = async () => {
    if (!data) return;
    const lines: string[] = [data.title, data.topic, data.summary];
    if (data.journalEntries && data.journalEntries.length > 0) {
      lines.push(
        '',
        'JOURNAL ENTRIES:',
        ...data.journalEntries.map(
          (j) => `${j.date} | ${j.particulars} | Dr: ${j.debit || '-'} | Cr: ${j.credit || '-'}`
        )
      );
    }
    if (data.metrics && data.metrics.length > 0) {
      lines.push('', 'KEY RESULTS:', ...data.metrics.map((m) => `- ${m.label}: ${m.value}`));
    }
    if (data.steps.length > 0) {
      lines.push('', 'WORKINGS:', ...data.steps.map((s, i) => `${i + 1}. ${s}`));
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify?.('ok', 'Copied commerce solution.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy solution.');
    }
  };

  return (
    <section className="stagger-rise mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-14 sm:px-6 lg:px-8">
      {/* Header & Input Desk */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[#641c32] dark:text-[#f4a4b8] uppercase">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Commerce &amp; Economics Desk</span>
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {mode === 'accountancy'
                ? 'Journal Entries, Ratios & Workings'
                : mode === 'economics'
                  ? 'Curves, Elasticity & Equilibrium'
                  : 'Business Case Studies & Comparisons'}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {mode === 'accountancy'
                ? 'Solve double-entry journal transactions, ratio calculations, depreciation, and trial-balance questions with balanced Debit/Credit tables.'
                : mode === 'economics'
                  ? 'Calculate equilibrium P*/Q*, price elasticity, GDP/multiplier metrics, and plot supply & demand curves.'
                  : 'Unpack business case studies, identify management principles (Fayol/Taylor/marketing), and compare key concepts.'}
            </p>
          </div>
          {canLoadChapter && (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => setInputText(sourceText.trim())}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Load Active Chapter</span>
            </button>
          )}
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-rule bg-paper p-1">
          {(
            [
              { id: 'accountancy', label: 'Accountancy', icon: Calculator },
              { id: 'economics', label: 'Economics & Graphs', icon: TrendingUp },
              { id: 'business_studies', label: 'Business Studies', icon: Briefcase },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === t.id
                    ? 'bg-[#202b43] text-[#f5ebd7]'
                    : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Voice, Camera, Photo & PDF Input Toolbar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3.5">
          <span className="text-xs font-medium text-ink-muted">Import problem from:</span>
          <MediaInputToolbar
            language={language}
            disabled={isGenerating}
            maxChars={4500}
            onTextExtracted={(extracted) => {
              setInputText(extracted);
              onDismissGuardNotice?.();
            }}
            onNotify={onNotify}
          />
        </div>

        {guardNotice && onDismissGuardNotice && (
          <div className="mt-3.5">
            <GuardNoticeBanner
              notice={guardNotice}
              onDismiss={onDismissGuardNotice}
              onNavigateView={onNavigateView}
            />
          </div>
        )}

        <div className="mt-4">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={4}
            maxLength={4500}
            placeholder={
              mode === 'accountancy'
                ? 'Paste transactions for journal entries, ratio figures, or balance-sheet questions...'
                : mode === 'economics'
                  ? 'Enter demand/supply equations, elasticity numbers, or GDP/multiplier questions...'
                  : 'Paste a Business Studies case study or concept comparison prompt...'
            }
            className="w-full rounded-xl border border-rule bg-paper/65 p-3.5 text-sm leading-relaxed text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {inputText.trim().length} / 4500 chars · Output: {LANGUAGE_MAP[language].shortLabel}
            </span>
            <div className="flex items-center gap-2">
              {inputText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                disabled={isGenerating || inputText.trim().length < 10}
                onClick={handleSubmit}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-5 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#511528] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                )}
                <span>{isGenerating ? 'Calculating…' : 'Solve Commerce Problem'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule/70 pt-3.5">
          <span className="text-xs font-medium text-ink-muted">Instant Class 11–12 Samples:</span>
          {visiblePresets.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={isGenerating}
              onClick={() => handlePreset(p)}
              className="rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:bg-[#f8efd6]/65 dark:hover:bg-[#2d2415]/65 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {!data && !isGenerating && (
        <div className="rounded-2xl border border-dashed border-rule bg-sheet/75 p-8 text-center">
          <TrendingUp className="mx-auto h-8 w-8 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <h3 className="font-display mt-3 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Ready for Accountancy, Economics &amp; Business Studies
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-ink-muted">
            Paste transactions, numericals, or case studies above—or click any sample to get
            balanced journal entries, ratio breakdowns, curves, and comparisons.
          </p>
        </div>
      )}

      {/* Loading */}
      {isGenerating && (
        <div className="rounded-2xl border border-rule bg-sheet p-8 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            Balancing entries, checking formulas, and structuring workings…
          </p>
        </div>
      )}

      {/* Output */}
      {data && !isGenerating && (
        <div className="space-y-5">
          {/* Header Summary */}
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#fffdf9] dark:from-[#161c2a] via-[#fbf6ec] dark:via-[#121722] to-[#f7efdf] dark:to-[#0f141e] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
                  {data.topic}
                </p>
                <h3 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">{data.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{data.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-ok" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Solution'}</span>
                </button>
                {onAskAssistant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Give me 2 similar exam-level practice questions on "${data.title}" with quick hints.`
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#641c32]/30 dark:border-[#d9708e]/30 bg-sheet px-3.5 py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#641c32] hover:text-[#f5ebd7] cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>More Practice</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Metrics / Ratios */}
          {data.metrics && data.metrics.length > 0 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {data.metrics.map((m, i) => (
                <div key={`${m.label}-${i}`} className="rounded-2xl border border-rule bg-sheet p-4">
                  <p className="text-xs font-medium text-ink-muted">{m.label}</p>
                  <p className="font-mono mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                    {m.value}
                  </p>
                  {m.formula && (
                    <p className="mt-1 font-mono text-xs text-[#641c32] dark:text-[#f4a4b8]">{m.formula}</p>
                  )}
                  {m.interpretation && (
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{m.interpretation}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Economics Curve */}
          {data.graph && (
            <div className="rounded-2xl border border-rule bg-sheet p-5">
              <ScientificGraphCanvas graph={data.graph} />
            </div>
          )}

          {/* Journal Entries Table */}
          {data.journalEntries && data.journalEntries.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Journal Entries (Double-Entry Book)
              </h4>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-rule text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Particulars</th>
                      <th className="py-2.5 pr-4 text-right">Debit (Dr.)</th>
                      <th className="py-2.5 text-right">Credit (Cr.)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule/70">
                    {data.journalEntries.map((row, idx) => (
                      <tr key={idx} className="align-top">
                        <td className="py-3 pr-4 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                          {row.date}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#202b43] dark:text-[#f3f0e8]">{row.particulars}</p>
                          {row.narration && (
                            <p className="mt-0.5 text-xs italic text-ink-muted">({row.narration})</p>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8] whitespace-nowrap tabular-nums">
                          {row.debit || '—'}
                        </td>
                        <td className="py-3 text-right font-mono text-sm font-semibold text-[#641c32] dark:text-[#f4a4b8] whitespace-nowrap tabular-nums">
                          {row.credit || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Step-by-Step Workings */}
          {data.steps.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Step-by-Step Workings &amp; Reasoning
              </h4>
              <ol className="mt-4 space-y-2.5">
                {data.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 rounded-xl border border-rule bg-paper/65 px-4 py-3 text-sm leading-relaxed text-ink">
                    <span className="font-mono font-semibold text-[#641c32] dark:text-[#f4a4b8] tabular-nums shrink-0">
                      {i + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Comparison Table */}
          {data.comparison && data.comparison.rows.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {data.comparison.labelA} vs. {data.comparison.labelB}
              </h4>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-rule text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                      <th className="py-2.5 pr-4">Basis</th>
                      <th className="py-2.5 pr-4 text-[#641c32] dark:text-[#f4a4b8]">{data.comparison.labelA}</th>
                      <th className="py-2.5">{data.comparison.labelB}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule/70">
                    {data.comparison.rows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-semibold text-[#202b43] dark:text-[#f3f0e8]">{row.aspect}</td>
                        <td className="py-3 pr-4 text-ink">{row.columnA}</td>
                        <td className="py-3 text-ink">{row.columnB}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Exam Points */}
          {data.examPoints.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5">
              <h4 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Key Rules &amp; Exam Takeaways
              </h4>
              <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.examPoints.map((pt, i) => (
                  <li key={i} className="rounded-xl border border-rule bg-paper/70 px-3.5 py-2.5 text-sm text-ink">
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

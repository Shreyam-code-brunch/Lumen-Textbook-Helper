import { useState } from 'react';
import {
  Check,
  Clock,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Landmark,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  AppView,
  GuardNotice,
  HistoryGeoData,
  HistoryGeoTab,
  LANGUAGE_MAP,
  OutputLanguage,
} from '../types/study';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';
import { ScientificGraphCanvas } from './ScientificGraphCanvas';

interface HumanitiesDeskViewProps {
  data?: HistoryGeoData;
  sourceText: string;
  language: OutputLanguage;
  isGenerating: boolean;
  guardNotice?: GuardNotice | null;
  onDismissGuardNotice?: () => void;
  onNavigateView?: (view: AppView) => void;
  onGenerate: (input: string, mode: HistoryGeoTab) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

interface HumanitiesPreset {
  id: string;
  mode: HistoryGeoTab;
  label: string;
  text: string;
}

const PRESETS: HumanitiesPreset[] = [
  {
    id: 'revolt_1857',
    mode: 'history',
    label: 'Revolt of 1857 (India)',
    text:
      'Trace the political, economic, military, and immediate causes of the Revolt of 1857 in India, its key phases from Meerut to Delhi, Kanpur, and Jhansi, major leaders, and its lasting impact including the Government of India Act 1858.',
  },
  {
    id: 'french_rev',
    mode: 'history',
    label: 'French Revolution (1789)',
    text:
      'Explain the causes of the French Revolution of 1789—Three Estates, fiscal crisis, Enlightenment ideas—the timeline from Estates-General and Storming of the Bastille to the Reign of Terror and Napoleon, and compare pre- and post-revolutionary France.',
  },
  {
    id: 'indian_monsoon',
    mode: 'geography',
    label: 'Indian Monsoon & Climograph',
    text:
      'Explain the mechanism of the Indian Southwest Monsoon (differential heating, ITCZ shift, Coriolis deflection, Arabian Sea and Bay of Bengal branches) and contrast retreating Northeast Monsoon rainfall with a monthly rainfall graph.',
  },
  {
    id: 'western_ghats',
    mode: 'geography',
    label: 'Western Ghats vs Deccan Plateau',
    text:
      'Compare orographic rainfall on the windward Western Ghats (Mumbai/Konkan) with the rain-shadow Deccan Plateau (Pune/interior Maharashtra), including relief, vegetation, soil, agriculture, and seasonal precipitation curve.',
  },
];

export function HumanitiesDeskView({
  data,
  sourceText,
  language,
  isGenerating,
  guardNotice,
  onDismissGuardNotice,
  onNavigateView,
  onGenerate,
  onAskAssistant,
  onNotify,
}: HumanitiesDeskViewProps) {
  const [mode, setMode] = useState<HistoryGeoTab>(data?.mode || 'history');
  const [inputText, setInputText] = useState('');
  const [revealedIdx, setRevealedIdx] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);

  const visiblePresets = PRESETS.filter((p) => p.mode === mode);
  const canLoadChapter = sourceText.trim().length >= 20;

  const handleSubmit = () => {
    const trimmed = inputText.trim();
    if (trimmed.length < 10) {
      onNotify?.('error', 'Please enter at least 10 characters for your History or Geography topic.');
      return;
    }
    setRevealedIdx({});
    onGenerate(trimmed, mode);
  };

  const handlePreset = (preset: HumanitiesPreset) => {
    setMode(preset.mode);
    setInputText(preset.text);
    setRevealedIdx({});
    onGenerate(preset.text, preset.mode);
  };

  const handleCopy = async () => {
    if (!data) return;
    const lines: string[] = [data.title, data.eraOrRegion, data.overview];
    if (data.timeline && data.timeline.length > 0) {
      lines.push('', 'TIMELINE:', ...data.timeline.map((t) => `- ${t.date}: ${t.event} (${t.significance})`));
    }
    if (data.causeEffects.length > 0) {
      lines.push(
        '',
        'CAUSE -> PROCESS -> IMPACT:',
        ...data.causeEffects.map((c) => `- ${c.cause} -> ${c.eventOrProcess} -> ${c.impact}`)
      );
    }
    if (data.recallCards.length > 0) {
      lines.push('', 'QUICK RECALL:', ...data.recallCards.map((r, i) => `${i + 1}. ${r.prompt} — ${r.answer}`));
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify?.('ok', 'Copied History & Geography notes.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy notes.');
    }
  };

  return (
    <section className="stagger-rise mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-14 sm:px-6 lg:px-8">
      {/* Header & Input Card */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[#641c32] dark:text-[#f4a4b8] uppercase">
              {mode === 'history' ? (
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>History &amp; Geography Desk</span>
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {mode === 'history'
                ? 'Timelines, Causes & Date Recall'
                : 'Climate, Landforms & Region Profiles'}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {mode === 'history'
                ? 'Turn any chapter or event into a dated timeline, cause-to-impact chain, leader profile, comparison table, and interactive date-recall check.'
                : 'Explore monsoons, landforms, rivers, soils, regional comparisons, and monthly climograph curves with exam-ready notes.'}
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

        {/* Mode Switcher */}
        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-rule bg-paper p-1">
          {(
            [
              { id: 'history', label: 'History Explorer', icon: Landmark },
              { id: 'geography', label: 'Geography Desk', icon: Compass },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === t.id
                    ? 'bg-[#641c32] text-[#f5ebd7]'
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
          <span className="text-xs font-medium text-ink-muted">Import topic or chapter from:</span>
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
              mode === 'history'
                ? 'Paste a History chapter excerpt or topic (e.g. Revolt of 1857, Industrial Revolution, Quit India Movement)...'
                : 'Paste a Geography chapter excerpt or question (e.g. Indian Monsoon, El Niño, Alluvial vs Black soil, Plate boundaries)...'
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
                <span>{isGenerating ? 'Building Desk…' : mode === 'history' ? 'Explore Timeline' : 'Analyze Geography'}</span>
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
          <Landmark className="mx-auto h-8 w-8 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <h3 className="font-display mt-3 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Ready for History &amp; Geography
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-ink-muted">
            Click any Class 11–12 sample above or paste your own chapter text to build timelines,
            cause-and-effect chains, climographs, and quick recall drills.
          </p>
        </div>
      )}

      {/* Loading */}
      {isGenerating && (
        <div className="rounded-2xl border border-rule bg-sheet p-8 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            Organizing chronology, cause-effect links, and exam recall cards…
          </p>
        </div>
      )}

      {/* Output */}
      {data && !isGenerating && (
        <div className="space-y-5">
          {/* Overview */}
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#fffdf9] dark:from-[#161c2a] via-[#fbf6ec] dark:via-[#121722] to-[#f7efdf] dark:to-[#0f141e] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
                  {data.mode === 'history' ? 'History Explorer' : 'Geography Desk'}
                  <span aria-hidden="true"> · </span>
                  <span>{data.eraOrRegion}</span>
                </p>
                <h3 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">{data.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{data.overview}</p>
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
                  <span>{copied ? 'Copied' : 'Copy Notes'}</span>
                </button>
                {onAskAssistant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Give me 3 likely long-answer board exam questions with concise answer points for "${data.title}".`
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#641c32]/30 dark:border-[#d9708e]/30 bg-sheet px-3.5 py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#641c32] hover:text-[#f5ebd7] cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ask Exam Qs</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Geography Climograph / Data Graph */}
          {data.graph && (
            <div className="rounded-2xl border border-rule bg-sheet p-5">
              <ScientificGraphCanvas graph={data.graph} />
            </div>
          )}

          {/* Chronological Timeline */}
          {data.timeline && data.timeline.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Chronological Timeline
                </h4>
              </div>
              <ol className="mt-4 space-y-3">
                {data.timeline.map((ev, i) => (
                  <li
                    key={`${ev.date}-${i}`}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-rule bg-paper/70 p-4 sm:grid-cols-12 sm:items-start"
                  >
                    <div className="sm:col-span-3">
                      <p className="font-mono text-sm font-semibold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
                        {ev.date}
                      </p>
                      {ev.phase && <p className="mt-0.5 text-xs text-ink-muted">{ev.phase}</p>}
                    </div>
                    <div className="sm:col-span-9">
                      <p className="text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">{ev.event}</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-muted">{ev.significance}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Cause -> Process -> Impact */}
          {data.causeEffects.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Cause, Process &amp; Impact Chains
              </h4>
              <div className="mt-4 space-y-3">
                {data.causeEffects.map((item, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-rule bg-paper/65 p-4 md:grid-cols-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Cause</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink">{item.cause}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                        {data.mode === 'history' ? 'Event / Turning Point' : 'Mechanism / Process'}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-ink">{item.eventOrProcess}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-emerald-ok">Impact</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink">{item.impact}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key Figures / Geographic Features */}
          {data.keyEntities.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {data.mode === 'history' ? 'Key Figures, Movements & Treaties' : 'Key Regions, Winds & Landforms'}
              </h4>
              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {data.keyEntities.map((ent, i) => (
                  <article key={`${ent.name}-${i}`} className="rounded-xl border border-rule bg-paper/70 p-4">
                    <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">{ent.roleOrType}</p>
                    <h5 className="font-display mt-0.5 text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">{ent.name}</h5>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{ent.detail}</p>
                  </article>
                ))}
              </div>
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
                      <th className="py-2.5 pr-4">Aspect</th>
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

          {/* Date & Fact Recall Check */}
          {data.recallCards.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Quick Date &amp; Fact Recall Check
              </h4>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {data.recallCards.map((card, idx) => {
                  const open = Boolean(revealedIdx[idx]);
                  return (
                    <div key={idx} className="rounded-xl border border-rule bg-paper/70 p-4">
                      <p className="text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">{card.prompt}</p>
                      <button
                        type="button"
                        onClick={() => setRevealedIdx((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
                      >
                        {open ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        <span>{open ? 'Hide Answer' : 'Reveal Answer'}</span>
                      </button>
                      {open && (
                        <p className="mt-2 rounded-lg border border-emerald-ok/30 bg-emerald-soft/65 px-3 py-2 text-sm text-[#202b43] dark:text-[#f3f0e8]">
                          {card.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data.examTips.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5">
              <h4 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">Exam Tips</h4>
              <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.examTips.map((tip, i) => (
                  <li key={i} className="rounded-xl border border-rule bg-paper/70 px-3.5 py-2.5 text-sm text-ink">
                    {tip}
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

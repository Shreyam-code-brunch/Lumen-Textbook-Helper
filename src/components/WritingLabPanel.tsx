import { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckSquare,
  Copy,
  FileText,
  Languages,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  AppView,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
  WritingLabData,
  WritingLabMode,
} from '../types/study';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

interface WritingLabPanelProps {
  data?: WritingLabData;
  sourceText: string;
  language: OutputLanguage;
  isGenerating: boolean;
  guardNotice?: GuardNotice | null;
  onDismissGuardNotice?: () => void;
  onNavigateView?: (view: AppView) => void;
  onGenerate: (input: string, mode: WritingLabMode) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const LAB_MODES: { id: WritingLabMode; label: string; placeholder: string }[] = [
  {
    id: 'comprehension',
    label: 'Reading Comprehension',
    placeholder:
      'Paste an unseen passage (and optionally your textbook questions below it) to get a summary, tone, textual evidence, and solved Q&A...',
  },
  {
    id: 'writing_skills',
    label: 'Letters, Essays & Notices',
    placeholder:
      'Enter your writing prompt—for example: "Write a formal letter to the Municipal Commissioner about poor street lighting in your locality" or "Write a school notice for an inter-school debate competition"...',
  },
  {
    id: 'vocabulary_idioms',
    label: 'Vocabulary & Idioms',
    placeholder:
      'Paste idioms, phrasal verbs, or a list of words (or a short passage) to get meanings, usage examples, and synonyms/antonyms...',
  },
];

interface LabPreset {
  id: string;
  mode: WritingLabMode;
  label: string;
  text: string;
}

const LAB_PRESETS: LabPreset[] = [
  {
    id: 'unseen_cities',
    mode: 'comprehension',
    label: 'Unseen Passage (Urban Forests)',
    text:
      'Urban forests do far more than soften concrete skylines. A mature row of native trees lowers street temperatures by up to four degrees Celsius during peak summer heatwaves, traps airborne particulate matter, and absorbs excess rainwater that would otherwise overwhelm aging storm drains. Yet city planners often treat green corridors as expendable luxuries when widening roads. Preserving shade trees is not aesthetic nostalgia; it is essential climate infrastructure.\n\nQuestions:\n1. Mention two practical environmental benefits of urban forests.\n2. Why does the author criticize some city planners?\n3. What does the phrase "expendable luxuries" imply in context?',
  },
  {
    id: 'formal_letter',
    mode: 'writing_skills',
    label: 'Formal Letter Sample',
    text:
      'Write a formal letter to the Principal of your school requesting permission to start a weekend Literature and Debate Club, outlining its schedule, objectives, and benefits for students of Classes 11 and 12.',
  },
  {
    id: 'notice_sample',
    mode: 'writing_skills',
    label: 'School Notice Sample',
    text:
      'Draft a school notice as the Cultural Secretary informing students of Classes 9–12 about an upcoming Inter-House Poetry Recitation and Essay Writing Competition.',
  },
  {
    id: 'idioms_sample',
    mode: 'vocabulary_idioms',
    label: 'Common Board Idioms',
    text:
      'Break the ice; Burn the midnight oil; Once in a blue moon; Spill the beans; At the eleventh hour; A blessing in disguise; Call it a day',
  },
];

export function WritingLabPanel({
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
}: WritingLabPanelProps) {
  const [mode, setMode] = useState<WritingLabMode>(data?.mode || 'comprehension');
  const [inputText, setInputText] = useState('');
  const [copied, setCopied] = useState(false);

  const currentModeConfig = LAB_MODES.find((m) => m.id === mode) || LAB_MODES[0];
  const visiblePresets = LAB_PRESETS.filter((p) => p.mode === mode);
  const canUseChapterText = sourceText.trim().length >= 20;

  const handleRun = () => {
    const trimmed = inputText.trim();
    if (trimmed.length < 15) {
      onNotify?.('error', 'Please enter at least 15 characters for the selected language task.');
      return;
    }
    onGenerate(trimmed, mode);
  };

  const handleLoadPreset = (preset: LabPreset) => {
    setMode(preset.mode);
    setInputText(preset.text);
    onGenerate(preset.text, preset.mode);
  };

  const handleCopyOutput = async () => {
    if (!data) return;
    const parts: string[] = [data.title, data.overview];
    if (data.modelDraft) {
      parts.push('', 'MODEL DRAFT:', data.modelDraft);
    }
    if (data.comprehensionQA && data.comprehensionQA.length > 0) {
      parts.push(
        '',
        'SOLVED Q&A:',
        ...data.comprehensionQA.map((qa, i) => `${i + 1}. Q: ${qa.question}\n   A: ${qa.answer}`)
      );
    }
    if (data.vocabIdioms && data.vocabIdioms.length > 0) {
      parts.push(
        '',
        'VOCABULARY & IDIOMS:',
        ...data.vocabIdioms.map(
          (v) => `- ${v.expression} (${v.kind}): ${v.meaning} | Example: ${v.usageExample}`
        )
      );
    }
    try {
      await navigator.clipboard.writeText(parts.join('\n'));
      setCopied(true);
      onNotify?.('ok', 'Copied language lab output.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy output to clipboard.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Input Workbench */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h3 className="font-display text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Comprehension, Writing &amp; Vocabulary Lab
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              Solve unseen passages with textual evidence, draft exam-format letters, notices,
              essays, and reports, or master idioms, phrasal verbs, and word usage.
            </p>
          </div>
          {canUseChapterText && (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => setInputText(sourceText.trim())}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
              <span>Use Active Chapter Text</span>
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-rule bg-paper p-1">
          {LAB_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === m.id
                  ? 'bg-[#202b43] text-[#f5ebd7]'
                  : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Voice, Camera, Photo & PDF Input Toolbar */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3.5">
          <span className="text-xs font-medium text-ink-muted">Import passage or prompt from:</span>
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

        {/* Textarea */}
        <div className="mt-4">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={5}
            maxLength={4500}
            placeholder={currentModeConfig.placeholder}
            className="w-full rounded-xl border border-rule bg-paper/65 p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted/75 focus:border-[#641c32] focus:bg-sheet focus:outline-none"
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
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRun}
                disabled={isGenerating || inputText.trim().length < 15}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-5 py-2 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#511528] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                )}
                <span>
                  {isGenerating
                    ? 'Preparing…'
                    : mode === 'comprehension'
                      ? 'Solve Comprehension'
                      : mode === 'writing_skills'
                        ? 'Build Model Draft'
                        : 'Explain Expressions'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule/70 pt-3.5">
          <span className="text-xs font-medium text-ink-muted">Instant Samples:</span>
          {visiblePresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isGenerating}
              onClick={() => handleLoadPreset(preset)}
              className="rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/65 dark:hover:bg-[#2d2415]/65 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {!data && !isGenerating && (
        <div className="rounded-2xl border border-dashed border-rule bg-sheet/75 p-8 text-center">
          <Languages className="mx-auto h-8 w-8 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <h4 className="font-display mt-3 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Ready for Comprehension, Writing &amp; Vocabulary
          </h4>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-ink-muted">
            Switch between Reading Comprehension, Letters/Essays/Notices, and Vocabulary &amp;
            Idioms above, then paste your prompt or pick an instant sample.
          </p>
        </div>
      )}

      {/* Loading State */}
      {isGenerating && (
        <div className="rounded-2xl border border-rule bg-sheet p-8 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            Drafting structured exam-ready notes and explanations…
          </p>
        </div>
      )}

      {/* Output View */}
      {data && !isGenerating && (
        <div className="space-y-5">
          {/* Header Summary */}
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#fffdf9] dark:from-[#161c2a] via-[#fbf6ec] dark:via-[#121722] to-[#f7efdf] dark:to-[#0f141e] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                {(data.formatLabel || data.toneOrStyle) && (
                  <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
                    {data.formatLabel || 'Language Lab'}
                    {data.toneOrStyle ? ` · ${data.toneOrStyle}` : ''}
                  </p>
                )}
                <h4 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  {data.title}
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{data.overview}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyOutput()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-ok" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Output'}</span>
                </button>
                {onAskAssistant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Help me improve and practice further on "${data.title}" with 2 alternative exam-ready tips.`
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#641c32]/30 dark:border-[#d9708e]/30 bg-sheet px-3.5 py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] transition-colors hover:bg-[#641c32] hover:text-[#f5ebd7] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ask Lumen to Refine</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Model Draft */}
          {data.modelDraft && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Model Exam Draft
                </h4>
              </div>
              <div className="mt-3.5 whitespace-pre-wrap rounded-xl border border-rule bg-paper/75 p-4 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                {data.modelDraft}
              </div>
            </div>
          )}

          {/* Structure Blueprint */}
          {data.structureSteps && data.structureSteps.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Format &amp; Structure Blueprint
              </h4>
              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {data.structureSteps.map((step, i) => (
                  <div key={`${step.heading}-${i}`} className="rounded-xl border border-rule bg-paper/70 p-4">
                    <p className="font-mono text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
                      Part {i + 1}
                    </p>
                    <h5 className="font-display mt-0.5 text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                      {step.heading}
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{step.purpose}</p>
                    <ul className="mt-2.5 space-y-1 text-sm text-ink">
                      {step.points.map((pt, pIdx) => (
                        <li key={pIdx} className="flex gap-2">
                          <span aria-hidden="true" className="text-[#641c32] dark:text-[#f4a4b8]">·</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comprehension Q&A */}
          {data.comprehensionQA && data.comprehensionQA.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Comprehension Questions &amp; Answers
              </h4>
              <div className="mt-4 space-y-3.5">
                {data.comprehensionQA.map((qa, idx) => (
                  <article key={qa.id} className="rounded-xl border border-rule bg-paper/70 p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                        Question {idx + 1}
                      </span>
                      {qa.questionType && (
                        <span className="font-medium text-[#641c32] dark:text-[#f4a4b8]">{qa.questionType}</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">{qa.question}</p>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{qa.answer}</p>
                    {qa.evidence && (
                      <blockquote className="mt-2.5 rounded-lg border border-rule/80 bg-sheet px-3 py-2 text-xs italic text-ink-muted">
                        Text evidence: &ldquo;{qa.evidence}&rdquo;
                      </blockquote>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Vocabulary & Idioms */}
          {data.vocabIdioms && data.vocabIdioms.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Vocabulary, Idioms &amp; Expressions
              </h4>
              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {data.vocabIdioms.map((item) => (
                  <article key={item.id} className="rounded-xl border border-rule bg-paper/70 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h5 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                        {item.expression}
                      </h5>
                      <span className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8] shrink-0">
                        {item.kind}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink">{item.meaning}</p>
                    <p className="mt-2 rounded-lg border border-rule/80 bg-sheet px-3 py-2 text-xs leading-relaxed text-ink-muted">
                      Example: {item.usageExample}
                    </p>
                    {item.synonymsOrAntonyms && (
                      <p className="mt-2 text-xs text-ink-muted">{item.synonymsOrAntonyms}</p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Rubric Checklist */}
          {data.checklist && data.checklist.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                <h4 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Marking-Scheme Checklist
                </h4>
              </div>
              <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.checklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-rule bg-paper/70 px-3.5 py-2.5 text-sm leading-relaxed text-ink"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

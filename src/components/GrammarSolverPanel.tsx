import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Check,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  BookMarked,
  AlertCircle,
} from 'lucide-react';
import {
  AppView,
  GrammarSolveData,
  GrammarTopic,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
} from '../types/study';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

interface GrammarSolverPanelProps {
  data?: GrammarSolveData;
  sourceText: string;
  language: OutputLanguage;
  isGenerating: boolean;
  guardNotice?: GuardNotice | null;
  onDismissGuardNotice?: () => void;
  onNavigateView?: (view: AppView) => void;
  onSolve: (input: string, topicHint: GrammarTopic) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const TOPIC_OPTIONS: { id: GrammarTopic; label: string }[] = [
  { id: 'auto', label: 'Auto Detect' },
  { id: 'error_spotting', label: 'Error Spotting' },
  { id: 'voice', label: 'Active / Passive' },
  { id: 'narration', label: 'Direct / Indirect' },
  { id: 'tenses', label: 'Tenses & Verbs' },
  { id: 'prepositions_articles', label: 'Prepositions & Articles' },
  { id: 'clauses_synthesis', label: 'Clauses & Synthesis' },
  { id: 'transformation', label: 'Transformation' },
];

interface GrammarPreset {
  id: string;
  label: string;
  topic: GrammarTopic;
  text: string;
}

const GRAMMAR_PRESETS: GrammarPreset[] = [
  {
    id: 'error_mix',
    label: 'Error Spotting (Board Set)',
    topic: 'error_spotting',
    text:
      '1. Neither of the two brothers have completed their homework yet.\n2. She is senior than me by three years.\n3. One of my best friend live in Darjeeling.\n4. Hardly had I reached the station than the train left.\n5. He asked me where was I going yesterday.',
  },
  {
    id: 'voice_set',
    label: 'Active & Passive Voice',
    topic: 'voice',
    text:
      '1. Change to passive: The committee has approved the new scholarship policy.\n2. Change to passive: Who broke the laboratory microscope?\n3. Change to passive: Close all the classroom windows before leaving.\n4. Change to active: The winning poem was recited by Maya during the assembly.',
  },
  {
    id: 'narration_set',
    label: 'Direct & Indirect Speech',
    topic: 'narration',
    text:
      '1. Rina said to her teacher, "I have been revising this chapter since morning."\n2. The coach said to the players, "Do not lose focus in the final minute."\n3. He asked me, "Are you attending the science exhibition tomorrow?"\n4. Grandmother exclaimed, "What a peaceful evening this is!"',
  },
  {
    id: 'blanks_set',
    label: 'Tenses & Prepositions',
    topic: 'tenses',
    text:
      '1. By the time the bell rang, the students ___ (finish) their essays.\n2. She is proficient ___ both classical music and debate.\n3. Look! The clouds are dark; it ___ (rain) soon.\n4. He insisted ___ paying the bill despite my objections.\n5. If I ___ (know) about the delay, I would have taken the earlier bus.',
  },
];

export function GrammarSolverPanel({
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
}: GrammarSolverPanelProps) {
  const [inputText, setInputText] = useState('');
  const [topicHint, setTopicHint] = useState<GrammarTopic>('auto');
  const [copied, setCopied] = useState(false);

  const canUseChapterText = sourceText.trim().length >= 20;

  const handleSolve = () => {
    const trimmed = inputText.trim();
    if (trimmed.length < 10) {
      onNotify?.('error', 'Please enter at least 10 characters of grammar questions or sentences.');
      return;
    }
    onSolve(trimmed, topicHint);
  };

  const handleLoadPreset = (preset: GrammarPreset) => {
    setInputText(preset.text);
    setTopicHint(preset.topic);
    onSolve(preset.text, preset.topic);
  };

  const handleCopySolutions = async () => {
    if (!data) return;
    const lines: string[] = [
      data.title,
      `Topic: ${data.detectedTopic}`,
      '',
      ...data.items.map(
        (item, idx) =>
          `${idx + 1}. Original: ${item.original}\n   Answer: ${item.answer}\n   Rule: ${item.ruleName}\n   Why: ${item.explanation}`
      ),
    ];
    if (data.quickTips.length > 0) {
      lines.push('', 'Exam Tips:', ...data.quickTips.map((t) => `- ${t}`));
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify?.('ok', 'Copied all grammar solutions.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy solutions to clipboard.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Grammar Input Desk */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h3 className="font-display text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Grammar Question Solver &amp; Checker
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              Paste one sentence or a whole numbered grammar exercise (error spotting, voice,
              narration, tenses, prepositions, clauses, or transformation) to get exact answers,
              the rule behind each one, and step-by-step reasoning.
            </p>
          </div>
          {canUseChapterText && (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                setInputText(sourceText.trim());
                setTopicHint('auto');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
              <span>Load Active Chapter Text</span>
            </button>
          )}
        </div>

        {/* Topic Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-rule/70 pt-3.5">
          {TOPIC_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTopicHint(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                topicHint === opt.id
                  ? 'bg-[#202b43] text-[#f5ebd7]'
                  : 'border border-rule bg-paper text-ink-muted hover:border-[#d4af61] hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Voice, Camera, Photo & PDF Input Toolbar */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3.5">
          <span className="text-xs font-medium text-ink-muted">Import exercise from:</span>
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
            placeholder={'Paste grammar questions or sentences here, for example:\n1. Neither of the boys have arrived yet.\n2. Change to passive: She wrote the poem.\n3. Fill in the blank: He has lived here ___ 2019.'}
            className="w-full rounded-xl border border-rule bg-paper/65 p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted/75 focus:border-[#641c32] focus:bg-sheet focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {inputText.trim().length} / 4500 chars · Explanations in {LANGUAGE_MAP[language].shortLabel}
            </span>
            <div className="flex items-center gap-2">
              {inputText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3.5 py-2 text-xs font-semibold text-ink-muted transition-colors hover:text-[#202b43] dark:hover:text-[#f5f2eb] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSolve}
                disabled={isGenerating || inputText.trim().length < 10}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-5 py-2 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#511528] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                )}
                <span>{isGenerating ? 'Solving…' : 'Solve Grammar Questions'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sample Exam Sets */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule/70 pt-3.5">
          <span className="text-xs font-medium text-ink-muted">Try a Sample Exercise:</span>
          {GRAMMAR_PRESETS.map((preset) => (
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
          <BookMarked className="mx-auto h-8 w-8 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <h4 className="font-display mt-3 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Ready to Solve Grammar Exercises
          </h4>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-ink-muted">
            Paste your grammar worksheet above or click any sample exercise set to see corrected
            answers, named rules, and step-by-step transformations.
          </p>
        </div>
      )}

      {/* Loading State */}
      {isGenerating && (
        <div className="rounded-2xl border border-rule bg-sheet p-8 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            Checking syntax, spotting errors, and applying grammar rules…
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Preparing clear explanations in {LANGUAGE_MAP[language].label}.
          </p>
        </div>
      )}

      {/* Solved Results */}
      {data && !isGenerating && (
        <div className="space-y-5">
          {/* Overview Strip */}
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#fffdf9] dark:from-[#161c2a] via-[#fbf6ec] dark:via-[#121722] to-[#f7efdf] dark:to-[#0f141e] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
                  {data.detectedTopic}
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">
                    {data.items.length} {data.items.length === 1 ? 'question solved' : 'questions solved'}
                  </span>
                </p>
                <h4 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  {data.title}
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{data.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySolutions()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-ok" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Solutions'}</span>
                </button>
                {onAskAssistant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Give me 5 fresh practice questions (with answers hidden at the bottom) on "${data.detectedTopic}" at board-exam level.`
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#641c32]/30 dark:border-[#d9708e]/30 bg-sheet px-3.5 py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] transition-colors hover:bg-[#641c32] hover:text-[#f5ebd7] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>More Practice Questions</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Solved Items List */}
          <div className="space-y-4">
            {data.items.map((item, idx) => (
              <article
                key={item.id}
                className="rounded-2xl border border-rule bg-sheet p-5 transition-colors hover:border-[#d4af61]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                    Question {idx + 1}
                  </span>
                  <span className="text-ink-muted">
                    {item.topic}
                    <span aria-hidden="true"> · </span>
                    <span className="font-semibold text-[#641c32] dark:text-[#f4a4b8]">{item.ruleName}</span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-rule bg-paper/75 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                      <AlertCircle className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                      <span>Original Prompt</span>
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">{item.original}</p>
                    {item.errorNote && (
                      <p className="mt-2 text-xs leading-relaxed text-[#641c32] dark:text-[#f4a4b8]">
                        Issue spotted: {item.errorNote}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-emerald-ok/35 bg-emerald-soft/65 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-ok">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Correct Answer</span>
                    </p>
                    <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                      {item.answer}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 border-t border-rule/70 pt-3">
                  <p className="text-sm leading-relaxed text-ink">
                    <span className="font-semibold text-[#202b43] dark:text-[#f3f0e8]">Why: </span>
                    {item.explanation}
                  </p>
                  {item.steps && item.steps.length > 0 && (
                    <ol className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-ink-muted">
                      {item.steps.map((step, sIdx) => (
                        <li key={sIdx} className="flex gap-2">
                          <span className="font-mono font-semibold text-[#641c32] dark:text-[#f4a4b8] tabular-nums shrink-0">
                            {sIdx + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Exam Memory Tips */}
          {data.quickTips.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5">
              <h4 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Quick Exam Rules to Remember
              </h4>
              <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.quickTips.map((tip, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-rule bg-paper/70 px-3.5 py-2.5 text-sm leading-relaxed text-ink"
                  >
                    {tip}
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

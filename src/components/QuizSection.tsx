import { type CSSProperties } from 'react';
import { CheckCircle2, XCircle, RotateCcw, FileDown, Award, Volume2, VolumeX, SlidersHorizontal } from 'lucide-react';
import { OPTION_KEYS, OptionKey, QuizQuestion } from '../types/study';
import { playAudioCue, useAudioSettings } from '../lib/audioCues';

interface QuizSectionProps {
  questions: [QuizQuestion, QuizQuestion, QuizQuestion];
  selections: Record<string, OptionKey>;
  onSelectOption: (questionId: string, option: OptionKey) => void;
  onRetake: () => void;
  onPrint: () => void;
  onOpenAudioSettings?: () => void;
}

const CONFETTI_PIECES = [
  { cx: '-130px', cy: '-72px', color: '#059669', delay: '0ms' },
  { cx: '-104px', cy: '-92px', color: '#f59e0b', delay: '40ms' },
  { cx: '-82px', cy: '-58px', color: '#2563eb', delay: '20ms' },
  { cx: '-58px', cy: '-98px', color: '#dc2626', delay: '70ms' },
  { cx: '-34px', cy: '-76px', color: '#38bdf8', delay: '10ms' },
  { cx: '-12px', cy: '-102px', color: '#a16207', delay: '50ms' },
  { cx: '14px', cy: '-94px', color: '#10b981', delay: '30ms' },
  { cx: '38px', cy: '-68px', color: '#f59e0b', delay: '0ms' },
  { cx: '62px', cy: '-100px', color: '#2563eb', delay: '60ms' },
  { cx: '88px', cy: '-74px', color: '#dc2626', delay: '25ms' },
  { cx: '112px', cy: '-88px', color: '#38bdf8', delay: '45ms' },
  { cx: '136px', cy: '-62px', color: '#059669', delay: '15ms' },
  { cx: '-96px', cy: '-42px', color: '#fde68a', delay: '90ms' },
  { cx: '-46px', cy: '-50px', color: '#bbf7d0', delay: '110ms' },
  { cx: '26px', cy: '-46px', color: '#fecaca', delay: '85ms' },
  { cx: '78px', cy: '-52px', color: '#bae6fd', delay: '100ms' },
];

export function QuizSection({
  questions,
  selections,
  onSelectOption,
  onRetake,
  onPrint,
  onOpenAudioSettings,
}: QuizSectionProps) {
  const [audioSettings, updateAudioSettings] = useAudioSettings();
  const isQuizAudioOn = audioSettings.quizEnabled && !audioSettings.masterMuted;
  const answeredCount = questions.filter((q) => Boolean(selections[q.id])).length;
  const correctCount = questions.filter((q) => selections[q.id] === q.correctOption).length;
  const allAnswered = answeredCount === questions.length;

  const feedbackHeading =
    correctCount === 3
      ? 'Full marks — locked in your memory!'
      : correctCount === 2
        ? 'Strong recall — review the one you missed.'
        : 'Good practice — read the rap once more and retry.';

  return (
    <section
      id="quiz-section"
      style={{ '--stagger-delay': '260ms' } as CSSProperties}
      className="print-sheet-card stagger-rise scroll-mt-20 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_8px_28px_-16px_rgba(24,34,48,0.12)] sm:p-7"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            Section 3 · Live Instant-Feedback Quiz
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
            <span
              className="marker-sweep"
              style={{ '--sweep-color': 'rgba(254, 202, 202, 0.88)', '--sweep-delay': '460ms' } as CSSProperties}
            >
              Test Your Memory
            </span>
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Let&apos;s see how much you remember from the paragraph!
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-mono font-semibold text-ink tabular-nums">
            Score: {correctCount} / {questions.length}
          </span>
          <span className="text-ink-muted" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {answeredCount} of {questions.length} answered
          </span>
          {answeredCount > 0 && (
            <>
              <span className="text-ink-muted" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onRetake}
                className="inline-flex items-center gap-1 text-xs font-medium text-cobalt hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retake</span>
              </button>
            </>
          )}
          <div className="ml-1 inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const next = !isQuizAudioOn;
                updateAudioSettings(
                  next
                    ? { masterMuted: false, quizEnabled: true }
                    : { quizEnabled: false }
                );
                if (next) {
                  playAudioCue('quiz_correct', {
                    force: true,
                    settings: { ...audioSettings, masterMuted: false, quizEnabled: true },
                  });
                }
              }}
              aria-label={isQuizAudioOn ? 'Mute quiz sound cues' : 'Enable quiz sound cues'}
              aria-pressed={isQuizAudioOn}
              title={isQuizAudioOn ? 'Quiz cues on' : 'Quiz cues muted'}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isQuizAudioOn
                  ? 'border-[#d4af61]/70 bg-[#faf2e3] dark:bg-[#1e1b15] text-[#641c32] dark:text-[#f4a4b8]'
                  : 'border-rule bg-paper text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              {isQuizAudioOn ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {onOpenAudioSettings && (
              <button
                type="button"
                onClick={onOpenAudioSettings}
                aria-label="Open audio settings"
                title="Customize sound cues"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rule bg-paper text-ink-muted hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Animated quiz progress indicator */}
      <div className="no-print mt-4" aria-label="Quiz progress">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper border border-rule/70">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              allAnswered && correctCount === questions.length
                ? 'bg-emerald-ok'
                : 'bg-cobalt'
            }`}
            style={{ width: `${Math.round((answeredCount / questions.length) * 100)}%` }}
          />
        </div>
      </div>

      <div className="mt-5 space-y-6">
        {questions.map((q, qIndex) => {
          const picked = selections[q.id];
          const isAnswered = Boolean(picked);
          const isCorrect = picked === q.correctOption;

          return (
            <div
              key={q.id}
              className="rounded-xl border border-rule/90 bg-paper/60 p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[15px] font-semibold leading-snug text-ink sm:text-base">
                  <span className="mr-2 font-mono text-xs font-semibold text-cobalt tabular-nums">
                    Q{qIndex + 1}.
                  </span>
                  {q.question}
                </h3>

                {isAnswered && (
                  <span
                    className={`no-print inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      isCorrect ? 'text-emerald-ok' : 'text-coral-err'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Incorrect</span>
                      </>
                    )}
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label={`Question ${qIndex + 1} options`}
                className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {q.options.map((optionText, optIndex) => {
                  const key = OPTION_KEYS[optIndex];
                  const isPickedOption = picked === key;
                  const isRightOption = q.correctOption === key;

                  let stateClasses =
                    'border-rule bg-sheet text-ink hover:border-cobalt/50 hover:bg-cobalt-soft/40 cursor-pointer';
                  let keyBadgeClasses = 'bg-paper text-ink-muted border-rule';

                  if (isAnswered) {
                    if (isRightOption) {
                      stateClasses = `border-emerald-ok/60 bg-emerald-soft text-emerald-950 dark:text-emerald-200 ${
                        isPickedOption ? 'quiz-pop-correct' : ''
                      }`;
                      keyBadgeClasses = 'bg-emerald-ok text-white border-emerald-ok';
                    } else if (isPickedOption && !isRightOption) {
                      stateClasses = 'border-coral-err/55 bg-coral-soft text-red-950 dark:text-red-200 quiz-nudge-wrong';
                      keyBadgeClasses = 'bg-coral-err text-white border-coral-err';
                    } else {
                      stateClasses = 'border-rule/70 bg-sheet/60 text-ink-muted';
                      keyBadgeClasses = 'bg-paper text-ink-muted/70 border-rule/70';
                    }
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={isPickedOption}
                      disabled={isAnswered}
                      onClick={() => onSelectOption(q.id, key)}
                      className={`flex min-h-[48px] w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm leading-snug transition-all duration-150 active:scale-[0.985] disabled:cursor-default ${stateClasses}`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${keyBadgeClasses}`}
                      >
                        {key}
                      </span>
                      <span className="flex-1">{optionText}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className={`no-print grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isAnswered
                    ? 'mt-3.5 grid-rows-[1fr] opacity-100'
                    : 'mt-0 grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  {isAnswered && (
                    <div
                      className={`rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed ${
                        isCorrect
                          ? 'border-emerald-ok/25 bg-emerald-soft/70 text-emerald-950 dark:text-emerald-200'
                          : 'border-coral-err/25 bg-coral-soft/70 text-red-950 dark:text-red-200'
                      }`}
                    >
                      <span className="font-semibold">
                        {isCorrect
                          ? 'Right answer! '
                          : `Correct answer is ${q.correctOption}. `}
                      </span>
                      <span>{q.explanation}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {allAnswered && (
        <div className="no-print animate-rise relative mt-6 flex flex-col gap-4 overflow-hidden rounded-xl border border-cobalt/25 bg-cobalt-soft/65 p-5 sm:flex-row sm:items-center sm:justify-between">
          {correctCount === 3 && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className="quiz-confetti-piece"
                  style={
                    {
                      backgroundColor: piece.color,
                      '--cx': piece.cx,
                      '--cy': piece.cy,
                      '--cdelay': piece.delay,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          )}

          <div className="relative z-10 flex items-start gap-3">
            <div
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                correctCount === 3
                  ? 'border-emerald-ok/40 bg-emerald-soft text-emerald-ok quiz-pop-correct'
                  : 'border-rule bg-sheet text-cobalt'
              }`}
            >
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-lg font-bold text-ink">
                <span className="font-mono tabular-nums">
                  {correctCount} / {questions.length}
                </span>{' '}
                — {feedbackHeading}
              </p>
              <p className="mt-0.5 text-sm text-ink-muted">
                Retake to drill the facts again or download your PDF quiz report for offline revision.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRetake}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Retake Quiz</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-cobalt px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cobalt-hover whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Download PDF Report</span>
            </button>
          </div>
        </div>
      )}

      {/* Shown only in print output so printed revision sheets include the answer key */}
      <div className="print-answer-key">
        <h4 className="font-display text-sm font-bold text-ink">Answer Key</h4>
        <ol className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
          {questions.map((q, idx) => (
            <li key={q.id}>
              <strong>
                Q{idx + 1}: {q.correctOption}
              </strong>{' '}
              — {q.explanation}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

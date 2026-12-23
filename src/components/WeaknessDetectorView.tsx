import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  OPTION_KEYS,
  OptionKey,
  StudySet,
  WeaknessPracticeData,
} from '../types/study';
import { formatSubjectLabel } from '../data/samples';

interface WeaknessDetectorViewProps {
  savedSets: StudySet[];
  activeSet: StudySet | null;
  isGeneratingPractice: boolean;
  onGeneratePractice: (
    targetSet: StudySet,
    weakConcepts: string[],
    missedQuestions: string[]
  ) => void;
  onOpenStudySet?: (set: StudySet) => void;
}

interface ConceptStat {
  concept: string;
  subject: string;
  setId: string;
  hits: number;
  total: number;
  pct: number;
}

export function WeaknessDetectorView({
  savedSets,
  activeSet,
  isGeneratingPractice,
  onGeneratePractice,
  onOpenStudySet,
}: WeaknessDetectorViewProps) {
  const [practiceSelections, setPracticeSelections] = useState<Record<string, OptionKey>>({});

  const scopeSets = savedSets.length > 0 ? savedSets : activeSet ? [activeSet] : [];

  const analytics = useMemo(() => {
    const conceptMap = new Map<string, ConceptStat>();
    const missedQuestions: { text: string; subject: string; setId: string }[] = [];
    const attemptsTimeline: { label: string; pct: number; subject: string; date: string }[] = [];

    for (const set of scopeSets) {
      const subjectLabel = formatSubjectLabel(set.subject);

      // Real quiz attempt results
      for (const att of set.quizAttempts || []) {
        const pct = att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
        attemptsTimeline.push({
          label: `${att.score}/${att.total}`,
          pct,
          subject: subjectLabel,
          date: att.createdAt,
        });
        for (const r of att.results) {
          const conceptName = r.concept || set.topic || subjectLabel;
          const key = `${set.id}::${conceptName.toLowerCase()}`;
          const prev = conceptMap.get(key) || {
            concept: conceptName,
            subject: subjectLabel,
            setId: set.id,
            hits: 0,
            total: 0,
            pct: 0,
          };
          prev.total += 1;
          if (r.isCorrect) prev.hits += 1;
          else missedQuestions.push({ text: r.question, subject: subjectLabel, setId: set.id });
          prev.pct = Math.round((prev.hits / prev.total) * 100);
          conceptMap.set(key, prev);
        }
      }

      // Real flashcard difficulty ratings
      for (const card of set.flashcards || []) {
        if (!card.reviews) continue;
        const conceptName = card.concept || set.topic || subjectLabel;
        const key = `${set.id}::${conceptName.toLowerCase()}`;
        const prev = conceptMap.get(key) || {
          concept: conceptName,
          subject: subjectLabel,
          setId: set.id,
          hits: 0,
          total: 0,
          pct: 0,
        };
        prev.total += 1;
        if (card.lastRating === 'easy') prev.hits += 1;
        else if (card.lastRating === 'medium') prev.hits += 0.6;
        prev.pct = Math.round((prev.hits / prev.total) * 100);
        conceptMap.set(key, prev);
      }
    }

    const concepts = Array.from(conceptMap.values()).sort((a, b) => a.pct - b.pct);
    const weakConcepts = concepts.filter((c) => c.pct < 75);
    const timelineSorted = attemptsTimeline
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-10);

    const overallMastery =
      concepts.length > 0
        ? Math.round(concepts.reduce((sum, c) => sum + c.pct, 0) / concepts.length)
        : null;

    return {
      concepts,
      weakConcepts,
      missedQuestions: missedQuestions.slice(0, 6),
      timeline: timelineSorted,
      overallMastery,
      hasData: concepts.length > 0,
    };
  }, [scopeSets]);

  const targetPracticeSet = useMemo(() => {
    if (activeSet) return activeSet;
    if (analytics.weakConcepts[0]) {
      return scopeSets.find((s) => s.id === analytics.weakConcepts[0].setId) || null;
    }
    return scopeSets[0] || null;
  }, [activeSet, analytics.weakConcepts, scopeSets]);

  const practiceData: WeaknessPracticeData | undefined = targetPracticeSet?.weaknessPractice;

  if (!analytics.hasData) {
    return (
      <section className="stagger-rise rounded-2xl border border-rule bg-sheet p-8 text-center sm:p-12">
        <Activity className="mx-auto h-10 w-10 text-[#641c32]" aria-hidden="true" />
        <h2 className="font-display mt-3 text-2xl font-bold text-[#202b43]">
          AI Weakness Detector
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
          No quiz attempts or flashcard ratings recorded yet. Lumen never invents student data —
          complete a 3-question quiz or rate flashcards as Easy, Medium, or Hard to unlock your real
          concept mastery heatmap and targeted revision plan.
        </p>
        {activeSet && onOpenStudySet && (
          <button
            type="button"
            onClick={() => onOpenStudySet(activeSet)}
            className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-[#641c32] px-5 py-2 text-sm font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
          >
            Take Active Chapter Quiz
          </button>
        )}
      </section>
    );
  }

  const heatColor = (pct: number) => {
    if (pct >= 80) return 'border-emerald-ok/40 bg-emerald-soft text-emerald-950';
    if (pct >= 55) return 'border-[#d4af61]/60 bg-[#f8efd6] text-[#5c4212]';
    return 'border-coral-err/40 bg-coral-soft text-red-950';
  };

  return (
    <section className="stagger-rise space-y-6">
      {/* Top summary strip */}
      <div className="rounded-2xl border border-[#d4af61]/45 bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#641c32]">
              Real Performance Analytics · {analytics.concepts.length} tracked concepts
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43]">
              AI Weakness Detector
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {analytics.overallMastery !== null && (
              <div className="text-right">
                <p className="font-mono text-2xl font-bold text-[#202b43] tabular-nums">
                  {analytics.overallMastery}%
                </p>
                <p className="text-[11px] text-ink-muted">Average mastery</p>
              </div>
            )}

            {targetPracticeSet && (
              <button
                type="button"
                disabled={isGeneratingPractice}
                onClick={() =>
                  onGeneratePractice(
                    targetPracticeSet,
                    (analytics.weakConcepts.length > 0
                      ? analytics.weakConcepts
                      : analytics.concepts.slice(0, 3)
                    ).map((c) => c.concept),
                    analytics.missedQuestions.map((m) => m.text)
                  )
                }
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#481224] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {isGeneratingPractice ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Analyzing Mistakes...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                    <span>Generate Targeted Practice</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Concept Mastery Heatmap */}
        <div className="mt-6">
          <h3 className="text-xs font-semibold text-ink-muted">Concept Mastery Heatmap</h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {analytics.concepts.map((item) => (
              <div
                key={`${item.setId}-${item.concept}`}
                className={`rounded-xl border p-3.5 ${heatColor(item.pct)}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{item.concept}</p>
                    <p className="truncate text-[11px] opacity-80">{item.subject}</p>
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums shrink-0">
                    {item.pct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                  <div
                    className="h-full rounded-full bg-current opacity-65 transition-all duration-500"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] opacity-80 tabular-nums">
                  {item.total} {item.total === 1 ? 'review' : 'reviews'} ·{' '}
                  {item.pct >= 80 ? 'Strong' : item.pct >= 55 ? 'Needs review' : 'Priority weak area'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Improvement Over Time & Recurring Mistakes */}
        <div className="mt-6 grid grid-cols-1 gap-5 border-t border-rule pt-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#202b43]">
              <TrendingUp className="h-4 w-4 text-[#641c32]" aria-hidden="true" />
              <span>Quiz Accuracy Trend</span>
            </div>
            {analytics.timeline.length > 0 ? (
              <div className="mt-3 flex h-32 items-end gap-2 rounded-xl border border-rule bg-paper/70 px-3 pt-4 pb-2">
                {analytics.timeline.map((pt, idx) => (
                  <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                    <span className="font-mono text-[10px] font-semibold text-ink-muted tabular-nums">
                      {pt.pct}%
                    </span>
                    <div className="relative flex w-full flex-1 items-end">
                      <div
                        className={`w-full rounded-t-md transition-all duration-500 ${
                          pt.pct >= 80 ? 'bg-emerald-ok' : pt.pct >= 55 ? 'bg-[#d4af61]' : 'bg-coral-err'
                        }`}
                        style={{ height: `${Math.max(12, pt.pct)}%` }}
                        title={`${pt.subject}: ${pt.label}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-ink-muted">
                Complete a quiz to chart your score trajectory across attempts.
              </p>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#202b43]">
              <AlertCircle className="h-4 w-4 text-coral-err" aria-hidden="true" />
              <span>Recent Missed Questions</span>
            </div>
            {analytics.missedQuestions.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {analytics.missedQuestions.slice(0, 4).map((m, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-coral-err/25 bg-coral-soft/60 px-3 py-2 text-xs text-red-950"
                  >
                    <span className="font-semibold">{m.subject}:</span> {m.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-emerald-ok font-medium">
                Zero missed quiz questions recorded — keep testing yourself with new chapters!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Personalized Revision Recommendations & Targeted Practice MCQs */}
      {practiceData && (
        <div className="rounded-2xl border border-[#d4af61]/45 bg-[#f5ebd7]/45 p-5 sm:p-7 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#641c32]">
              Personalized Revision Plan · {targetPracticeSet?.topic || targetPracticeSet?.subject}
            </p>
            <h3 className="font-display mt-0.5 text-xl font-bold text-[#202b43]">
              Recommended Next Steps
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {practiceData.recommendations.map((rec, idx) => (
                <div key={idx} className="rounded-xl border border-rule bg-sheet p-4">
                  <p className="text-xs font-bold text-[#641c32]">
                    {rec.concept} · {rec.priority === 'high' ? 'High Priority' : 'Focus Area'}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#202b43]/85">{rec.advice}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-rule pt-5">
            <h3 className="font-display text-lg font-bold text-[#202b43]">
              Targeted Drill Questions
            </h3>
            <div className="mt-3 space-y-4">
              {practiceData.practiceQuestions.map((q, qIdx) => {
                const picked = practiceSelections[q.id];
                const isAnswered = Boolean(picked);
                const isCorrect = picked === q.correctOption;
                return (
                  <div key={q.id} className="rounded-xl border border-rule bg-sheet p-4">
                    <p className="text-sm font-semibold text-[#202b43]">
                      <span className="mr-2 font-mono text-xs text-[#641c32]">D{qIdx + 1}.</span>
                      {q.question}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oIdx) => {
                        const key = OPTION_KEYS[oIdx];
                        const right = key === q.correctOption;
                        const chosen = picked === key;
                        let cls = 'border-rule bg-paper text-ink hover:border-[#641c32]/40 cursor-pointer';
                        if (isAnswered) {
                          if (right) cls = 'border-emerald-ok bg-emerald-soft text-emerald-950';
                          else if (chosen) cls = 'border-coral-err bg-coral-soft text-red-950';
                          else cls = 'border-rule/60 bg-sheet text-ink-muted';
                        }
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={isAnswered}
                            onClick={() => setPracticeSelections((prev) => ({ ...prev, [q.id]: key }))}
                            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${cls}`}
                          >
                            <span className="font-mono font-bold">{key}.</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {isAnswered && (
                      <p
                        className={`mt-2.5 flex items-start gap-1.5 text-xs ${
                          isCorrect ? 'text-emerald-ok' : 'text-coral-err'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{q.explanation}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cloud,
  Download,
  Flame,
  Loader2,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  AppView,
  OPTION_KEYS,
  OptionKey,
  StudySet,
  StudyTelemetry,
  WeaknessPracticeData,
} from '../types/study';
import { formatSubjectLabel } from '../data/samples';
import {
  computeSetMasteryPercent,
  computeStudyStreak,
  getTodayIsoDate,
} from '../lib/storage';
import { useTheme } from '../lib/theme';

interface WeaknessDetectorViewProps {
  savedSets: StudySet[];
  activeSet: StudySet | null;
  telemetry?: StudyTelemetry;
  isGeneratingPractice: boolean;
  showFullProgress?: boolean;
  cloudSynced?: boolean;
  cloudResolvedMistakesJson?: string | null;
  onCloudResolvedMistakesSave?: (json: string) => void;
  onGeneratePractice: (
    targetSet: StudySet,
    weakConcepts: string[],
    missedQuestions: string[]
  ) => void;
  onOpenStudySet?: (set: StudySet) => void;
  onCompleteDailyChallenge?: () => void;
  onNavigateView?: (view: AppView) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

function ProgressRing({
  value,
  size = 76,
  stroke = 7,
  color = '#641c32',
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const [theme] = useTheme();
  const isDark = theme === 'dark';
  const resolvedColor = isDark && color === '#641c32' ? '#f29eb3' : color;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="block -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDark ? '#2e374b' : '#e8dcc8'}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={resolvedColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}

interface ConceptStat {
  concept: string;
  subject: string;
  setId: string;
  hits: number;
  total: number;
  pct: number;
}

const RESOLVED_MISTAKES_KEY = 'lumen_resolved_mistakes_v1';

function loadResolvedMistakes(): Set<string> {
  try {
    const raw = window.localStorage.getItem(RESOLVED_MISTAKES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

interface MistakeNotebookItem {
  key: string;
  setId: string;
  setTitle: string;
  subject: string;
  concept: string;
  question: string;
  lastPicked: OptionKey | null;
  correctOption: OptionKey;
  misses: number;
  lastDate: string;
  options?: string[];
  explanation?: string;
}

export function WeaknessDetectorView({
  savedSets,
  activeSet,
  telemetry,
  isGeneratingPractice,
  showFullProgress = false,
  cloudSynced = false,
  cloudResolvedMistakesJson = null,
  onCloudResolvedMistakesSave,
  onGeneratePractice,
  onOpenStudySet,
  onCompleteDailyChallenge,
  onNavigateView,
  onNotify,
}: WeaknessDetectorViewProps) {
  const [practiceSelections, setPracticeSelections] = useState<Record<string, OptionKey>>({});
  const [mistakeSelections, setMistakeSelections] = useState<Record<string, OptionKey>>({});
  const [mistakeSubjectFilter, setMistakeSubjectFilter] = useState<string>('ALL');
  const [showResolvedMistakes, setShowResolvedMistakes] = useState(false);
  const [resolvedKeys, setResolvedKeys] = useState<Set<string>>(() => loadResolvedMistakes());
  const [isExportingRevisionPdf, setIsExportingRevisionPdf] = useState(false);
  const hydratedResolvedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!cloudSynced || !cloudResolvedMistakesJson || hydratedResolvedRef.current === cloudResolvedMistakesJson) return;
    hydratedResolvedRef.current = cloudResolvedMistakesJson;
    try {
      const parsed = JSON.parse(cloudResolvedMistakesJson) as unknown;
      if (!Array.isArray(parsed)) return;
      setResolvedKeys((prev) => {
        const merged = new Set(prev);
        let changed = false;
        for (const item of parsed) {
          if (typeof item === 'string' && !merged.has(item)) {
            merged.add(item);
            changed = true;
          }
        }
        if (changed) {
          try {
            window.localStorage.setItem(RESOLVED_MISTAKES_KEY, JSON.stringify(Array.from(merged)));
          } catch {
            // Ignore storage errors
          }
        }
        return changed ? merged : prev;
      });
    } catch {
      // Ignore malformed cloud JSON
    }
  }, [cloudSynced, cloudResolvedMistakesJson]);

  const toggleResolvedMistake = (key: string) => {
    setResolvedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      const arr = Array.from(next);
      try {
        window.localStorage.setItem(RESOLVED_MISTAKES_KEY, JSON.stringify(arr));
      } catch {
        // Ignore storage quota errors
      }
      if (cloudSynced && onCloudResolvedMistakesSave) {
        const json = JSON.stringify(arr);
        if (json.length <= 9800) {
          hydratedResolvedRef.current = json;
          onCloudResolvedMistakesSave(json);
        }
      }
      return next;
    });
  };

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

  const mistakeNotebook = useMemo(() => {
    const map = new Map<string, MistakeNotebookItem>();
    for (const set of scopeSets) {
      const subjectLabel = formatSubjectLabel(set.subject);
      const setTitle = set.topic || subjectLabel;
      const quizList = set.quiz || [];
      for (const att of set.quizAttempts || []) {
        for (const r of att.results) {
          if (r.isCorrect) continue;
          const normQ = r.question.trim().toLowerCase();
          const key = `${set.id}::${normQ}`;
          const matchedQ = quizList.find(
            (q) =>
              q.id === r.questionId ||
              r.questionId.endsWith(`::${q.id}`) ||
              q.question.trim().toLowerCase() === normQ
          );
          const prev = map.get(key);
          if (prev) {
            prev.misses += 1;
            if (new Date(att.createdAt).getTime() >= new Date(prev.lastDate).getTime()) {
              prev.lastDate = att.createdAt;
              prev.lastPicked = r.pickedOption;
              prev.correctOption = r.correctOption;
            }
          } else {
            map.set(key, {
              key,
              setId: set.id,
              setTitle,
              subject: subjectLabel,
              concept: r.concept || setTitle,
              question: r.question,
              lastPicked: r.pickedOption,
              correctOption: r.correctOption,
              misses: 1,
              lastDate: att.createdAt,
              options: matchedQ?.options,
              explanation: matchedQ?.explanation,
            });
          }
        }
      }
    }
    const items = Array.from(map.values()).sort(
      (a, b) => new Date(b.lastDate).getTime() - new Date(a.lastDate).getTime()
    );
    const subjects = Array.from(new Set(items.map((i) => i.subject))).sort();
    return { items, subjects };
  }, [scopeSets]);

  const filteredMistakes = useMemo(() => {
    return mistakeNotebook.items.filter((item) => {
      if (mistakeSubjectFilter !== 'ALL' && item.subject !== mistakeSubjectFilter) return false;
      const isResolved = resolvedKeys.has(item.key);
      if (!showResolvedMistakes && isResolved) return false;
      return true;
    });
  }, [mistakeNotebook.items, mistakeSubjectFilter, resolvedKeys, showResolvedMistakes]);

  const unresolvedMistakeCount = useMemo(
    () => mistakeNotebook.items.filter((item) => !resolvedKeys.has(item.key)).length,
    [mistakeNotebook.items, resolvedKeys]
  );

  const targetPracticeSet = useMemo(() => {
    if (activeSet) return activeSet;
    if (analytics.weakConcepts[0]) {
      return scopeSets.find((s) => s.id === analytics.weakConcepts[0].setId) || null;
    }
    return scopeSets[0] || null;
  }, [activeSet, analytics.weakConcepts, scopeSets]);

  const practiceData: WeaknessPracticeData | undefined = targetPracticeSet?.weaknessPractice;

  // Full My Progress summary metrics (derived strictly from real user records)
  const streak = telemetry ? computeStudyStreak(telemetry.activeDates) : 0;
  const today = getTodayIsoDate();
  const challengeDoneToday = telemetry
    ? telemetry.dailyChallengeCompletedDates.includes(today)
    : false;
  const totalQuizAttempts = savedSets.reduce((sum, s) => sum + (s.quizAttempts?.length || 0), 0);
  const totalFlashcardsReviewed = savedSets.reduce(
    (sum, s) => sum + (s.flashcards?.filter((c) => c.reviews > 0).length || 0),
    0
  );
  const masteryValues = savedSets
    .filter(
      (s) =>
        (s.quizAttempts?.length || 0) > 0 || (s.flashcards?.some((c) => c.reviews > 0) ?? false)
    )
    .map((s) => computeSetMasteryPercent(s));
  const chapterMasteryAvg =
    masteryValues.length > 0
      ? Math.round(masteryValues.reduce((sum, v) => sum + v, 0) / masteryValues.length)
      : 0;
  const realWeakRecommendations: { set: StudySet; reason: string }[] = [];
  for (const s of savedSets) {
    const hardCards = (s.flashcards || []).filter((c) => c.lastRating === 'hard').length;
    const latestQuiz = s.quizAttempts?.[0];
    if (hardCards > 0) {
      realWeakRecommendations.push({
        set: s,
        reason: `${hardCards} flashcard${hardCards > 1 ? 's' : ''} rated Hard`,
      });
    } else if (latestQuiz && latestQuiz.score < latestQuiz.total) {
      realWeakRecommendations.push({
        set: s,
        reason: `Latest quiz ${latestQuiz.score}/${latestQuiz.total}`,
      });
    }
  }

  const heatColor = (pct: number) => {
    if (pct >= 80) return 'border-emerald-ok/40 bg-emerald-soft text-emerald-950 dark:text-emerald-200';
    if (pct >= 55) return 'border-[#d4af61]/60 bg-[#f8efd6] dark:bg-[#272013] text-[#5c4212]';
    return 'border-coral-err/40 bg-coral-soft text-red-950 dark:text-red-200';
  };

  const progressOverviewBlock = showFullProgress ? (
    <div className="space-y-5">
      {/* Header Banner with Real Stats */}
      <div className="overflow-hidden rounded-2xl border border-[#d4af61]/50 bg-gradient-to-br from-[#641c32] via-[#511528] to-[#202b43] p-6 text-[#f5ebd7] shadow-[0_18px_46px_-22px_rgba(32,43,67,0.52)] sm:p-7">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-[0.2em] text-[#d4af61] uppercase">
              Lumen Learning Tracker
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-[#f5ebd7] sm:text-4xl">
              My Progress
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#f5ebd7]/82">
              Track your real study streak, quiz scores, concept mastery heatmap, weak areas, and
              targeted revision drills — all in one place.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-[#d4af61]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span>Streak</span>
              </div>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {streak} {streak === 1 ? 'day' : 'days'}
              </p>
            </div>
            <div className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-[#d4af61]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Saved Sets</span>
              </div>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {savedSets.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-3.5">
              <p className="text-xs text-[#d4af61]">Quizzes Taken</p>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {totalQuizAttempts}
              </p>
            </div>
            <div className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-3.5">
              <p className="text-xs text-[#d4af61]">Cards Reviewed</p>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {totalFlashcardsReviewed}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Mastery Ring, Daily Challenge & Revision Priorities */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex items-center gap-4 sm:gap-5 rounded-2xl border border-rule bg-sheet p-5 lg:col-span-4">
          <ProgressRing value={chapterMasteryAvg} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Chapter Mastery</p>
            <p className="font-display mt-0.5 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {masteryValues.length > 0
                ? `${masteryValues.length} assessed ${masteryValues.length === 1 ? 'chapter' : 'chapters'}`
                : 'No quizzes yet'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Calculated strictly from your completed quizzes and flashcard ratings.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#d4af61]/45 bg-[#f5ebd7]/55 dark:bg-[#231f17]/55 p-5 lg:col-span-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              <Target className="h-4 w-4" aria-hidden="true" />
              <span>Daily Challenge</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {challengeDoneToday
                ? 'Daily challenge completed today!'
                : 'Review 1 chapter quiz or 3 flashcards today'}
            </p>
            <p className="mt-1 text-xs text-[#202b43]/75 dark:text-[#d5dbe7]">
              {challengeDoneToday
                ? 'Your study streak is updated for today.'
                : 'Consistent short recall sessions lock textbook facts into memory.'}
            </p>
          </div>
          <div className="mt-4">
            {challengeDoneToday ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-ok">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Logged for {today}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (activeSet && onOpenStudySet) {
                    onOpenStudySet(activeSet);
                    onCompleteDailyChallenge?.();
                  } else if (savedSets[0] && onOpenStudySet) {
                    onOpenStudySet(savedSets[0]);
                    onCompleteDailyChallenge?.();
                  } else if (onNavigateView) {
                    onNavigateView('studio');
                  }
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3.5 py-1.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                <span>Start Today&apos;s Session</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-rule bg-sheet p-5 lg:col-span-4">
          <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Revision Recommendations</p>
          {realWeakRecommendations.length > 0 ? (
            <ul className="mt-2.5 space-y-2">
              {realWeakRecommendations.slice(0, 3).map((rec) => (
                <li key={rec.set.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                      {rec.set.topic || formatSubjectLabel(rec.set.subject)}
                    </p>
                    <p className="text-[11px] text-coral-err">{rec.reason}</p>
                  </div>
                  {onOpenStudySet && (
                    <button
                      type="button"
                      onClick={() => onOpenStudySet(rec.set)}
                      className="shrink-0 font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
                    >
                      Review
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              Complete a chapter quiz or rate flashcards as Hard to receive personalized revision
              priorities here.
            </p>
          )}
        </div>
      </div>
    </div>
  ) : null;

  if (!analytics.hasData) {
    return (
      <section className="stagger-rise space-y-6">
        {progressOverviewBlock}
        <div className="rounded-2xl border border-rule bg-sheet p-8 text-center sm:p-12">
          <Activity className="mx-auto h-10 w-10 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <h2 className="font-display mt-3 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
            {showFullProgress ? 'Concept Mastery & Weakness Analysis' : 'Weakness Check'}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
            No quiz attempts or flashcard ratings recorded yet. Lumen never invents student data —
            complete a 3-question quiz or rate flashcards as Easy, Medium, or Hard to unlock your real
            concept mastery heatmap and targeted revision plan.
          </p>
          {activeSet && onOpenStudySet ? (
            <button
              type="button"
              onClick={() => onOpenStudySet(activeSet)}
              className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-[#641c32] px-5 py-2 text-sm font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              Take Active Chapter Quiz
            </button>
          ) : (
            onNavigateView && (
              <button
                type="button"
                onClick={() => onNavigateView('studio')}
                className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-[#641c32] px-5 py-2 text-sm font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                Create Your First Study Set
              </button>
            )
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="stagger-rise space-y-6">
      {progressOverviewBlock}
      {/* Top summary strip */}
      <div className="rounded-2xl border border-[#d4af61]/45 bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              Real Performance Analytics · {analytics.concepts.length} tracked concepts
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {showFullProgress ? 'Concept Mastery & Weakness Analysis' : 'Weakness Check'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {analytics.overallMastery !== null && (
              <div className="text-right">
                <p className="font-mono text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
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
            <div className="flex items-center gap-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <TrendingUp className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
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
            <div className="flex items-center gap-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <AlertCircle className="h-4 w-4 text-coral-err" aria-hidden="true" />
              <span>Recent Missed Questions</span>
            </div>
            {analytics.missedQuestions.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {analytics.missedQuestions.slice(0, 4).map((m, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-coral-err/25 bg-coral-soft/60 px-3 py-2 text-xs text-red-950 dark:text-red-200"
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
        <div className="rounded-2xl border border-[#d4af61]/45 bg-[#f5ebd7]/45 dark:bg-[#231f17]/45 p-5 sm:p-7 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              Personalized Revision Plan · {targetPracticeSet?.topic || targetPracticeSet?.subject}
            </p>
            <h3 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Recommended Next Steps
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {practiceData.recommendations.map((rec, idx) => (
                <div key={idx} className="rounded-xl border border-rule bg-sheet p-4">
                  <p className="text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">
                    {rec.concept} · {rec.priority === 'high' ? 'High Priority' : 'Focus Area'}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">{rec.advice}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-rule pt-5">
            <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Targeted Drill Questions
            </h3>
            <div className="mt-3 space-y-4">
              {practiceData.practiceQuestions.map((q, qIdx) => {
                const picked = practiceSelections[q.id];
                const isAnswered = Boolean(picked);
                const isCorrect = picked === q.correctOption;
                return (
                  <div key={q.id} className="rounded-xl border border-rule bg-sheet p-4">
                    <p className="text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                      <span className="mr-2 font-mono text-xs text-[#641c32] dark:text-[#f4a4b8]">D{qIdx + 1}.</span>
                      {q.question}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oIdx) => {
                        const key = OPTION_KEYS[oIdx];
                        const right = key === q.correctOption;
                        const chosen = picked === key;
                        let cls = 'border-rule bg-paper text-ink hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer';
                        if (isAnswered) {
                          if (right) cls = 'border-emerald-ok bg-emerald-soft text-emerald-950 dark:text-emerald-200';
                          else if (chosen) cls = 'border-coral-err bg-coral-soft text-red-950 dark:text-red-200';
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
      {/* Mistake Notebook: Filterable past-paper & quiz missed questions with re-attempt */}
      {mistakeNotebook.items.length > 0 && (
        <div className="rounded-2xl border border-[#d4af61]/45 bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mistake Notebook · {unresolvedMistakeCount} to review</span>
                {cloudSynced && (
                  <span className="inline-flex items-center gap-1 font-normal text-emerald-ok">
                    <Cloud className="h-3 w-3" aria-hidden="true" />
                    <span>Synced</span>
                  </span>
                )}
              </p>
              <h3 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Re-Attempt Missed Questions
              </h3>
              <p className="mt-1 text-xs text-ink-muted">
                Every missed question from your Quizzes and Mock Exams is collected here for quick revision and re-attempts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isExportingRevisionPdf}
                onClick={async () => {
                  setIsExportingRevisionPdf(true);
                  try {
                    const { downloadExamRevisionSheetPdf } = await import('../lib/pdfExport');
                    const unresolvedList = mistakeNotebook.items
                      .filter((i) => !resolvedKeys.has(i.key))
                      .map((i) => ({
                        subject: i.subject,
                        concept: i.concept,
                        question: i.question,
                        correctOption: i.correctOption,
                        explanation: i.explanation,
                      }));
                    await downloadExamRevisionSheetPdf(activeSet || null, unresolvedList);
                    onNotify?.('ok', 'Downloaded Exam-Morning Revision Sheet PDF.');
                  } catch {
                    onNotify?.('error', 'Could not export Revision Sheet PDF.');
                  } finally {
                    setIsExportingRevisionPdf(false);
                  }
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#d4af61]/70 bg-[#faf2e3] dark:bg-[#1e1b15] px-3 py-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] disabled:opacity-60 cursor-pointer"
              >
                {isExportingRevisionPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Revision Sheet PDF</span>
              </button>
              <select
                value={mistakeSubjectFilter}
                onChange={(e) => setMistakeSubjectFilter(e.target.value)}
                aria-label="Filter mistakes by subject"
                className="min-h-[36px] rounded-lg border border-rule bg-paper px-2.5 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
              >
                <option value="ALL">All subjects ({mistakeNotebook.items.length})</option>
                {mistakeNotebook.subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowResolvedMistakes((v) => !v)}
                className={`inline-flex min-h-[36px] items-center rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  showResolvedMistakes
                    ? 'border-emerald-ok bg-emerald-soft text-emerald-950 dark:text-emerald-200'
                    : 'border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40'
                }`}
              >
                {showResolvedMistakes ? 'Showing Resolved' : 'Show Resolved'}
              </button>
            </div>
          </div>

          {filteredMistakes.length === 0 ? (
            <p className="mt-4 rounded-xl border border-emerald-ok/35 bg-emerald-soft/60 px-4 py-3 text-xs font-semibold text-emerald-950 dark:text-emerald-200">
              All missed questions in this filter are marked resolved. Toggle &ldquo;Show Resolved&rdquo; to review them again.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {filteredMistakes.map((item) => {
                const picked = mistakeSelections[item.key];
                const isAnswered = Boolean(picked);
                const isRight = picked === item.correctOption;
                const isResolved = resolvedKeys.has(item.key);
                return (
                  <div
                    key={item.key}
                    className={`rounded-xl border p-4 ${
                      isResolved ? 'border-emerald-ok/35 bg-emerald-soft/30' : 'border-rule bg-paper/55'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                          {item.subject} · {item.concept} · Missed {item.misses}×
                          {item.lastPicked ? ` · Last picked ${item.lastPicked}` : ''}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">{item.question}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isAnswered && (
                          <button
                            type="button"
                            onClick={() =>
                              setMistakeSelections((prev) => {
                                const next = { ...prev };
                                delete next[item.key];
                                return next;
                              })
                            }
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Re-attempt</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleResolvedMistake(item.key)}
                          className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            isResolved
                              ? 'border-rule bg-sheet text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                              : 'border-emerald-ok/40 bg-emerald-soft text-emerald-950 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-[#13382e]'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>{isResolved ? 'Restore' : 'Mark Resolved'}</span>
                        </button>
                      </div>
                    </div>

                    {item.options && item.options.length > 0 ? (
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {item.options.map((opt, oIdx) => {
                          const optKey = OPTION_KEYS[oIdx];
                          const right = optKey === item.correctOption;
                          const chosen = picked === optKey;
                          let cls =
                            'border-rule bg-sheet text-ink hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 cursor-pointer';
                          if (isAnswered) {
                            if (right) cls = 'border-emerald-ok bg-emerald-soft text-emerald-950 dark:text-emerald-200';
                            else if (chosen) cls = 'border-coral-err bg-coral-soft text-red-950 dark:text-red-200';
                            else cls = 'border-rule/60 bg-sheet/70 text-ink-muted';
                          }
                          return (
                            <button
                              key={optKey}
                              type="button"
                              disabled={isAnswered}
                              onClick={() =>
                                setMistakeSelections((prev) => ({ ...prev, [item.key]: optKey }))
                              }
                              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${cls}`}
                            >
                              <span className="font-mono font-bold">{optKey}.</span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2.5 text-xs text-ink-muted">
                        Correct answer key: <span className="font-mono font-bold text-[#202b43] dark:text-[#f3f0e8]">{item.correctOption}</span> (original choices were replaced when quiz was regenerated).
                      </p>
                    )}

                    {isAnswered && (
                      <p
                        className={`mt-2.5 flex items-start gap-1.5 text-xs ${
                          isRight ? 'text-emerald-ok' : 'text-coral-err'
                        }`}
                      >
                        {isRight ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {isRight ? 'Correct! ' : `Correct answer is ${item.correctOption}. `}
                          {item.explanation || 'Nice check — mark this mistake resolved once you feel confident.'}
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

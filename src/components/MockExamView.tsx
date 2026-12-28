import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  Play,
  Printer,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  OPTION_KEYS,
  OptionKey,
  QuizAttemptRecord,
  QuizQuestionResult,
  StudySet,
} from '../types/study';
import { formatSubjectLabel } from '../data/samples';

interface ExamQuestionItem {
  id: string;
  setId: string | null;
  subject: string;
  topic: string;
  concept: string;
  question: string;
  options: [string, string, string, string];
  correctOption: OptionKey;
  explanation: string;
}

const STARTER_PACK_QUESTIONS: ExamQuestionItem[] = [
  {
    id: 'starter-phy-1',
    setId: null,
    subject: 'Physics',
    topic: 'Kinematics & Projectile Motion',
    concept: 'Range on Level Ground',
    question: 'For a projectile launched on level ground (ignoring air resistance), which launch angle gives the maximum horizontal range?',
    options: ['30°', '45°', '60°', '75°'],
    correctOption: 'B',
    explanation: 'Horizontal range R = (v² sin 2θ)/g reaches its maximum when sin 2θ = 1, which happens at 2θ = 90°, i.e., θ = 45°.',
  },
  {
    id: 'starter-phy-2',
    setId: null,
    subject: 'Physics',
    topic: 'Electricity & Circuits',
    concept: "Ohm's Law",
    question: 'If a resistor of 12 Ω carries a steady current of 0.5 A, what is the potential difference across it?',
    options: ['3 V', '6 V', '12 V', '24 V'],
    correctOption: 'B',
    explanation: 'By Ohm’s Law, V = I × R = 0.5 × 12 = 6 V.',
  },
  {
    id: 'starter-chem-1',
    setId: null,
    subject: 'Chemistry',
    topic: 'Atomic Structure & Bonding',
    concept: 'Periodic Trends',
    question: 'Across a period from left to right in the modern periodic table, atomic radius generally:',
    options: ['Increases due to extra shells', 'Decreases due to higher nuclear charge', 'Remains strictly constant', 'Doubles at Group 14'],
    correctOption: 'B',
    explanation: 'As protons are added to the same principal shell, effective nuclear charge increases and pulls electrons closer to the nucleus.',
  },
  {
    id: 'starter-chem-2',
    setId: null,
    subject: 'Chemistry',
    topic: 'Chemical Reactions',
    concept: 'Enthalpy Change',
    question: 'Which statement is always true for an exothermic chemical reaction?',
    options: ['ΔH is positive', 'Heat is absorbed from surroundings', 'ΔH is negative and heat is released', 'Activation energy is zero'],
    correctOption: 'C',
    explanation: 'In exothermic reactions, products have lower energy than reactants, so ΔH < 0 and heat is released to the surroundings.',
  },
  {
    id: 'starter-bio-1',
    setId: null,
    subject: 'Biology',
    topic: 'Cell Biology',
    concept: 'Plant vs Animal Cell',
    question: 'Which structure is present in typical plant cells but absent in animal cells?',
    options: ['Mitochondria', 'Cell wall made of cellulose', 'Ribosomes', 'Plasma membrane'],
    correctOption: 'B',
    explanation: 'Plant cells possess a rigid cellulose cell wall (and chloroplasts) outside the plasma membrane, which animal cells lack.',
  },
  {
    id: 'starter-bio-2',
    setId: null,
    subject: 'Biology',
    topic: 'Human Physiology',
    concept: 'Nephron Function',
    question: 'In a human nephron, ultrafiltration of blood plasma occurs primarily in the:',
    options: ['Collecting duct', 'Loop of Henle', 'Glomerulus & Bowman’s capsule', 'Ureter'],
    correctOption: 'C',
    explanation: 'High blood pressure in the glomerular capillaries forces water and small solutes across the filtration membrane into Bowman’s capsule.',
  },
  {
    id: 'starter-math-1',
    setId: null,
    subject: 'Mathematics',
    topic: 'Quadratic Equations',
    concept: 'Discriminant',
    question: 'If the discriminant D = b² − 4ac of a quadratic equation is zero, the equation has:',
    options: ['No real roots', 'Two distinct real roots', 'Two equal real roots', 'Imaginary conjugate roots'],
    correctOption: 'C',
    explanation: 'When b² − 4ac = 0, the quadratic formula reduces to x = −b / (2a), producing two equal (repeated) real roots.',
  },
  {
    id: 'starter-econ-1',
    setId: null,
    subject: 'Economics',
    topic: 'Market Equilibrium',
    concept: 'Law of Demand',
    question: 'Holding other factors constant (ceteris paribus), a price rise above equilibrium causes:',
    options: ['A shortage (Qd > Qs)', 'A surplus (Qs > Qd)', 'No change in quantity supplied', 'Demand curve shift right'],
    correctOption: 'B',
    explanation: 'Above the market-clearing price P*, sellers offer more than buyers want to purchase (Qs > Qd), creating excess supply (surplus).',
  },
  {
    id: 'starter-geo-1',
    setId: null,
    subject: 'Geography',
    topic: 'Water Cycle & Climate',
    concept: 'Phase Change',
    question: 'Which process in the water cycle converts water vapor directly into liquid droplets to form clouds?',
    options: ['Transpiration', 'Infiltration', 'Condensation', 'Surface runoff'],
    correctOption: 'C',
    explanation: 'As moist air rises and cools, water vapor releases latent heat and condenses around tiny nuclei to form liquid cloud droplets.',
  },
];

const DURATION_OPTIONS = [5, 10, 20, 30] as const;
const PENALTY_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'None (0)' },
  { value: 0.25, label: '-0.25 / wrong' },
  { value: 0.5, label: '-0.5 / wrong' },
  { value: 1, label: '-1.0 / wrong' },
];

interface MockExamViewProps {
  savedSets: StudySet[];
  onRecordExamResults: (attempts: QuizAttemptRecord[]) => void;
  onNavigateLibrary: () => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

type ExamPhase = 'setup' | 'running' | 'results';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockExamView({
  savedSets,
  onRecordExamResults,
  onNavigateLibrary,
  onNotify,
}: MockExamViewProps) {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [selectedSetIds, setSelectedSetIds] = useState<string[]>(() =>
    savedSets.slice(0, 6).map((s) => s.id)
  );
  const [includeStarterPack, setIncludeStarterPack] = useState<boolean>(savedSets.length === 0);
  const [durationMinutes, setDurationMinutes] = useState<number>(10);
  const [penaltyPerWrong, setPenaltyPerWrong] = useState<number>(0.25);
  const [maxQuestions, setMaxQuestions] = useState<number>(12);

  // Active exam state
  const [questions, setQuestions] = useState<ExamQuestionItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const submittedRef = useRef(false);

  // Keep selectedSetIds synced if user arrives with newly saved sets
  useEffect(() => {
    if (phase === 'setup' && selectedSetIds.length === 0 && savedSets.length > 0) {
      setSelectedSetIds(savedSets.slice(0, 6).map((s) => s.id));
    }
  }, [phase, savedSets, selectedSetIds.length]);

  const availablePool = useMemo(() => {
    const items: ExamQuestionItem[] = [];
    savedSets.forEach((set) => {
      if (!selectedSetIds.includes(set.id)) return;
      set.quiz.forEach((q, idx) => {
        items.push({
          id: `${set.id}::${q.id || idx}`,
          setId: set.id,
          subject: formatSubjectLabel(set.subject),
          topic: set.topic || formatSubjectLabel(set.subject),
          concept: q.concept || set.topic || formatSubjectLabel(set.subject),
          question: q.question,
          options: q.options,
          correctOption: q.correctOption,
          explanation: q.explanation,
        });
      });
    });
    if (includeStarterPack) {
      items.push(...STARTER_PACK_QUESTIONS);
    }
    return items;
  }, [savedSets, selectedSetIds, includeStarterPack]);

  const finalizeExam = useCallback(
    (autoSubmitted = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setConfirmSubmitOpen(false);
      const elapsed = startedAtMs ? Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)) : 0;
      setElapsedSeconds(Math.min(durationMinutes * 60, elapsed));
      setPhase('results');

      // Group answered questions by saved study set to record real QuizAttemptRecords
      const bySet = new Map<string, { set: StudySet; results: QuizQuestionResult[] }>();
      questions.forEach((q) => {
        if (!q.setId) return;
        const picked = answers[q.id];
        if (!picked) return;
        const setObj = savedSets.find((s) => s.id === q.setId);
        if (!setObj) return;
        const bucket = bySet.get(q.setId) || { set: setObj, results: [] };
        bucket.results.push({
          questionId: q.id,
          concept: q.concept,
          question: q.question,
          pickedOption: picked,
          correctOption: q.correctOption,
          isCorrect: picked === q.correctOption,
        });
        bySet.set(q.setId, bucket);
      });

      const nowIso = new Date().toISOString();
      const attemptRecords: QuizAttemptRecord[] = [];
      bySet.forEach(({ set, results }) => {
        const score = results.filter((r) => r.isCorrect).length;
        attemptRecords.push({
          id: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          setId: set.id,
          subject: set.subject,
          topic: `${set.topic || formatSubjectLabel(set.subject)} (Mock Exam)`,
          score,
          total: results.length,
          createdAt: nowIso,
          results,
        });
      });

      if (attemptRecords.length > 0) {
        onRecordExamResults(attemptRecords);
      }

      onNotify?.(
        'ok',
        autoSubmitted
          ? 'Time is up! Your mock exam was submitted automatically.'
          : 'Mock exam submitted. Review your results below.'
      );
    },
    [answers, durationMinutes, onNotify, onRecordExamResults, questions, savedSets, startedAtMs]
  );

  // Live countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void finalizeExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, finalizeExam]);

  const handleToggleSet = (setId: string) => {
    setSelectedSetIds((prev) =>
      prev.includes(setId) ? prev.filter((id) => id !== setId) : [...prev, setId]
    );
  };

  const handleStartExam = () => {
    if (availablePool.length === 0) {
      onNotify?.('error', 'Select at least one chapter or enable the Starter Pack.');
      return;
    }
    // Deterministic Fisher-Yates shuffle
    const copy = [...availablePool];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const chosen = copy.slice(0, Math.min(maxQuestions, copy.length));
    submittedRef.current = false;
    setQuestions(chosen);
    setCurrentIndex(0);
    setAnswers({});
    setFlagged({});
    setSecondsLeft(durationMinutes * 60);
    setStartedAtMs(Date.now());
    setElapsedSeconds(0);
    setPhase('running');
  };

  const resultsStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    const bySubject = new Map<string, { subject: string; correct: number; wrong: number; total: number }>();

    questions.forEach((q) => {
      const picked = answers[q.id];
      const entry = bySubject.get(q.subject) || { subject: q.subject, correct: 0, wrong: 0, total: 0 };
      entry.total += 1;
      if (!picked) {
        unanswered += 1;
      } else if (picked === q.correctOption) {
        correct += 1;
        entry.correct += 1;
      } else {
        wrong += 1;
        entry.wrong += 1;
      }
      bySubject.set(q.subject, entry);
    });

    const rawScore = Number((correct - wrong * penaltyPerWrong).toFixed(2));
    const netScore = Math.max(0, rawScore);
    const maxScore = questions.length;
    const accuracy = correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0;
    return {
      correct,
      wrong,
      unanswered,
      rawScore,
      netScore,
      maxScore,
      accuracy,
      subjects: Array.from(bySubject.values()),
    };
  }, [answers, penaltyPerWrong, questions]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const flaggedCount = Object.values(flagged).filter(Boolean).length;

  return (
    <section className="stagger-rise mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-16 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
            Exam Simulation Mode
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-3xl">
            Timed Mock Exam
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Combine multiple saved chapters into a real countdown test with negative marking, question palette, and instant subject-wise analysis.
          </p>
        </div>

        {phase === 'running' && (
          <div className="flex items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-sm font-bold tabular-nums ${
                secondsLeft <= 60
                  ? 'border-coral-err bg-coral-soft text-coral-err animate-pulse'
                  : 'border-[#d4af61]/60 bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
              }`}
              aria-live="polite"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{formatClock(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="min-h-[40px] rounded-xl bg-[#641c32] px-4 py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              Submit Test
            </button>
          </div>
        )}
      </div>

      {/* SETUP PHASE */}
      {phase === 'setup' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Chapter Selection */}
          <div className="lg:col-span-7 rounded-2xl border border-rule bg-sheet p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                1. Choose Chapters ({selectedSetIds.length} selected)
              </h2>
              {savedSets.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedSetIds(savedSets.map((s) => s.id))}
                    className="font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-rule">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSetIds([])}
                    className="text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {savedSets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-rule bg-paper/60 p-6 text-center">
                <BookOpen className="mx-auto h-7 w-7 text-ink-muted/60" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">No saved chapters yet</p>
                <p className="mt-1 text-xs text-ink-muted">
                  The multi-subject Starter Pack is enabled below so you can practice immediately, or open your Bookshelf to add textbook chapters.
                </p>
                <button
                  type="button"
                  onClick={onNavigateLibrary}
                  className="mt-3 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
                >
                  Open Bookshelf →
                </button>
              </div>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {savedSets.map((set) => {
                  const checked = selectedSetIds.includes(set.id);
                  return (
                    <label
                      key={set.id}
                      className={`flex items-start gap-3 rounded-xl border p-3 transition-colors cursor-pointer ${
                        checked
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6]/65 dark:bg-[#272013]/65'
                          : 'border-rule bg-paper/50 hover:border-[#d4af61]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleSet(set.id)}
                        className="mt-0.5 h-4 w-4 accent-[#641c32] cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#202b43] dark:text-[#f3f0e8]">
                          {set.topic || formatSubjectLabel(set.subject)}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {formatSubjectLabel(set.subject)} · {set.quiz.length} questions
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <label className="flex items-start gap-3 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeStarterPack}
                onChange={(e) => setIncludeStarterPack(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#641c32] cursor-pointer"
              />
              <div>
                <p className="text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">
                  Include Multi-Subject Starter Pack (+{STARTER_PACK_QUESTIONS.length} questions)
                </p>
                <p className="text-[11px] text-[#202b43]/75 dark:text-[#d5dbe7]">
                  Covers Physics, Chemistry, Biology, Mathematics, Economics &amp; Geography.
                </p>
              </div>
            </label>
          </div>

          {/* Exam Settings */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-rule bg-sheet p-5 shadow-xs space-y-5">
            <div className="space-y-5">
              <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                2. Configure Rules
              </h2>

              <div>
                <p className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Duration</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {DURATION_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationMinutes(mins)}
                      className={`min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer ${
                        durationMinutes === mins
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                          : 'border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                      }`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Question Limit</span>
                  <span className="font-mono text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
                    {Math.min(maxQuestions, availablePool.length)} / {availablePool.length} available
                  </span>
                </div>
                <input
                  type="range"
                  min={Math.min(3, Math.max(1, availablePool.length))}
                  max={Math.max(1, availablePool.length)}
                  disabled={availablePool.length <= 1}
                  value={Math.min(maxQuestions, Math.max(1, availablePool.length))}
                  onChange={(e) => setMaxQuestions(Number(e.target.value))}
                  className="mt-2 w-full accent-[#641c32] disabled:opacity-50 cursor-pointer"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Negative Marking</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {PENALTY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPenaltyPerWrong(opt.value)}
                      className={`min-h-[38px] rounded-xl border px-2 text-xs font-semibold cursor-pointer ${
                        penaltyPerWrong === opt.value
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                          : 'border-rule bg-paper text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartExam}
              disabled={availablePool.length === 0}
              className="btn-glow inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#641c32] px-5 py-3 text-sm font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
              <span>Start Mock Exam ({Math.min(maxQuestions, availablePool.length)} Qs)</span>
            </button>
          </div>
        </div>
      )}

      {/* RUNNING PHASE */}
      {phase === 'running' && currentQuestion && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Active Question Card */}
          <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono rounded-lg bg-[#f8efd6] dark:bg-[#272013] px-2.5 py-1 text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
                    Q{currentIndex + 1} / {questions.length}
                  </span>
                  <span className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                    {currentQuestion.subject}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => ({ ...prev, [currentQuestion.id]: !prev[currentQuestion.id] }))
                  }
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
                    flagged[currentQuestion.id]
                      ? 'border-amber-500 bg-amber-50 dark:bg-[#2b2110] text-amber-800 dark:text-amber-300'
                      : 'border-rule bg-paper text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{flagged[currentQuestion.id] ? 'Flagged' : 'Flag for Review'}</span>
                </button>
              </div>

              <p className="mt-5 font-display text-lg font-semibold leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                {currentQuestion.question}
              </p>

              <div className="mt-5 space-y-2.5">
                {currentQuestion.options.map((optText, idx) => {
                  const key = OPTION_KEYS[idx];
                  const selected = answers[currentQuestion.id] === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: key }))
                      }
                      className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] font-semibold text-[#481224] dark:text-[#f8c4d1]'
                          : 'border-rule bg-paper/55 text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:bg-paper'
                      }`}
                    >
                      <span
                        className={`font-mono inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                          selected ? 'bg-[#641c32] text-[#f5ebd7]' : 'bg-sheet border border-rule text-[#202b43] dark:text-[#f3f0e8]'
                        }`}
                      >
                        {key}
                      </span>
                      <span className="leading-snug">{optText}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-rule/80 pt-4">
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    delete next[currentQuestion.id];
                    return next;
                  })
                }
                disabled={!answers[currentQuestion.id]}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Response</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rule bg-paper px-3.5 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </button>
                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#641c32] px-4 py-1.5 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmSubmitOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-ok px-4 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                  >
                    <span>Finish &amp; Submit</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Question Palette */}
          <aside className="lg:col-span-4 rounded-2xl border border-rule bg-sheet p-5 shadow-xs space-y-4">
            <h2 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">Question Palette</h2>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = Boolean(answers[q.id]);
                const isFlagged = Boolean(flagged[q.id]);
                let cls = 'border-rule bg-paper text-ink-muted';
                if (isFlagged) cls = 'border-amber-500 bg-amber-100 text-amber-900 dark:text-amber-200';
                else if (isAnswered) cls = 'border-emerald-ok/50 bg-emerald-soft text-emerald-ok';
                if (isCurrent) cls = `${cls} ring-2 ring-[#641c32] ring-offset-1`;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`font-mono flex h-10 items-center justify-center rounded-lg border text-xs font-bold tabular-nums cursor-pointer ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-rule/80 pt-3 text-[11px] text-ink-muted">
              <span>Answered: <strong className="text-emerald-ok">{answeredCount}</strong></span>
              <span>Remaining: <strong className="text-[#202b43] dark:text-[#f3f0e8]">{questions.length - answeredCount}</strong></span>
              <span>Flagged: <strong className="text-amber-700 dark:text-amber-300">{flaggedCount}</strong></span>
              <span>Penalty: <strong className="text-[#641c32] dark:text-[#f4a4b8]">{penaltyPerWrong === 0 ? 'Off' : `-${penaltyPerWrong}`}</strong></span>
            </div>
          </aside>
        </div>
      )}

      {/* RESULTS PHASE */}
      {phase === 'results' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#641c32] to-[#202b43] p-6 text-[#f5ebd7] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#d4af61] uppercase">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>Mock Exam Summary</span>
                </p>
                <h2 className="font-display mt-1 text-3xl font-bold tabular-nums">
                  {resultsStats.netScore} / {resultsStats.maxScore}
                </h2>
                <p className="mt-1 text-xs text-[#f5ebd7]/80">
                  Completed in {formatClock(elapsedSeconds)} · Penalty {penaltyPerWrong === 0 ? 'Off' : `-${penaltyPerWrong} per wrong answer`}
                  {resultsStats.rawScore < 0 ? ` · Raw score ${resultsStats.rawScore} (floored at 0)` : ''}
                </p>
              </div>
              <div className="no-print flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#d4af61]/55 bg-[#f5ebd7]/10 px-4 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#d4af61] px-4 py-2 text-xs font-bold text-[#202b43] hover:bg-[#e1c074] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Mock Exam</span>
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#f5ebd7]/10 p-3">
                <p className="text-[11px] text-[#d4af61]">Accuracy</p>
                <p className="font-mono mt-0.5 text-xl font-bold tabular-nums">{resultsStats.accuracy}%</p>
              </div>
              <div className="rounded-xl bg-[#f5ebd7]/10 p-3">
                <p className="text-[11px] text-[#d4af61]">Correct</p>
                <p className="font-mono mt-0.5 text-xl font-bold tabular-nums">{resultsStats.correct}</p>
              </div>
              <div className="rounded-xl bg-[#f5ebd7]/10 p-3">
                <p className="text-[11px] text-[#d4af61]">Wrong</p>
                <p className="font-mono mt-0.5 text-xl font-bold tabular-nums">{resultsStats.wrong}</p>
              </div>
              <div className="rounded-xl bg-[#f5ebd7]/10 p-3">
                <p className="text-[11px] text-[#d4af61]">Skipped</p>
                <p className="font-mono mt-0.5 text-xl font-bold tabular-nums">{resultsStats.unanswered}</p>
              </div>
            </div>
          </div>

          {/* Subject Breakdown */}
          <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-xs">
            <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Subject Breakdown</h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {resultsStats.subjects.map((sub) => {
                const pct = sub.total > 0 ? Math.round((sub.correct / sub.total) * 100) : 0;
                return (
                  <div key={sub.subject} className="rounded-xl border border-rule bg-paper/55 p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#202b43] dark:text-[#f3f0e8]">
                      <span>{sub.subject}</span>
                      <span className="font-mono text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
                        {sub.correct}/{sub.total} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#f5ebd7] dark:bg-[#231f17]">
                      <div className="h-full rounded-full bg-[#641c32]" style={{ width: `${pct}%` }} />
                    </div>
                    {sub.wrong > 0 && (
                      <p className="mt-1.5 text-[11px] text-coral-err">{sub.wrong} incorrect</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed Question Review */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Answer Review &amp; Explanations</h3>
            {questions.map((q, idx) => {
              const picked = answers[q.id];
              const isCorrect = picked === q.correctOption;
              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-rule bg-sheet p-4 shadow-xs sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                      <span className="font-mono mr-2 text-[#641c32] dark:text-[#f4a4b8]">Q{idx + 1}.</span>
                      {q.question}
                    </p>
                    {!picked ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-paper px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                        Skipped
                      </span>
                    ) : isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-soft px-2 py-0.5 text-[11px] font-semibold text-emerald-ok">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-coral-soft px-2 py-0.5 text-[11px] font-semibold text-coral-err">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Wrong
                      </span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                    <p className="text-ink-muted">
                      Your answer:{' '}
                      <strong className={picked ? (isCorrect ? 'text-emerald-ok' : 'text-coral-err') : 'text-ink'}>
                        {picked ? `${picked}) ${q.options[OPTION_KEYS.indexOf(picked)]}` : 'Not attempted'}
                      </strong>
                    </p>
                    <p className="text-ink-muted">
                      Correct answer:{' '}
                      <strong className="text-emerald-ok">
                        {q.correctOption}) {q.options[OPTION_KEYS.indexOf(q.correctOption)]}
                      </strong>
                    </p>
                  </div>
                  <p className="mt-2.5 rounded-xl border border-[#d4af61]/40 bg-[#faf2e3] dark:bg-[#1e1b15] p-3 text-xs leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Submit Mock Exam"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
            onClick={() => setConfirmSubmitOpen(false)}
            aria-hidden="true"
          />
          <div className="modal-pop relative z-10 w-full max-w-sm rounded-2xl border border-rule bg-sheet p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-[#641c32] dark:text-[#f4a4b8]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Submit Mock Exam?</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              You have answered <strong className="text-ink">{answeredCount}</strong> of{' '}
              <strong className="text-ink">{questions.length}</strong> questions
              {flaggedCount > 0 ? ` (${flaggedCount} flagged for review)` : ''}.
              {questions.length - answeredCount > 0
                ? ' Unanswered questions receive 0 marks.'
                : ''}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="min-h-[38px] rounded-xl border border-rule bg-paper px-4 text-xs font-medium text-ink cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                onClick={() => finalizeExam(false)}
                className="min-h-[38px] rounded-xl bg-[#641c32] px-4 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                Submit Now
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

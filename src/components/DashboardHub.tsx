import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Flame,
  Layers,
  GitFork,
  Activity,
  Camera,
  Library,
  Sparkles,
  ArrowRight,
  Feather,
  Landmark,
  TrendingUp,
  FlaskConical,
  Timer,
  CalendarDays,
  BookMarked,
  Image as ImageIcon,
} from 'lucide-react';
import { AppView, StudySet, StudyTelemetry, StudyToolTab } from '../types/study';
import {
  computeSetMasteryPercent,
  computeStudyStreak,
} from '../lib/storage';
import { formatSubjectLabel } from '../data/samples';

interface DashboardHubProps {
  savedSets: StudySet[];
  activeSet: StudySet | null;
  telemetry: StudyTelemetry;
  onResumeSet: (set: StudySet, tab?: StudyToolTab) => void;
  onOpenQuickTool?: (tab: 'story' | 'flashcards' | 'mindmap') => void;
  onNavigateView: (view: AppView) => void;
  onOpenScanner: () => void;
  onCompleteDailyChallenge: () => void;
  onOpenAssistant: () => void;
  onOpenLiterature: () => void;
  onOpenReactions?: () => void;
  onOpenReference?: () => void;
  onOpenDiagrams?: () => void;
  highlightSubjectsSignal?: number;
  onSubjectsHighlightDone?: () => void;
}

export function DashboardHub({
  savedSets,
  activeSet,
  telemetry,
  onResumeSet,
  onOpenQuickTool,
  onNavigateView,
  onOpenScanner,
  onCompleteDailyChallenge,
  onOpenAssistant,
  onOpenLiterature,
  onOpenReactions,
  onOpenReference,
  onOpenDiagrams,
  highlightSubjectsSignal = 0,
  onSubjectsHighlightDone,
}: DashboardHubProps) {
  const subjectsRef = useRef<HTMLDivElement | null>(null);
  const [isBlinkingSubjects, setIsBlinkingSubjects] = useState(false);

  useEffect(() => {
    if (!highlightSubjectsSignal) return;
    const scrollTimer = window.setTimeout(() => {
      subjectsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    setIsBlinkingSubjects(false);
    const startTimer = window.setTimeout(() => {
      setIsBlinkingSubjects(true);
    }, 220);
    const endTimer = window.setTimeout(() => {
      setIsBlinkingSubjects(false);
      onSubjectsHighlightDone?.();
    }, 1450);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
    };
  }, [highlightSubjectsSignal, onSubjectsHighlightDone]);

  const streak = computeStudyStreak(telemetry.activeDates);

  const continueSet = activeSet || savedSets[0] || null;
  const recentSets = savedSets.slice(0, 4);

  const totalQuizAttempts = savedSets.reduce((sum, s) => sum + (s.quizAttempts?.length || 0), 0);
  const totalFlashcardsReviewed = savedSets.reduce(
    (sum, s) => sum + (s.flashcards?.filter((c) => c.reviews > 0).length || 0),
    0
  );

  const quickTools = [
    {
      label: 'Ask Lumen',
      desc: 'Chat & math help',
      icon: Sparkles,
      color: 'text-[#641c32] dark:text-[#f4a4b8]',
      action: onOpenAssistant,
    },
    {
      label: 'Story Mode',
      desc: continueSet ? 'Open 60s narrative' : 'Create & watch story',
      icon: Sparkles,
      color: 'text-[#9c7426] dark:text-[#f0c96e]',
      action: () =>
        onOpenQuickTool
          ? onOpenQuickTool('story')
          : continueSet
            ? onResumeSet(continueSet, 'story')
            : onNavigateView('studio'),
    },
    {
      label: 'Flashcards',
      desc: continueSet ? 'Open 3D active recall' : 'Create & flip cards',
      icon: Layers,
      color: 'text-[#9c7426] dark:text-[#f0c96e]',
      action: () =>
        onOpenQuickTool
          ? onOpenQuickTool('flashcards')
          : continueSet
            ? onResumeSet(continueSet, 'flashcards')
            : onNavigateView('studio'),
    },
    {
      label: 'Mind Map',
      desc: continueSet ? 'Open concept web' : 'Create & explore map',
      icon: GitFork,
      color: 'text-[#202b43] dark:text-[#f3f0e8]',
      action: () =>
        onOpenQuickTool
          ? onOpenQuickTool('mindmap')
          : continueSet
            ? onResumeSet(continueSet, 'mindmap')
            : onNavigateView('studio'),
    },
    {
      label: 'Chemical Reactions',
      desc: 'Balance & check lab reactions',
      icon: FlaskConical,
      color: 'text-[#059669]',
      action: () => (onOpenReactions ? onOpenReactions() : onNavigateView('visuals')),
    },
    {
      label: 'My Progress',
      desc: 'Mastery & weak areas',
      icon: Activity,
      color: 'text-[#641c32] dark:text-[#f4a4b8]',
      action: () => onNavigateView('weakness'),
    },
    {
      label: 'Smart Scanner',
      desc: 'OCR & math',
      icon: Camera,
      color: 'text-[#202b43] dark:text-[#f3f0e8]',
      action: onOpenScanner,
    },
    {
      label: 'Bookshelf',
      desc: `${savedSets.length} saved`,
      icon: Library,
      color: 'text-[#9c7426] dark:text-[#f0c96e]',
      action: () => onNavigateView('library'),
    },
    {
      label: 'Mock Exam',
      desc: 'Timed test & analysis',
      icon: Timer,
      color: 'text-[#641c32] dark:text-[#f4a4b8]',
      action: () => onNavigateView('exam'),
    },
    {
      label: 'Exam Planner',
      desc: 'Countdowns & checklist',
      icon: CalendarDays,
      color: 'text-[#9c7426] dark:text-[#f0c96e]',
      action: () => onNavigateView('planner'),
    },
    {
      label: 'Periodic & Formulas',
      desc: '118 elements & sheets',
      icon: BookMarked,
      color: 'text-[#202b43] dark:text-[#f3f0e8]',
      action: () => (onOpenReference ? onOpenReference() : onNavigateView('visuals')),
    },
    {
      label: 'Textbook Diagrams',
      desc: '20 labeled diagrams',
      icon: ImageIcon,
      color: 'text-[#641c32] dark:text-[#f4a4b8]',
      action: () => (onOpenDiagrams ? onOpenDiagrams() : onNavigateView('visuals')),
    },
  ];

  const subjectDesks = [
    {
      label: 'Literature & Grammar',
      desc: 'Poetry, prose, grammar exercises & writing',
      icon: Feather,
      color: 'text-[#641c32] dark:text-[#f4a4b8]',
      action: () => onOpenLiterature(),
    },
    {
      label: 'History & Geography',
      desc: 'Timelines, causes, comparisons & climographs',
      icon: Landmark,
      color: 'text-[#9c7426] dark:text-[#f0c96e]',
      action: () => onNavigateView('humanities'),
    },
    {
      label: 'Commerce & Economics',
      desc: 'Journal entries, accounting ratios & demand curves',
      icon: TrendingUp,
      color: 'text-[#202b43] dark:text-[#f3f0e8]',
      action: () => onNavigateView('commerce'),
    },
  ];

  return (
    <section className="stagger-rise mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
      {/* Premium Academic Welcome Banner */}
      <div className="overflow-hidden rounded-2xl border border-[#d4af61]/50 bg-gradient-to-br from-[#641c32] via-[#511528] to-[#202b43] p-6 text-[#f5ebd7] shadow-[0_18px_46px_-22px_rgba(32,43,67,0.52)] sm:p-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="text-xs font-medium tracking-[0.2em] text-[#d4af61] uppercase">
              Lumen Academic Dashboard
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#f5ebd7] sm:text-4xl">
              {continueSet
                ? `Continue studying ${continueSet.topic || formatSubjectLabel(continueSet.subject)}`
                : 'Your Personal Study Desk'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#f5ebd7]/80">
              {continueSet
                ? 'Resume your summary, educational rap, 60-second story, flashcards, mind map, or Ask Lumen right where you left off.'
                : 'Paste a paragraph, record your voice, upload a PDF, or scan pages with the smart camera to build your first complete study kit.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {continueSet ? (
                <button
                  type="button"
                  onClick={() => onResumeSet(continueSet, 'overview')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d4af61] px-5 py-2 text-xs font-bold text-[#202b43] transition-colors hover:bg-[#e1c074] cursor-pointer"
                >
                  <span>Resume Studying</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateView('studio')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d4af61] px-5 py-2 text-xs font-bold text-[#202b43] transition-colors hover:bg-[#e1c074] cursor-pointer"
                >
                  <span>Open Study Studio</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenScanner}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#d4af61]/55 bg-[#f5ebd7]/10 px-4 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                <span>Scan Textbook Pages</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            <button
              type="button"
              onClick={() => onNavigateView('weakness')}
              aria-label="Open My Progress to view study streak"
              className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-4 text-left backdrop-blur-xs transition-colors hover:border-[#d4af61]/70 hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs text-[#d4af61]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span>Streak</span>
              </div>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {streak} {streak === 1 ? 'day' : 'days'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('library')}
              aria-label="Open Study Notes library"
              className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-4 text-left backdrop-blur-xs transition-colors hover:border-[#d4af61]/70 hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs text-[#d4af61]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Saved Sets</span>
              </div>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {savedSets.length}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('weakness')}
              aria-label="Open My Progress to view quizzes taken"
              className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-4 text-left backdrop-blur-xs transition-colors hover:border-[#d4af61]/70 hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
            >
              <p className="text-xs text-[#d4af61]">Quizzes Taken</p>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {totalQuizAttempts}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('weakness')}
              aria-label="Open My Progress to view cards reviewed"
              className="rounded-xl border border-[#d4af61]/30 bg-[#f5ebd7]/10 p-4 text-left backdrop-blur-xs transition-colors hover:border-[#d4af61]/70 hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
            >
              <p className="text-xs text-[#d4af61]">Cards Reviewed</p>
              <p className="font-mono mt-1 text-2xl font-bold text-[#f5ebd7] tabular-nums">
                {totalFlashcardsReviewed}
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Quick-Access Tools */}
      <div>
        <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Quick-Access Study Tools</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                onClick={tool.action}
                className="group flex flex-col items-start rounded-xl border border-rule bg-sheet p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#d4af61] hover:shadow-md cursor-pointer"
              >
                <Icon className={`h-5 w-5 ${tool.color}`} aria-hidden="true" />
                <span className="mt-2.5 text-xs font-bold text-[#202b43] dark:text-[#f3f0e8] group-hover:text-[#641c32]">
                  {tool.label}
                </span>
                <span className="mt-0.5 text-[11px] text-ink-muted">{tool.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Separated Subject Desks section with single-blink arrival highlight */}
      <div
        id="subject-desks-section"
        ref={subjectsRef}
        className={`scroll-mt-24 border-t border-rule pt-6 rounded-2xl transition-colors ${
          isBlinkingSubjects ? 'subject-desk-blink px-3 pb-3 -mx-3' : ''
        }`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[#641c32] dark:text-[#f4a4b8] uppercase">
              Dedicated Subject Workspaces
            </p>
            <h2 className="font-display mt-0.5 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Subject Desks
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Each desk includes its own tools, presets, and subject barriers.
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {subjectDesks.map((desk) => {
            const Icon = desk.icon;
            return (
              <button
                key={desk.label}
                type="button"
                onClick={desk.action}
                className="group flex flex-col justify-between rounded-xl border border-[#d4af61]/55 bg-sheet p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#641c32] dark:hover:border-[#e68ea6] hover:shadow-md cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Icon className={`h-5 w-5 ${desk.color}`} aria-hidden="true" />
                    <span className="text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] opacity-80 group-hover:opacity-100">
                      Open →
                    </span>
                  </div>
                  <h3 className="font-display mt-3 text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] group-hover:text-[#641c32]">
                    {desk.label}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{desk.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Direct link to merged My Progress & Weakness Analysis */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d4af61]/45 bg-[#f5ebd7]/50 dark:bg-[#231f17]/50 p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Mastery, Heatmap &amp; Drills</p>
          <p className="font-display mt-0.5 text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Track your progress and weak areas in My Progress
          </p>
          <p className="mt-0.5 text-xs text-[#202b43]/75 dark:text-[#d5dbe7]">
            View your chapter mastery ring, daily challenge, quiz accuracy trend, and targeted
            revision plans.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateView('weakness')}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#481224] cursor-pointer"
        >
          <span>Open My Progress</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Recent Textbooks */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Recent Textbooks</h2>
          {savedSets.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateView('library')}
              className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
            >
              Open Full Bookshelf →
            </button>
          )}
        </div>

        {recentSets.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-rule bg-sheet/60 p-8 text-center">
            <p className="text-sm font-medium text-ink">No saved study materials yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Every study set you generate automatically joins your digital bookshelf.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentSets.map((set) => {
              const mastery = computeSetMasteryPercent(set);
              return (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => onResumeSet(set, 'overview')}
                  className="flex flex-col justify-between rounded-xl border border-rule bg-sheet p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#d4af61] hover:shadow-md cursor-pointer"
                >
                  <div>
                    <p className="text-[11px] font-medium text-[#641c32] dark:text-[#f4a4b8]">
                      {formatSubjectLabel(set.subject)}
                    </p>
                    <p className="font-display mt-1 line-clamp-2 text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                      {set.topic || set.rapLines[0]}
                    </p>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>Progress</span>
                      <span className="font-mono font-semibold tabular-nums">{mastery}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#f5ebd7] dark:bg-[#231f17]">
                      <div
                        className="h-full rounded-full bg-[#641c32]"
                        style={{ width: `${mastery}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Cloud,
  Pencil,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { StudySet, StudyToolTab } from '../types/study';
import { formatSubjectLabel } from '../data/samples';
import { getTodayIsoDate } from '../lib/storage';
import { playAudioCue, useAudioSettings } from '../lib/audioCues';

const PLANNER_STORAGE_KEY = 'lumen_exam_planner_v1';

interface ExamEntry {
  id: string;
  title: string;
  subject: string;
  examDate: string; // YYYY-MM-DD
  dailyHours: number;
}

interface PlannerStore {
  exams: ExamEntry[];
  completedDate: string;
  completedTaskIds: string[];
  focusDate?: string;
  focusSessionsToday?: number;
  chimeEnabled?: boolean;
}

function loadPlannerStore(): PlannerStore {
  try {
    const raw = window.localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) {
      return {
        exams: [],
        completedDate: getTodayIsoDate(),
        completedTaskIds: [],
        focusDate: getTodayIsoDate(),
        focusSessionsToday: 0,
        chimeEnabled: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlannerStore>;
    const today = getTodayIsoDate();
    return {
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      completedDate: today,
      completedTaskIds:
        parsed.completedDate === today && Array.isArray(parsed.completedTaskIds)
          ? parsed.completedTaskIds
          : [],
      focusDate: today,
      focusSessionsToday:
        parsed.focusDate === today && typeof parsed.focusSessionsToday === 'number'
          ? parsed.focusSessionsToday
          : 0,
      chimeEnabled: parsed.chimeEnabled !== false,
    };
  } catch {
    return {
      exams: [],
      completedDate: getTodayIsoDate(),
      completedTaskIds: [],
      focusDate: getTodayIsoDate(),
      focusSessionsToday: 0,
      chimeEnabled: true,
    };
  }
}

function getLocalDatePlusDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function daysUntil(dateIso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

interface ChecklistTask {
  id: string;
  label: string;
  reason: string;
  priority: 'high' | 'medium' | 'normal';
  setId?: string;
  tab?: StudyToolTab;
  actionType: 'set' | 'exam' | 'reference';
}

interface ExamPlannerViewProps {
  savedSets: StudySet[];
  cloudSynced?: boolean;
  cloudPlannerJson?: string | null;
  onCloudPlannerSave?: (json: string) => void;
  onOpenSet: (set: StudySet, tab?: StudyToolTab) => void;
  onStartMockExam: () => void;
  onOpenReference: () => void;
  onOpenAudioSettings?: () => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

export function ExamPlannerView({
  savedSets,
  cloudSynced = false,
  cloudPlannerJson = null,
  onCloudPlannerSave,
  onOpenSet,
  onStartMockExam,
  onOpenReference,
  onOpenAudioSettings,
  onNotify,
}: ExamPlannerViewProps) {
  const [audioSettings, updateAudioSettings] = useAudioSettings();
  const [store, setStore] = useState<PlannerStore>(() => loadPlannerStore());
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState(() => getLocalDatePlusDays(14));
  const [dailyHours, setDailyHours] = useState(2);

  // Built-in Pomodoro / Focus Timer
  const [timerPreset, setTimerPreset] = useState<'25/5' | '50/10'>('25/5');
  const [timerPhase, setTimerPhase] = useState<'focus' | 'break'>('focus');
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(25 * 60);

  const hydratedCloudRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const skipNextCloudPushRef = useRef(false);

  useEffect(() => {
    if (!timerRunning) return;
    if (timerSecondsLeft <= 0) {
      setTimerRunning(false);
      if (timerPhase === 'focus') {
        playAudioCue('pomodoro_focus_done');
        const today = getTodayIsoDate();
        setStore((prev) => ({
          ...prev,
          focusDate: today,
          focusSessionsToday: (prev.focusDate === today ? prev.focusSessionsToday || 0 : 0) + 1,
        }));
        const breakMin = timerPreset === '50/10' ? 10 : 5;
        setTimerPhase('break');
        setTimerSecondsLeft(breakMin * 60);
        onNotify?.('ok', `Focus block complete! Take a ${breakMin}-minute break.`);
      } else {
        playAudioCue('pomodoro_break_done');
        const focusMin = timerPreset === '50/10' ? 50 : 25;
        setTimerPhase('focus');
        setTimerSecondsLeft(focusMin * 60);
        onNotify?.('ok', 'Break finished — ready for your next focus session!');
      }
      return;
    }
    const id = window.setTimeout(() => {
      setTimerSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [timerRunning, timerSecondsLeft, timerPhase, timerPreset, onNotify]);

  const isChimeActive = audioSettings.pomodoroEnabled && !audioSettings.masterMuted;

  const toggleChime = () => {
    const next = !isChimeActive;
    updateAudioSettings(
      next
        ? { masterMuted: false, pomodoroEnabled: true }
        : { pomodoroEnabled: false }
    );
    setStore((prev) => ({ ...prev, chimeEnabled: next }));
    if (next) {
      playAudioCue('pomodoro_break_done', {
        force: true,
        settings: { ...audioSettings, masterMuted: false, pomodoroEnabled: true },
      });
    }
    onNotify?.('ok', next ? 'Pomodoro chime enabled.' : 'Pomodoro chime muted.');
  };

  const applyTimerPreset = (preset: '25/5' | '50/10') => {
    setTimerRunning(false);
    setTimerPreset(preset);
    setTimerPhase('focus');
    setTimerSecondsLeft(preset === '50/10' ? 50 * 60 : 25 * 60);
  };

  const resetFocusTimer = () => {
    setTimerRunning(false);
    setTimerSecondsLeft(
      timerPhase === 'focus'
        ? timerPreset === '50/10'
          ? 50 * 60
          : 25 * 60
        : timerPreset === '50/10'
          ? 10 * 60
          : 5 * 60
    );
  };

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const todayFocusSessions =
    store.focusDate === getTodayIsoDate() ? store.focusSessionsToday || 0 : 0;

  // Merge cloud planner once per snapshot (union exams by id; keep completed tasks for today)
  useEffect(() => {
    if (cloudPlannerJson === null || cloudPlannerJson === hydratedCloudRef.current) return;
    hydratedCloudRef.current = cloudPlannerJson;
    try {
      const parsed = JSON.parse(cloudPlannerJson) as Partial<PlannerStore>;
      if (!parsed || typeof parsed !== 'object') return;
      const today = getTodayIsoDate();
      setStore((prev) => {
        const examMap = new Map<string, ExamEntry>();
        prev.exams.forEach((e) => examMap.set(e.id, e));
        if (Array.isArray(parsed.exams)) {
          parsed.exams.forEach((e) => {
            if (e && typeof e.id === 'string' && typeof e.title === 'string' && typeof e.examDate === 'string') {
              examMap.set(e.id, {
                id: e.id,
                title: e.title,
                subject: typeof e.subject === 'string' ? e.subject : 'General Studies',
                examDate: e.examDate,
                dailyHours: Number(e.dailyHours) || 1,
              });
            }
          });
        }
        const mergedCompleted = Array.from(
          new Set([
            ...(prev.completedDate === today ? prev.completedTaskIds : []),
            ...(parsed.completedDate === today && Array.isArray(parsed.completedTaskIds)
              ? parsed.completedTaskIds
              : []),
          ])
        );
        skipNextCloudPushRef.current = true;
        const mergedFocus = Math.max(
          prev.focusDate === today ? prev.focusSessionsToday || 0 : 0,
          parsed.focusDate === today && typeof parsed.focusSessionsToday === 'number'
            ? parsed.focusSessionsToday
            : 0
        );
        return {
          exams: Array.from(examMap.values()),
          completedDate: today,
          completedTaskIds: mergedCompleted,
          focusDate: today,
          focusSessionsToday: mergedFocus,
          chimeEnabled: typeof parsed.chimeEnabled === 'boolean' ? parsed.chimeEnabled : prev.chimeEnabled !== false,
        };
      });
    } catch {
      // Ignore malformed cloud JSON
    }
  }, [cloudPlannerJson]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota
    }
    if (!cloudSynced || !onCloudPlannerSave) return;
    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return;
    }
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
    }
    cloudSaveTimerRef.current = window.setTimeout(() => {
      const payload = JSON.stringify(store);
      if (payload.length <= 9800) {
        hydratedCloudRef.current = payload;
        onCloudPlannerSave(payload);
      }
    }, 900);
    return () => {
      if (cloudSaveTimerRef.current !== null) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [store, cloudSynced, onCloudPlannerSave]);

  const sortedExams = useMemo(
    () => [...store.exams].sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [store.exams]
  );

  // Auto-generate daily smart checklist from weak quiz concepts & due flashcards
  const dailyChecklist = useMemo<ChecklistTask[]>(() => {
    const tasks: ChecklistTask[] = [];
    const now = Date.now();

    // 1. Weak topics from quiz attempts
    const conceptMisses = new Map<string, { set: StudySet; misses: number; concept: string }>();
    savedSets.forEach((set) => {
      (set.quizAttempts || []).forEach((attempt) => {
        attempt.results.forEach((r) => {
          if (!r.isCorrect) {
            const key = `${set.id}::${r.concept}`;
            const cur = conceptMisses.get(key) || { set, misses: 0, concept: r.concept };
            cur.misses += 1;
            conceptMisses.set(key, cur);
          }
        });
      });
    });
    Array.from(conceptMisses.values())
      .sort((a, b) => b.misses - a.misses)
      .slice(0, 3)
      .forEach((entry) => {
        tasks.push({
          id: `weak-${entry.set.id}-${entry.concept}`,
          label: `Revise weak concept: ${entry.concept}`,
          reason: `Missed ${entry.misses} time${entry.misses > 1 ? 's' : ''} in ${entry.set.topic || formatSubjectLabel(entry.set.subject)}`,
          priority: 'high',
          setId: entry.set.id,
          tab: 'weakness',
          actionType: 'set',
        });
      });

    // 2. Due SM-2 flashcards
    savedSets.forEach((set) => {
      const dueCount = (set.flashcards || []).filter((c) => {
        const dueMs = new Date(c.dueAt).getTime();
        return Number.isNaN(dueMs) || dueMs <= now;
      }).length;
      if (dueCount > 0 && tasks.length < 6) {
        tasks.push({
          id: `fc-${set.id}`,
          label: `Review ${dueCount} due flashcard${dueCount > 1 ? 's' : ''} (${set.topic || formatSubjectLabel(set.subject)})`,
          reason: 'Scheduled by spaced repetition for today',
          priority: 'medium',
          setId: set.id,
          tab: 'flashcards',
          actionType: 'set',
        });
      }
    });

    // 3. Nearest upcoming exam prep task
    const upcoming = sortedExams.find((e) => daysUntil(e.examDate) >= 0);
    if (upcoming) {
      const d = daysUntil(upcoming.examDate);
      tasks.push({
        id: `exam-prep-${upcoming.id}`,
        label: `Complete ${upcoming.dailyHours}h focus block for ${upcoming.title}`,
        reason: d === 0 ? 'Exam is today!' : `${d} day${d === 1 ? '' : 's'} remaining · ${upcoming.subject}`,
        priority: d <= 5 ? 'high' : 'normal',
        actionType: 'exam',
      });
    }

    // 4. Always add practical fallback tasks if list is short
    tasks.push({
      id: 'daily-mock',
      label: 'Take a quick 10-minute Mock Exam',
      reason: 'Builds speed and exam confidence across chapters',
      priority: 'normal',
      actionType: 'exam',
    });
    tasks.push({
      id: 'daily-formulas',
      label: 'Skim Periodic Table & Formula Cheat Sheet',
      reason: '5-minute recall refresher before closing your desk',
      priority: 'normal',
      actionType: 'reference',
    });

    return tasks;
  }, [savedSets, sortedExams]);

  const completedCount = dailyChecklist.filter((t) => store.completedTaskIds.includes(t.id)).length;
  const progressPct =
    dailyChecklist.length > 0 ? Math.round((completedCount / dailyChecklist.length) * 100) : 0;

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setSubject('');
    setExamDate(getLocalDatePlusDays(14));
    setDailyHours(2);
    setIsFormOpen(true);
  };

  const openEditForm = (entry: ExamEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setSubject(entry.subject);
    setExamDate(entry.examDate);
    setDailyHours(entry.dailyHours);
    setIsFormOpen(true);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !examDate) return;
    const nextEntry: ExamEntry = {
      id: editingId || `exam-${Date.now()}`,
      title: title.trim(),
      subject: subject.trim() || 'General Studies',
      examDate,
      dailyHours: Math.max(0.5, Math.min(12, Number(dailyHours) || 1)),
    };
    setStore((prev) => ({
      ...prev,
      exams: editingId
        ? prev.exams.map((x) => (x.id === editingId ? nextEntry : x))
        : [...prev.exams, nextEntry],
    }));
    setIsFormOpen(false);
    onNotify?.('ok', editingId ? 'Updated exam date.' : 'Added exam to your countdown planner.');
  };

  const handleDeleteExam = (id: string) => {
    setStore((prev) => ({
      ...prev,
      exams: prev.exams.filter((x) => x.id !== id),
    }));
    onNotify?.('ok', 'Removed exam countdown.');
  };

  const handleToggleTask = (taskId: string) => {
    const today = getTodayIsoDate();
    setStore((prev) => {
      const baseIds = prev.completedDate === today ? prev.completedTaskIds : [];
      const nextIds = baseIds.includes(taskId)
        ? baseIds.filter((id) => id !== taskId)
        : [...baseIds, taskId];
      return {
        ...prev,
        completedDate: today,
        completedTaskIds: nextIds,
      };
    });
  };

  return (
    <section className="stagger-rise mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-16 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
            <span>Schedule &amp; Daily Focus</span>
            {cloudSynced && (
              <span className="inline-flex items-center gap-1 font-normal normal-case text-emerald-ok">
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Synced</span>
              </span>
            )}
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-3xl">
            Exam Countdown &amp; Revision Planner
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Track upcoming exam dates and follow an auto-generated daily checklist driven by your weak quiz concepts and due flashcards.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="btn-glow inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
        >
          <Plus className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
          <span>Add Exam Date</span>
        </button>
      </div>

      {/* Exam Countdowns */}
      <div>
        <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Upcoming Exams</h2>
        {sortedExams.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-rule bg-sheet/65 p-8 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-ink-muted/60" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">No exams scheduled yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Add your finals, midterms, or board exam dates to see live countdowns and daily hour targets.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedExams.map((entry) => {
              const days = daysUntil(entry.examDate);
              const urgent = days >= 0 && days <= 5;
              const soon = days > 5 && days <= 14;
              const past = days < 0;
              return (
                <article
                  key={entry.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${
                    urgent
                      ? 'border-coral-err/45 bg-coral-soft/45'
                      : soon
                        ? 'border-[#d4af61]/70 bg-[#faf2e3] dark:bg-[#1e1b15]'
                        : 'border-rule bg-sheet'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-bold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
                        {entry.subject}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(entry)}
                          aria-label={`Edit ${entry.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-black/5 hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExam(entry.id)}
                          aria-label={`Delete ${entry.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-coral-soft hover:text-coral-err cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <h3 className="font-display mt-1 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">{entry.title}</h3>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Target: {entry.dailyHours} hr/day · {entry.examDate}</span>
                    </p>
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-rule/60 pt-3">
                    <div>
                      <p
                        className={`font-mono text-2xl font-bold tabular-nums ${
                          past ? 'text-ink-muted' : urgent ? 'text-coral-err' : 'text-[#641c32] dark:text-[#f4a4b8]'
                        }`}
                      >
                        {past ? 'Done' : days === 0 ? 'Today!' : `${days}d`}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {past ? 'Exam date passed' : days === 0 ? 'Best of luck!' : 'days left'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onStartMockExam}
                      className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
                    >
                      Practice Test →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Built-in Pomodoro Focus Timer */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d4af61]/55 bg-gradient-to-r from-[#faf2e3] dark:from-[#1e1b15] to-[#fffdf9] p-5 shadow-xs">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-16 min-w-[104px] items-center justify-center rounded-2xl px-3 font-mono text-2xl font-bold tabular-nums shadow-xs ${
              timerPhase === 'focus'
                ? 'bg-[#641c32] text-[#f5ebd7]'
                : 'bg-emerald-ok text-white'
            }`}
          >
            {formatClock(timerSecondsLeft)}
          </div>
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {timerPhase === 'focus' ? 'Focus Session' : 'Recharge Break'} · {timerPreset}
              </span>
            </p>
            <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Study Pomodoro Timer
            </h2>
            <p className="text-xs text-ink-muted tabular-nums">
              {todayFocusSessions} focus {todayFocusSessions === 1 ? 'session' : 'sessions'} logged today (synced across devices)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['25/5', '50/10'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyTimerPreset(preset)}
              className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                timerPreset === preset
                  ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                  : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
              }`}
            >
              {preset}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTimerRunning((r) => !r)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-1.5 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
          >
            {timerRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{timerSecondsLeft === (timerPhase === 'focus' ? (timerPreset === '50/10' ? 3000 : 1500) : (timerPreset === '50/10' ? 600 : 300)) ? 'Start' : 'Resume'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={resetFocusTimer}
            aria-label="Reset focus timer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleChime}
            aria-label={isChimeActive ? 'Mute completion chime' : 'Enable completion chime'}
            aria-pressed={isChimeActive}
            title={isChimeActive ? 'Chime on' : 'Chime muted'}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              isChimeActive
                ? 'border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                : 'border-rule bg-sheet text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
            }`}
          >
            {isChimeActive ? (
              <>
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chime</span>
              </>
            ) : (
              <>
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muted</span>
              </>
            )}
          </button>
          {onOpenAudioSettings && (
            <button
              type="button"
              onClick={onOpenAudioSettings}
              aria-label="Customize audio settings"
              title="Audio settings"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Auto-generated Smart Daily Checklist */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule/80 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
              <span>Auto-Generated For Today</span>
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Smart Daily Revision Checklist
            </h2>
          </div>
          <div className="text-right">
            <p className="font-mono text-lg font-bold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
              {completedCount}/{dailyChecklist.length} ({progressPct}%)
            </p>
            <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-[#f5ebd7] dark:bg-[#231f17]">
              <div className="h-full rounded-full bg-[#641c32] transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        <ul className="mt-4 space-y-2.5">
          {dailyChecklist.map((task) => {
            const done = store.completedTaskIds.includes(task.id);
            const targetSet = task.setId ? savedSets.find((s) => s.id === task.setId) : undefined;
            return (
              <li
                key={task.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  done ? 'border-emerald-ok/30 bg-emerald-soft/35' : 'border-rule bg-paper/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleTask(task.id)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
                >
                  {done ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-ok" aria-hidden="true" />
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        done ? 'text-ink-muted line-through' : 'text-[#202b43] dark:text-[#f3f0e8]'
                      }`}
                    >
                      {task.label}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
                      {task.priority === 'high' && !done && (
                        <AlertCircle className="h-3 w-3 shrink-0 text-coral-err" aria-hidden="true" />
                      )}
                      <span>{task.reason}</span>
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (task.actionType === 'set' && targetSet) {
                      onOpenSet(targetSet, task.tab || 'overview');
                    } else if (task.actionType === 'reference') {
                      onOpenReference();
                    } else {
                      onStartMockExam();
                    }
                  }}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-rule bg-sheet px-3 py-1 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
                >
                  <BookOpen className="h-3 w-3" aria-hidden="true" />
                  <span>Open</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Add / Edit Exam Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Exam' : 'Add Exam'}
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
            onClick={() => setIsFormOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveExam}
            className="modal-pop relative z-10 w-full max-w-md space-y-4 rounded-2xl border border-rule bg-sheet p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {editingId ? 'Edit Exam Date' : 'Add Exam Date'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close form"
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Exam Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Physics Final Exam"
                className="mt-1 h-10 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Physics"
                  className="mt-1 h-10 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Daily Goal (hours)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="12"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Exam Date</label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="min-h-[38px] rounded-xl border border-rule bg-paper px-4 text-xs font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[#641c32] px-4 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Add Exam'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

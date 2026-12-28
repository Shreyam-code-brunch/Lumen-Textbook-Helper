import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  Bell,
  BellOff,
  ChevronDown,
  Clock,
  GripHorizontal,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react';
import { AnalogClockSetter } from './AnalogClockSetter';
import { DistractionReason, FocusAngryAlert } from './FocusAngryAlert';
import { playAudioCue, useAudioSettings } from '../lib/audioCues';

type PomodoroPhase = 'focus' | 'short_break' | 'long_break';
type CardViewMode = 'dial' | 'clock';

interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  autoStartNext: boolean;
  soundEnabled: boolean;
  strictFocusAlert: boolean;
  idleTimeoutSeconds: number;
}

interface PomodoroStats {
  date: string;
  completedFocusSessions: number;
  focusedMinutes: number;
}

interface DockPosition {
  x: number;
  y: number;
}

interface StoredPomodoroState {
  settings: PomodoroSettings;
  stats: PomodoroStats;
  cycleCount: number;
  taskLabel: string;
}

interface PomodoroWidgetProps {
  defaultTaskLabel?: string;
  onOpenAudioSettings?: () => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const STORAGE_KEY = 'lumen_pomodoro_v1';
const POS_STORAGE_KEY = 'lumen_pomodoro_pos_v1';
const DRAG_MARGIN = 12;

const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  autoStartNext: false,
  soundEnabled: true,
  strictFocusAlert: true,
  idleTimeoutSeconds: 60,
};

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function clampMinutes(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function clampPosition(x: number, y: number, elWidth: number, elHeight: number): DockPosition {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(DRAG_MARGIN, window.innerWidth - elWidth - DRAG_MARGIN);
  const maxY = Math.max(DRAG_MARGIN, window.innerHeight - elHeight - DRAG_MARGIN);
  return {
    x: Math.max(DRAG_MARGIN, Math.min(maxX, x)),
    y: Math.max(DRAG_MARGIN, Math.min(maxY, y)),
  };
}

function loadStoredState(): StoredPomodoroState {
  const today = getTodayKey();
  const fallback: StoredPomodoroState = {
    settings: DEFAULT_SETTINGS,
    stats: { date: today, completedFocusSessions: 0, focusedMinutes: 0 },
    cycleCount: 0,
    taskLabel: '',
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredPomodoroState>;
    const rawSettings = parsed.settings;
    const idleRaw = Number(rawSettings?.idleTimeoutSeconds);
    const settings: PomodoroSettings = {
      focusMinutes: clampMinutes(rawSettings?.focusMinutes ?? 25, 1, 720, 25),
      shortBreakMinutes: clampMinutes(rawSettings?.shortBreakMinutes ?? 5, 1, 120, 5),
      longBreakMinutes: clampMinutes(rawSettings?.longBreakMinutes ?? 15, 1, 180, 15),
      autoStartNext: Boolean(rawSettings?.autoStartNext),
      soundEnabled: rawSettings?.soundEnabled !== false,
      strictFocusAlert: rawSettings?.strictFocusAlert !== false,
      idleTimeoutSeconds: [15, 60, 120, 300].includes(idleRaw) ? idleRaw : 60,
    };
    const rawStats = parsed.stats;
    const stats: PomodoroStats =
      rawStats && rawStats.date === today
        ? {
            date: today,
            completedFocusSessions: Math.max(0, Number(rawStats.completedFocusSessions) || 0),
            focusedMinutes: Math.max(0, Number(rawStats.focusedMinutes) || 0),
          }
        : { date: today, completedFocusSessions: 0, focusedMinutes: 0 };
    return {
      settings,
      stats,
      cycleCount: Math.max(0, Math.min(3, Number(parsed.cycleCount) || 0)),
      taskLabel: typeof parsed.taskLabel === 'string' ? parsed.taskLabel.slice(0, 60) : '',
    };
  } catch {
    return fallback;
  }
}

function loadStoredPos(): DockPosition | null {
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DockPosition>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number' && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDurationBadge(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

function getPhaseDurationSeconds(phase: PomodoroPhase, settings: PomodoroSettings): number {
  if (phase === 'focus') return settings.focusMinutes * 60;
  if (phase === 'short_break') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

const PHASE_META: Record<
  PomodoroPhase,
  { label: string; short: string; ringColor: string; accentText: string; softBg: string }
> = {
  focus: {
    label: 'Focus Session',
    short: 'Focus',
    ringColor: '#641c32',
    accentText: 'text-[#641c32] dark:text-[#f4a4b8]',
    softBg: 'bg-[#f6eaee] dark:bg-[#2c1520]',
  },
  short_break: {
    label: 'Short Break',
    short: 'Short',
    ringColor: '#059669',
    accentText: 'text-emerald-ok',
    softBg: 'bg-emerald-soft',
  },
  long_break: {
    label: 'Long Break',
    short: 'Long',
    ringColor: '#202b43',
    accentText: 'text-[#202b43] dark:text-[#f3f0e8]',
    softBg: 'bg-[#eef1f7] dark:bg-[#1a2232]',
  },
};

export function PomodoroWidget({
  defaultTaskLabel = '',
  onOpenAudioSettings,
  onNotify,
}: PomodoroWidgetProps) {
  const [audioSettings, updateAudioSettings] = useAudioSettings();
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [cardView, setCardView] = useState<CardViewMode>('dial');

  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<PomodoroStats>(() => ({
    date: getTodayKey(),
    completedFocusSessions: 0,
    focusedMinutes: 0,
  }));
  const [cycleCount, setCycleCount] = useState(0);
  const [taskLabel, setTaskLabel] = useState('');

  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SETTINGS.focusMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);

  // Draggable dock position (null => default bottom-right corner)
  const [dockPos, setDockPos] = useState<DockPosition | null>(null);
  const [isDraggingDock, setIsDraggingDock] = useState(false);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    source: 'pill' | 'header';
  } | null>(null);
  const suppressClickRef = useRef(false);

  // Strict Focus Mode distraction alert state
  const [distractionReason, setDistractionReason] = useState<DistractionReason | null>(null);
  const [distractionCount, setDistractionCount] = useState(0);
  const lastActivityRef = useRef<number>(Date.now());
  const blurTimerRef = useRef<number | null>(null);
  const distractionOpenRef = useRef(false);

  const originalTitleRef = useRef<string | null>(null);
  const endTimeRef = useRef<number | null>(null);

  useEffect(() => {
    distractionOpenRef.current = distractionReason !== null;
  }, [distractionReason]);

  // Hydrate persisted settings, stats & position once on mount
  useEffect(() => {
    const stored = loadStoredState();
    setSettings(stored.settings);
    setStats(stored.stats);
    setCycleCount(stored.cycleCount);
    setTaskLabel(stored.taskLabel || defaultTaskLabel);
    setSecondsLeft(stored.settings.focusMinutes * 60);

    const savedPos = loadStoredPos();
    if (savedPos) {
      setDockPos(clampPosition(savedPos.x, savedPos.y, 132, 46));
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1280, h: 800 }
  );

  // Track viewport size reactively and keep moved pill clamped inside screen
  useLayoutEffect(() => {
    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const rect = pillRef.current?.getBoundingClientRect();
      const pw = rect?.width || 132;
      const ph = rect?.height || 46;
      setDockPos((prev) => {
        if (!prev) return prev;
        const clamped = clampPosition(prev.x, prev.y, pw, ph);
        return clamped.x === prev.x && clamped.y === prev.y ? prev : clamped;
      });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isOpen, secondsLeft >= 3600]);

  // Persist settings/stats
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: StoredPomodoroState = { settings, stats, cycleCount, taskLabel };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, settings, stats, cycleCount, taskLabel]);

  // Persist moved dock position
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (dockPos) {
        window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(dockPos));
      } else {
        window.localStorage.removeItem(POS_STORAGE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, dockPos]);

  // Update browser tab title softly while running
  useEffect(() => {
    if (originalTitleRef.current === null && typeof document !== 'undefined') {
      originalTitleRef.current = document.title;
    }
    if (distractionReason && distractionReason !== 'test') {
      document.title = `FOCUS!! — ${originalTitleRef.current || 'Textbook Helper'}`;
    } else if (isRunning) {
      document.title = `${formatClock(secondsLeft)} · ${PHASE_META[phase].short} — ${originalTitleRef.current || 'Textbook Helper'}`;
    } else if (originalTitleRef.current !== null) {
      document.title = originalTitleRef.current;
    }
    return () => {
      if (originalTitleRef.current !== null && typeof document !== 'undefined') {
        document.title = originalTitleRef.current;
      }
    };
  }, [isRunning, secondsLeft, phase, distractionReason]);

  const triggerDistraction = useCallback(
    (reason: DistractionReason) => {
      if (distractionOpenRef.current && reason !== 'test') return;
      distractionOpenRef.current = true;
      setDistractionReason(reason);
      if (reason !== 'test') {
        setDistractionCount((prev) => prev + 1);
      }
      playAudioCue('pomodoro_alert');
    },
    []
  );

  // Strict Focus Mode Distraction Detection (tab switch, window blur, idle timeout)
  useEffect(() => {
    if (!isRunning || phase !== 'focus' || !settings.strictFocusAlert) {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      return;
    }

    lastActivityRef.current = Date.now();

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerDistraction('tab_switch');
      }
    };

    const handleWindowBlur = () => {
      if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = window.setTimeout(() => {
        blurTimerRef.current = null;
        // Skip false trigger when user interacts inside an embedded preview iframe (e.g., Coding Lab)
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'IFRAME') return;
        if (!document.hasFocus()) {
          triggerDistraction(document.hidden ? 'tab_switch' : 'window_blur');
        }
      }, 350);
    };

    const handleWindowFocus = () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      markActive();
    };

    const activityEvents: (keyof WindowEventMap)[] = [
      'pointermove',
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    activityEvents.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    const idleCheck = window.setInterval(() => {
      if (distractionOpenRef.current) return;
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= settings.idleTimeoutSeconds * 1000) {
        triggerDistraction('idle');
      }
    }, 1000);

    return () => {
      activityEvents.forEach((evt) => window.removeEventListener(evt, markActive));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.clearInterval(idleCheck);
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };
  }, [isRunning, phase, settings.strictFocusAlert, settings.idleTimeoutSeconds, triggerDistraction]);

  const advancePhase = useCallback(
    (completedNaturally: boolean) => {
      let nextPhase: PomodoroPhase = 'focus';
      let nextCycle = cycleCount;

      if (phase === 'focus') {
        if (completedNaturally) {
          const today = getTodayKey();
          setStats((prev) => ({
            date: today,
            completedFocusSessions:
              prev.date === today ? prev.completedFocusSessions + 1 : 1,
            focusedMinutes:
              prev.date === today
                ? prev.focusedMinutes + settings.focusMinutes
                : settings.focusMinutes,
          }));
        }
        const nextCount = cycleCount + 1;
        if (nextCount >= 4) {
          nextPhase = 'long_break';
          nextCycle = 0;
        } else {
          nextPhase = 'short_break';
          nextCycle = nextCount;
        }
      } else {
        nextPhase = 'focus';
      }

      setCycleCount(nextCycle);
      setPhase(nextPhase);
      const nextDuration = getPhaseDurationSeconds(nextPhase, settings);
      setSecondsLeft(nextDuration);
      setDistractionReason(null);

      if (completedNaturally) {
        playAudioCue(phase === 'focus' ? 'pomodoro_focus_done' : 'pomodoro_break_done');
        onNotify?.(
          'ok',
          phase === 'focus'
            ? `Focus session complete! Time for a ${nextPhase === 'long_break' ? 'long' : 'short'} break.`
            : 'Break finished! Ready for your next focus session.'
        );
        if (settings.autoStartNext) {
          lastActivityRef.current = Date.now();
          endTimeRef.current = Date.now() + nextDuration * 1000;
          setIsRunning(true);
        } else {
          endTimeRef.current = null;
          setIsRunning(false);
        }
      } else {
        endTimeRef.current = null;
        setIsRunning(false);
      }
    },
    [cycleCount, onNotify, phase, settings]
  );

  // Accurate timestamp-based countdown so background tabs never drift
  useEffect(() => {
    if (!isRunning) {
      endTimeRef.current = null;
      return;
    }
    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
    }
    const tick = () => {
      if (endTimeRef.current === null) return;
      const remaining = Math.ceil((endTimeRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        setSecondsLeft(0);
        advancePhase(true);
      } else {
        setSecondsLeft(remaining);
      }
    };
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, advancePhase]);

  const handleToggleRun = () => {
    if (isRunning) {
      endTimeRef.current = null;
      setIsRunning(false);
    } else {
      const startSeconds = secondsLeft > 0 ? secondsLeft : getPhaseDurationSeconds(phase, settings);
      if (secondsLeft <= 0) setSecondsLeft(startSeconds);
      lastActivityRef.current = Date.now();
      endTimeRef.current = Date.now() + startSeconds * 1000;
      setIsRunning(true);
      setCardView('dial');
    }
  };

  const handleSwitchPhase = (target: PomodoroPhase) => {
    endTimeRef.current = null;
    setIsRunning(false);
    setPhase(target);
    setSecondsLeft(getPhaseDurationSeconds(target, settings));
    setDistractionReason(null);
  };

  const handleReset = () => {
    endTimeRef.current = null;
    setIsRunning(false);
    setSecondsLeft(getPhaseDurationSeconds(phase, settings));
    setDistractionCount(0);
    setDistractionReason(null);
  };

  const handleUpdateSetting = <K extends keyof PomodoroSettings>(
    key: K,
    value: PomodoroSettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    if (!isRunning) {
      if (key === 'focusMinutes' && phase === 'focus') {
        setSecondsLeft((value as number) * 60);
      } else if (key === 'shortBreakMinutes' && phase === 'short_break') {
        setSecondsLeft((value as number) * 60);
      } else if (key === 'longBreakMinutes' && phase === 'long_break') {
        setSecondsLeft((value as number) * 60);
      }
    }
  };

  const currentPhaseMinutes =
    phase === 'focus'
      ? settings.focusMinutes
      : phase === 'short_break'
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes;

  const handleClockChange = (mins: number) => {
    if (phase === 'focus') {
      handleUpdateSetting('focusMinutes', mins);
    } else if (phase === 'short_break') {
      handleUpdateSetting('shortBreakMinutes', clampMinutes(mins, 1, 120, 5));
    } else {
      handleUpdateSetting('longBreakMinutes', clampMinutes(mins, 1, 180, 15));
    }
  };

  // Drag handlers for moving the timer pill or header anywhere on screen
  const startDrag = (e: ReactPointerEvent<HTMLElement>, source: 'pill' | 'header') => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    suppressClickRef.current = false;
    const pillRect = pillRef.current?.getBoundingClientRect();
    const originX = dockPos ? dockPos.x : pillRect ? pillRect.left : window.innerWidth - 152;
    const originY = dockPos ? dockPos.y : pillRect ? pillRect.top : window.innerHeight - 66;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX,
      originY,
      moved: false,
      source,
    };
    setIsDraggingDock(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failures
    }
  };

  const moveDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < 6) return;
    state.moved = true;

    const pillRect = pillRef.current?.getBoundingClientRect();
    const w = pillRect?.width || 132;
    const h = pillRect?.height || 46;
    setDockPos(clampPosition(state.originX + dx, state.originY + dy, w, h));
  };

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    if (state.moved && state.source === 'pill') {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
    dragStateRef.current = null;
    setIsDraggingDock(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  const handlePillClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setIsOpen((prev) => !prev);
  };

  const handleResetPosition = () => {
    setDockPos(null);
    onNotify?.('ok', 'Timer snapped back to its default corner.');
  };

  const totalDuration = getPhaseDurationSeconds(phase, settings);
  const progress =
    totalDuration > 0 ? Math.max(0, Math.min(1, (totalDuration - secondsLeft) / totalDuration)) : 0;

  const meta = PHASE_META[phase];

  // Progress ring math
  const dialSize = 148;
  const dialStroke = 8;
  const dialRadius = (dialSize - dialStroke) / 2;
  const dialCircumference = 2 * Math.PI * dialRadius;
  const dialOffset = dialCircumference * (1 - progress);

  const miniSize = 22;
  const miniStroke = 2.5;
  const miniRadius = (miniSize - miniStroke) / 2;
  const miniCircumference = 2 * Math.PI * miniRadius;
  const miniOffset = miniCircumference * (1 - progress);

  // Determine smart quadrant alignment & max height so the expanded dialog never clips off-screen
  const vw = viewport.w;
  const vh = viewport.h;
  const pillApproxH = 44;
  const pillApproxW = pillRef.current?.getBoundingClientRect().width || 132;
  const spaceBelow = dockPos ? vh - (dockPos.y + pillApproxH) - 18 : 0;
  const spaceAbove = dockPos ? dockPos.y - 18 : vh - 80;
  const openBelow = dockPos ? spaceBelow > spaceAbove : false;
  const availableCardHeight = Math.max(260, Math.min(vh - 76, openBelow ? spaceBelow : spaceAbove));

  const cardWidth = Math.min(320, Math.max(260, vw - 24));
  const pillLeft = dockPos ? dockPos.x : vw < 640 ? 12 : vw - pillApproxW - 20;
  const minLeftOffset = 12 - pillLeft;
  const maxLeftOffset = vw - 12 - cardWidth - pillLeft;
  const preferredLeftOffset = pillLeft < vw * 0.5 ? 0 : pillApproxW - cardWidth;
  const cardLeftOffset = Math.max(minLeftOffset, Math.min(maxLeftOffset, preferredLeftOffset));

  return (
    <>
      {/* Giant Angry-Face Distraction Alert Modal */}
      {distractionReason && (
        <FocusAngryAlert
          reason={distractionReason}
          distractionCount={distractionCount}
          taskLabel={taskLabel}
          onDismiss={() => {
            setDistractionReason(null);
            lastActivityRef.current = Date.now();
          }}
          onPauseTimer={() => {
            setDistractionReason(null);
            endTimeRef.current = null;
            setIsRunning(false);
          }}
        />
      )}

      {/* Movable Floating Timer Anchor */}
      <div
        className={`no-print fixed z-40 select-none ${
          dockPos ? '' : 'left-3 bottom-3.5 sm:left-auto sm:right-5 sm:bottom-5'
        }`}
        style={dockPos ? { left: `${dockPos.x}px`, top: `${dockPos.y}px` } : undefined}
      >
        <div className="relative">
          {/* Expanded Study Timer Card (clamped smartly inside viewport) */}
          {isOpen && (
            <section
              role="dialog"
              aria-label="Study timer"
              style={{
                width: `${cardWidth}px`,
                maxHeight: `${availableCardHeight}px`,
                left: `${cardLeftOffset}px`,
              }}
              className={`modal-pop absolute flex flex-col overflow-hidden rounded-2xl border border-[#d4af61]/65 bg-sheet shadow-[0_22px_56px_-18px_rgba(32,43,67,0.5)] ${
                openBelow ? 'top-[calc(100%+10px)]' : 'bottom-[calc(100%+10px)]'
              }`}
            >
              {/* Draggable Card Header */}
              <div
                onPointerDown={(e) => startDrag(e, 'header')}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                title="Drag header to move timer anywhere"
                className={`flex items-center justify-between border-b border-rule bg-paper/95 px-3.5 py-2.5 touch-none ${
                  isDraggingDock ? 'cursor-grabbing' : 'cursor-grab'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <GripHorizontal className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  <Timer className={`h-4 w-4 ${meta.accentText}`} aria-hidden="true" />
                  <span className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                    Study Timer
                  </span>
                </div>
                <div
                  className="flex items-center gap-0.5"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {dockPos && (
                    <button
                      type="button"
                      onClick={handleResetPosition}
                      aria-label="Reset timer position"
                      title="Reset position to corner"
                      className="inline-flex h-7 items-center rounded-lg px-1.5 text-[10px] font-semibold text-ink-muted hover:bg-sheet hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                    >
                      Snap
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextEnabled = !(audioSettings.pomodoroEnabled && !audioSettings.masterMuted);
                      updateAudioSettings(
                        nextEnabled
                          ? { masterMuted: false, pomodoroEnabled: true }
                          : { pomodoroEnabled: false }
                      );
                      handleUpdateSetting('soundEnabled', nextEnabled);
                      if (nextEnabled) {
                        playAudioCue('pomodoro_break_done', {
                          force: true,
                          settings: { ...audioSettings, masterMuted: false, pomodoroEnabled: true },
                        });
                      }
                    }}
                    aria-label={
                      audioSettings.pomodoroEnabled && !audioSettings.masterMuted
                        ? 'Mute Pomodoro alerts'
                        : 'Unmute Pomodoro alerts'
                    }
                    title={
                      audioSettings.pomodoroEnabled && !audioSettings.masterMuted
                        ? 'Pomodoro sound on'
                        : 'Pomodoro sound muted'
                    }
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-sheet hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    {audioSettings.pomodoroEnabled && !audioSettings.masterMuted ? (
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  {onOpenAudioSettings && (
                    <button
                      type="button"
                      onClick={onOpenAudioSettings}
                      aria-label="Customize audio settings"
                      title="Audio settings"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-sheet hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSettings((prev) => !prev)}
                    aria-label="Timer settings"
                    aria-expanded={showSettings}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${
                      showSettings
                        ? 'bg-[#641c32] text-[#f5ebd7]'
                        : 'text-ink-muted hover:bg-sheet hover:text-[#641c32] dark:hover:text-[#f4a4b8]'
                    }`}
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Minimize study timer"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-sheet hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
                  >
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
                {/* Phase Switcher */}
                <div
                  role="tablist"
                  aria-label="Timer mode"
                  className="grid grid-cols-3 gap-1 rounded-xl border border-rule bg-paper p-1"
                >
                  {(['focus', 'short_break', 'long_break'] as PomodoroPhase[]).map((p) => {
                    const active = phase === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleSwitchPhase(p)}
                        className={`min-h-[30px] rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#641c32] text-[#f5ebd7]'
                            : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                        }`}
                      >
                        {p === 'focus' ? 'Focus' : p === 'short_break' ? 'Short' : 'Long'}
                      </button>
                    );
                  })}
                </div>

                {/* Settings Drawer */}
                {showSettings ? (
                  <div className="space-y-3 rounded-xl border border-rule bg-paper p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#202b43] dark:text-[#f3f0e8]">Focus Rules & Presets</span>
                      <button
                        type="button"
                        onClick={() => setShowSettings(false)}
                        aria-label="Close settings"
                        className="text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {[15, 25, 45, 60, 90, 120].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleUpdateSetting('focusMinutes', preset)}
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold cursor-pointer ${
                            settings.focusMinutes === preset
                              ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                              : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                          }`}
                        >
                          {formatDurationBadge(preset)}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2 border-t border-rule pt-2.5">
                      <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] cursor-pointer">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldAlert className="h-3.5 w-3.5 text-[#dc2626]" aria-hidden="true" />
                          <span>Strict Focus Angry Alert</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={settings.strictFocusAlert}
                          onChange={(e) => handleUpdateSetting('strictFocusAlert', e.target.checked)}
                          className="h-4 w-4 accent-[#641c32]"
                        />
                      </label>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                        <span>Idle trigger</span>
                        <div className="flex gap-1">
                          {[
                            { sec: 15, label: '15s' },
                            { sec: 60, label: '1m' },
                            { sec: 120, label: '2m' },
                            { sec: 300, label: '5m' },
                          ].map((opt) => (
                            <button
                              key={opt.sec}
                              type="button"
                              onClick={() => handleUpdateSetting('idleTimeoutSeconds', opt.sec)}
                              className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold cursor-pointer ${
                                settings.idleTimeoutSeconds === opt.sec
                                  ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                                  : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => triggerDistraction('test')}
                        className="w-full rounded-lg border border-[#dc2626]/35 bg-[#fef2f2] dark:bg-[#311418] px-2.5 py-1.5 text-[11px] font-bold text-[#b91c1c] dark:text-[#fca5a5] hover:bg-[#fee2e2] dark:hover:bg-[#4a1a1f] cursor-pointer"
                      >
                        Preview Angry Face Alert
                      </button>
                    </div>

                    <label className="flex items-center justify-between gap-2 border-t border-rule pt-2 text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8] cursor-pointer">
                      <span>Auto-start next session</span>
                      <input
                        type="checkbox"
                        checked={settings.autoStartNext}
                        onChange={(e) => handleUpdateSetting('autoStartNext', e.target.checked)}
                        className="h-4 w-4 accent-[#641c32]"
                      />
                    </label>
                  </div>
                ) : (
                  <>
                    {/* View Switcher: Countdown Dial vs 2-Hand Analog Clock */}
                    <div className="grid grid-cols-2 gap-1 rounded-lg border border-rule bg-paper/70 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setCardView('dial')}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-1 transition-colors cursor-pointer ${
                          cardView === 'dial'
                            ? 'bg-sheet text-[#202b43] dark:text-[#f3f0e8] shadow-xs'
                            : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                        }`}
                      >
                        <Timer className="h-3 w-3" aria-hidden="true" />
                        <span>Countdown</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardView('clock')}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-1 transition-colors cursor-pointer ${
                          cardView === 'clock'
                            ? 'bg-sheet text-[#641c32] dark:text-[#f4a4b8] shadow-xs'
                            : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                        }`}
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>2-Hand Clock</span>
                      </button>
                    </div>

                    {cardView === 'clock' ? (
                      <div className="py-1">
                        <AnalogClockSetter
                          totalMinutes={currentPhaseMinutes}
                          maxHours={phase === 'focus' ? 12 : phase === 'short_break' ? 2 : 3}
                          accentColor={meta.ringColor}
                          label={
                            isRunning
                              ? 'Changes apply to next session (pause to update now)'
                              : 'Drag the Hour or Minute hand to set time'
                          }
                          onChangeMinutes={handleClockChange}
                        />
                      </div>
                    ) : (
                      <>
                        {/* Circular Countdown Dial */}
                        <div className="flex flex-col items-center py-0.5">
                          <div
                            className="relative flex items-center justify-center"
                            style={{ width: dialSize, height: dialSize }}
                          >
                            <svg
                              width={dialSize}
                              height={dialSize}
                              viewBox={`0 0 ${dialSize} ${dialSize}`}
                              className="-rotate-90"
                              aria-hidden="true"
                            >
                              <circle
                                cx={dialSize / 2}
                                cy={dialSize / 2}
                                r={dialRadius}
                                fill="none"
                                stroke="#ede3d3"
                                strokeWidth={dialStroke}
                              />
                              <circle
                                cx={dialSize / 2}
                                cy={dialSize / 2}
                                r={dialRadius}
                                fill="none"
                                stroke={meta.ringColor}
                                strokeWidth={dialStroke}
                                strokeLinecap="round"
                                strokeDasharray={dialCircumference}
                                strokeDashoffset={dialOffset}
                                className="transition-[stroke-dashoffset] duration-300 ease-linear"
                              />
                            </svg>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                              <span
                                className={`text-[10px] font-semibold tracking-[0.14em] uppercase ${meta.accentText}`}
                              >
                                {meta.label}
                              </span>
                              <span
                                className={`font-mono mt-0.5 font-bold tracking-tight text-[#202b43] dark:text-[#f3f0e8] tabular-nums ${
                                  secondsLeft >= 3600 ? 'text-2xl' : 'text-3xl'
                                }`}
                              >
                                {formatClock(secondsLeft)}
                              </span>
                              <div
                                className="mt-1.5 flex items-center gap-1.5"
                                aria-label={`Cycle progress: ${cycleCount} of 4 focus sessions`}
                              >
                                {[0, 1, 2, 3].map((dot) => (
                                  <span
                                    key={dot}
                                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                                      dot < cycleCount ? 'bg-[#641c32]' : 'bg-[#e2d9ce]'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Strict Focus Status Pill */}
                        {phase === 'focus' && (
                          <div className="flex items-center justify-between rounded-xl border border-rule bg-paper/75 px-3 py-1.5 text-[11px]">
                            <label className="inline-flex items-center gap-1.5 font-semibold text-[#202b43] dark:text-[#f3f0e8] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={settings.strictFocusAlert}
                                onChange={(e) =>
                                  handleUpdateSetting('strictFocusAlert', e.target.checked)
                                }
                                className="h-3.5 w-3.5 accent-[#641c32]"
                              />
                              <span>Strict Focus Guard</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => triggerDistraction('test')}
                              className="font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
                            >
                              Test alert
                            </button>
                          </div>
                        )}

                        {/* Optional Current Study Task */}
                        <input
                          type="text"
                          value={taskLabel}
                          onChange={(e) => setTaskLabel(e.target.value.slice(0, 60))}
                          placeholder="What are you revising? (optional)"
                          aria-label="Current revision task"
                          className="w-full rounded-xl border border-rule bg-paper px-3 py-2 text-xs text-[#202b43] dark:text-[#f3f0e8] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet"
                        />
                      </>
                    )}
                  </>
                )}

                {/* Primary Controls */}
                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Reset timer"
                    title="Reset"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleRun}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#641c32] px-4 text-xs font-bold text-[#f5ebd7] shadow-xs hover:bg-[#481224] cursor-pointer"
                  >
                    {isRunning ? (
                      <>
                        <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>
                          {secondsLeft < totalDuration && secondsLeft > 0 ? 'Resume' : 'Start'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => advancePhase(false)}
                    aria-label="Skip to next phase"
                    title="Skip to next"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Today's Completed Totals */}
                <div className="flex items-center justify-between border-t border-rule pt-2.5 text-[11px] text-ink-muted">
                  <span>
                    Today · {stats.completedFocusSessions} done ({formatDurationBadge(stats.focusedMinutes)})
                  </span>
                  {distractionCount > 0 && (
                    <span className="font-mono font-bold text-[#dc2626] tabular-nums">
                      {distractionCount} alert{distractionCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Movable Floating Timer Pill */}
          <button
            ref={pillRef}
            type="button"
            onPointerDown={(e) => startDrag(e, 'pill')}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onClick={handlePillClick}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (dockPos) handleResetPosition();
            }}
            aria-expanded={isOpen}
            title="Click to open · Drag anywhere to move · Double-click to snap back"
            aria-label={
              isOpen
                ? 'Minimize study timer (drag to move)'
                : `Open study timer (${formatClock(secondsLeft)} remaining, drag to move)`
            }
            className={`group inline-flex h-10 sm:h-11 items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 sm:px-3.5 shadow-[0_10px_28px_-10px_rgba(32,43,67,0.38)] backdrop-blur-md transition-colors touch-none ${
              isDraggingDock ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
            } ${
              isRunning
                ? 'border-[#641c32]/50 dark:border-[#d9708e]/50 bg-[#641c32] text-[#f5ebd7] hover:bg-[#481224]'
                : 'border-[#d4af61]/70 bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32] dark:hover:border-[#e68ea6] hover:bg-[#f8efd6]/85 dark:hover:bg-[#2d2415]/85'
            }`}
          >
            <div
              className="relative inline-flex shrink-0 items-center justify-center"
              style={{ width: miniSize, height: miniSize }}
            >
              <svg
                width={miniSize}
                height={miniSize}
                viewBox={`0 0 ${miniSize} ${miniSize}`}
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx={miniSize / 2}
                  cy={miniSize / 2}
                  r={miniRadius}
                  fill="none"
                  stroke={isRunning ? 'rgba(245,235,215,0.28)' : '#e2d9ce'}
                  strokeWidth={miniStroke}
                />
                <circle
                  cx={miniSize / 2}
                  cy={miniSize / 2}
                  r={miniRadius}
                  fill="none"
                  stroke={isRunning ? '#d4af61' : meta.ringColor}
                  strokeWidth={miniStroke}
                  strokeLinecap="round"
                  strokeDasharray={miniCircumference}
                  strokeDashoffset={miniOffset}
                />
              </svg>
              <Timer
                className={`pointer-events-none absolute h-2.5 w-2.5 ${
                  isRunning ? 'text-[#f5ebd7]' : meta.accentText
                }`}
                aria-hidden="true"
              />
            </div>
            <span className="font-mono text-xs font-bold whitespace-nowrap tabular-nums">
              {formatClock(secondsLeft)}
            </span>
            {!isOpen && (
              <span
                className={`hidden text-[11px] font-semibold whitespace-nowrap sm:inline ${
                  isRunning ? 'text-[#f5ebd7]/85' : 'text-ink-muted'
                }`}
              >
                {isRunning ? meta.short : 'Timer'}
              </span>
            )}
            <GripHorizontal
              className={`h-3 w-3 shrink-0 opacity-45 transition-opacity group-hover:opacity-90 ${
                isRunning ? 'text-[#f5ebd7]' : 'text-[#641c32] dark:text-[#f4a4b8]'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </>
  );
}

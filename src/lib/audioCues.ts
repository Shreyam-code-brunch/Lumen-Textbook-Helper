import { useCallback, useEffect, useState } from 'react';

export type SoundTheme = 'chime' | 'bell' | 'marimba' | 'digital';

export type AudioCueKind =
  | 'pomodoro_focus_done'
  | 'pomodoro_break_done'
  | 'pomodoro_alert'
  | 'quiz_correct'
  | 'quiz_complete'
  | 'quiz_perfect';

export interface AudioSettings {
  masterMuted: boolean;
  masterVolume: number; // 0..100
  pomodoroEnabled: boolean;
  pomodoroTheme: SoundTheme;
  quizEnabled: boolean;
  quizTheme: SoundTheme;
  strictAlertEnabled: boolean;
}

export const AUDIO_SETTINGS_STORAGE_KEY = 'lumen_audio_settings_v1';
const AUDIO_SETTINGS_EVENT = 'lumen:audio-settings-changed';

export const SOUND_THEMES: { id: SoundTheme; label: string; description: string }[] = [
  { id: 'chime', label: 'Warm Chime', description: 'Soft harmonic chord' },
  { id: 'bell', label: 'Desk Bell', description: 'Clear resonant ping' },
  { id: 'marimba', label: 'Soft Marimba', description: 'Gentle wooden notes' },
  { id: 'digital', label: 'Minimal Beep', description: 'Clean double-pip' },
];

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterMuted: false,
  masterVolume: 75,
  pomodoroEnabled: true,
  pomodoroTheme: 'chime',
  quizEnabled: true,
  quizTheme: 'chime',
  strictAlertEnabled: true,
};

const VALID_THEMES = new Set<SoundTheme>(['chime', 'bell', 'marimba', 'digital']);

export function normalizeAudioSettings(raw: unknown): AudioSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const volNum = Number(obj.masterVolume);
  const masterVolume = Number.isFinite(volNum)
    ? Math.max(0, Math.min(100, Math.round(volNum)))
    : DEFAULT_AUDIO_SETTINGS.masterVolume;

  const pomodoroTheme =
    typeof obj.pomodoroTheme === 'string' && VALID_THEMES.has(obj.pomodoroTheme as SoundTheme)
      ? (obj.pomodoroTheme as SoundTheme)
      : DEFAULT_AUDIO_SETTINGS.pomodoroTheme;

  const quizTheme =
    typeof obj.quizTheme === 'string' && VALID_THEMES.has(obj.quizTheme as SoundTheme)
      ? (obj.quizTheme as SoundTheme)
      : DEFAULT_AUDIO_SETTINGS.quizTheme;

  return {
    masterMuted: Boolean(obj.masterMuted),
    masterVolume,
    pomodoroEnabled: obj.pomodoroEnabled !== false,
    pomodoroTheme,
    quizEnabled: obj.quizEnabled !== false,
    quizTheme,
    strictAlertEnabled: obj.strictAlertEnabled !== false,
  };
}

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    return normalizeAudioSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(next: AudioSettings, emitEvent = true): void {
  const normalized = normalizeAudioSettings(next);
  try {
    window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  if (emitEvent && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<AudioSettings>(AUDIO_SETTINGS_EVENT, { detail: normalized }));
  }
}

export function subscribeAudioSettings(listener: (settings: AudioSettings) => void): () => void {
  const handleCustom = (event: Event) => {
    const custom = event as CustomEvent<AudioSettings>;
    if (custom.detail) {
      listener(normalizeAudioSettings(custom.detail));
    } else {
      listener(loadAudioSettings());
    }
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === AUDIO_SETTINGS_STORAGE_KEY) {
      listener(loadAudioSettings());
    }
  };
  window.addEventListener(AUDIO_SETTINGS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(AUDIO_SETTINGS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function useAudioSettings(): [
  AudioSettings,
  (patch: Partial<AudioSettings> | ((prev: AudioSettings) => AudioSettings)) => void,
] {
  const [settings, setSettings] = useState<AudioSettings>(() => loadAudioSettings());

  useEffect(() => {
    return subscribeAudioSettings((updated) => {
      setSettings(updated);
    });
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AudioSettings> | ((prev: AudioSettings) => AudioSettings)) => {
      const current = loadAudioSettings();
      const next =
        typeof patch === 'function' ? patch(current) : { ...current, ...patch };
      const normalized = normalizeAudioSettings(next);
      saveAudioSettings(normalized, true);
      setSettings(normalized);
    },
    []
  );

  return [settings, updateSettings];
}

interface ToneStep {
  freq: number;
  offset: number;
  duration: number;
  type: OscillatorType;
  gainPeak: number;
  overtoneFreq?: number;
}

function getToneSteps(kind: AudioCueKind, theme: SoundTheme): ToneStep[] {
  if (kind === 'pomodoro_alert') {
    return [
      { freq: 220, offset: 0, duration: 0.16, type: 'sawtooth', gainPeak: 0.08 },
      { freq: 185, offset: 0.17, duration: 0.18, type: 'sawtooth', gainPeak: 0.08 },
    ];
  }

  const baseFreqs: Record<Exclude<AudioCueKind, 'pomodoro_alert'>, number[]> = {
    pomodoro_focus_done: [523.25, 659.25, 783.99],
    pomodoro_break_done: [440, 587.33],
    quiz_correct: [587.33, 880],
    quiz_complete: [523.25, 659.25, 783.99],
    quiz_perfect: [523.25, 659.25, 783.99, 1046.5],
  };

  const freqs = baseFreqs[kind];

  switch (theme) {
    case 'bell':
      return freqs.map((freq, i) => ({
        freq,
        offset: i * 0.16,
        duration: 0.78,
        type: 'sine',
        gainPeak: 0.095,
        overtoneFreq: freq * 2.0,
      }));
    case 'marimba':
      return freqs.map((freq, i) => ({
        freq,
        offset: i * 0.11,
        duration: 0.28,
        type: 'triangle',
        gainPeak: 0.11,
      }));
    case 'digital':
      return freqs.map((freq, i) => ({
        freq,
        offset: i * 0.1,
        duration: 0.12,
        type: 'square',
        gainPeak: 0.038,
      }));
    case 'chime':
    default:
      return freqs.map((freq, i) => ({
        freq,
        offset: i * 0.14,
        duration: 0.56,
        type: 'sine',
        gainPeak: 0.09,
      }));
  }
}

export function playAudioCue(
  kind: AudioCueKind,
  options?: {
    force?: boolean;
    overrideTheme?: SoundTheme;
    settings?: AudioSettings;
  }
): void {
  const settings = options?.settings ?? loadAudioSettings();
  const force = Boolean(options?.force);

  if (!force) {
    if (settings.masterMuted || settings.masterVolume <= 0) return;
    if (
      (kind === 'pomodoro_focus_done' || kind === 'pomodoro_break_done') &&
      !settings.pomodoroEnabled
    ) {
      return;
    }
    if (kind === 'pomodoro_alert' && (!settings.pomodoroEnabled || !settings.strictAlertEnabled)) {
      return;
    }
    if (
      (kind === 'quiz_correct' || kind === 'quiz_complete' || kind === 'quiz_perfect') &&
      !settings.quizEnabled
    ) {
      return;
    }
  }

  const volumeScale = force
    ? Math.max(0.25, settings.masterVolume / 100)
    : settings.masterVolume / 100;

  if (volumeScale <= 0) return;

  const isQuiz = kind === 'quiz_correct' || kind === 'quiz_complete' || kind === 'quiz_perfect';
  const theme: SoundTheme =
    options?.overrideTheme ?? (isQuiz ? settings.quizTheme : settings.pomodoroTheme);

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const steps = getToneSteps(kind, theme);
    let maxEnd = 0;

    steps.forEach((step) => {
      const start = now + step.offset;
      const end = start + step.duration;
      if (end - now > maxEnd) maxEnd = end - now;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step.type;
      osc.frequency.setValueAtTime(step.freq, start);

      const peak = Math.max(0.002, step.gainPeak * volumeScale);
      gain.gain.setValueAtTime(0.0005, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);

      if (step.overtoneFreq) {
        const over = ctx.createOscillator();
        const overGain = ctx.createGain();
        over.type = 'sine';
        over.frequency.setValueAtTime(step.overtoneFreq, start);
        overGain.gain.setValueAtTime(0.0005, start);
        overGain.gain.exponentialRampToValueAtTime(peak * 0.28, start + 0.015);
        overGain.gain.exponentialRampToValueAtTime(0.0001, start + step.duration * 0.55);
        over.connect(overGain);
        overGain.connect(ctx.destination);
        over.start(start);
        over.stop(start + step.duration * 0.6);
      }
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, Math.ceil((maxEnd + 0.35) * 1000));
  } catch {
    // Audio playback blocked or unavailable in browser
  }
}

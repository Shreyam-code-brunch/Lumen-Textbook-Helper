import { useEffect } from 'react';
import {
  Bell,
  Cloud,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AudioCueKind,
  DEFAULT_AUDIO_SETTINGS,
  SOUND_THEMES,
  SoundTheme,
  playAudioCue,
  useAudioSettings,
} from '../lib/audioCues';

interface AudioSettingsPanelProps {
  cloudSynced?: boolean;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
  compact?: boolean;
}

export function AudioSettingsPanel({
  cloudSynced = false,
  onNotify,
  compact = false,
}: AudioSettingsPanelProps) {
  const [settings, updateSettings] = useAudioSettings();

  const handlePreview = (kind: AudioCueKind, overrideTheme?: SoundTheme) => {
    playAudioCue(kind, { force: true, overrideTheme, settings });
  };

  const handleReset = () => {
    updateSettings(DEFAULT_AUDIO_SETTINGS);
    onNotify?.('ok', 'Audio settings reset to defaults.');
  };

  return (
    <div
      className={
        compact
          ? 'space-y-4'
          : 'rounded-3xl border border-rule bg-sheet p-6 shadow-sm sm:p-8 space-y-5'
      }
    >
      {/* Header */}
      {!compact && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]">
              {settings.masterMuted ? (
                <VolumeX className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Sound &amp; Audio Cues
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Customize or mute tones for Pomodoro sessions and quiz feedback.
              </p>
            </div>
          </div>
          {cloudSynced && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-ok/30 bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald-ok">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cloud Synced</span>
            </span>
          )}
        </div>
      )}

      {/* Master Mute & Volume */}
      <div className="rounded-2xl border border-[#d4af61]/55 bg-[#faf2e3]/65 dark:bg-[#1e1b15]/65 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Master Sound</p>
            <p className="text-xs text-ink-muted">
              {settings.masterMuted
                ? 'All sound cues are currently muted.'
                : `Active at ${settings.masterVolume}% volume.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ masterMuted: !settings.masterMuted })}
            aria-pressed={!settings.masterMuted}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              settings.masterMuted
                ? 'border-coral-err/40 bg-coral-soft text-coral-err'
                : 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
            }`}
          >
            {settings.masterMuted ? (
              <>
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sound On</span>
              </>
            )}
          </button>
        </div>

        <div className={`mt-3.5 flex items-center gap-3 ${settings.masterMuted ? 'opacity-50' : ''}`}>
          <label htmlFor="audio-master-volume" className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] shrink-0">
            Volume
          </label>
          <input
            id="audio-master-volume"
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.masterVolume}
            disabled={settings.masterMuted}
            onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
            className="h-2 flex-1 cursor-pointer accent-[#641c32] disabled:cursor-not-allowed"
          />
          <span className="font-mono w-10 text-right text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
            {settings.masterVolume}%
          </span>
        </div>
      </div>

      {/* Pomodoro Sound Cues */}
      <div
        className={`rounded-2xl border border-rule bg-paper/55 p-4 space-y-3 transition-opacity ${
          settings.masterMuted ? 'opacity-65' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Pomodoro Timer Cues</h3>
              <p className="text-[11px] text-ink-muted">
                Plays when a focus session or break finishes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ pomodoroEnabled: !settings.pomodoroEnabled })}
            aria-pressed={settings.pomodoroEnabled}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
              settings.pomodoroEnabled
                ? 'border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                : 'border-rule bg-sheet text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{settings.pomodoroEnabled ? 'On' : 'Muted'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SOUND_THEMES.map((theme) => {
            const active = settings.pomodoroTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  updateSettings({ pomodoroTheme: theme.id });
                  handlePreview('pomodoro_focus_done', theme.id);
                }}
                className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                    : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                }`}
              >
                <span className="block text-xs font-bold">{theme.label}</span>
                <span className="block text-[10px] text-ink-muted">{theme.description}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handlePreview('pomodoro_focus_done')}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>Test Focus End</span>
            </button>
            <button
              type="button"
              onClick={() => handlePreview('pomodoro_break_done')}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>Test Break End</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#202b43] dark:text-[#f3f0e8] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.strictAlertEnabled}
              onChange={(e) => updateSettings({ strictAlertEnabled: e.target.checked })}
              className="h-3.5 w-3.5 accent-[#641c32] cursor-pointer"
            />
            <span>Distraction buzz alert</span>
          </label>
        </div>
      </div>

      {/* Quiz Success Sound Cues */}
      <div
        className={`rounded-2xl border border-rule bg-paper/55 p-4 space-y-3 transition-opacity ${
          settings.masterMuted ? 'opacity-65' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">Quiz Success Cues</h3>
              <p className="text-[11px] text-ink-muted">
                Plays on correct answers, quiz completion, and perfect scores.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ quizEnabled: !settings.quizEnabled })}
            aria-pressed={settings.quizEnabled}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
              settings.quizEnabled
                ? 'border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                : 'border-rule bg-sheet text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{settings.quizEnabled ? 'On' : 'Muted'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SOUND_THEMES.map((theme) => {
            const active = settings.quizTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  updateSettings({ quizTheme: theme.id });
                  handlePreview('quiz_perfect', theme.id);
                }}
                className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                    : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                }`}
              >
                <span className="block text-xs font-bold">{theme.label}</span>
                <span className="block text-[10px] text-ink-muted">{theme.description}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => handlePreview('quiz_correct')}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>Test Correct Answer</span>
          </button>
          <button
            type="button"
            onClick={() => handlePreview('quiz_perfect')}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>Test Perfect Score</span>
          </button>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-[11px] text-ink-muted">
          {cloudSynced
            ? 'Saved automatically to your device and account.'
            : 'Saved locally on this device.'}
        </p>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      </div>
    </div>
  );
}

interface AudioSettingsModalProps {
  open: boolean;
  cloudSynced?: boolean;
  onClose: () => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

export function AudioSettingsModal({
  open,
  cloudSynced = false,
  onClose,
  onNotify,
}: AudioSettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Audio Settings"
    >
      <div
        className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="modal-pop relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-rule bg-sheet p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-rule/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]">
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Audio Settings</h2>
              <p className="text-[11px] text-ink-muted">
                Customize or mute Pomodoro &amp; quiz sound cues.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {cloudSynced && (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-emerald-ok/30 bg-emerald-soft px-2 py-1 text-[10px] font-semibold text-emerald-ok">
                <Cloud className="h-3 w-3" aria-hidden="true" />
                <span>Synced</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close audio settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-paper text-ink-muted hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <AudioSettingsPanel cloudSynced={cloudSynced} onNotify={onNotify} compact />
      </div>
    </div>
  );
}

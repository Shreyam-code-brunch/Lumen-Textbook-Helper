import { useEffect, useRef } from 'react';
import { ArrowLeft, PauseCircle, ShieldAlert } from 'lucide-react';

export type DistractionReason = 'tab_switch' | 'window_blur' | 'idle' | 'test';

interface FocusAngryAlertProps {
  reason: DistractionReason;
  distractionCount: number;
  taskLabel?: string;
  onDismiss: () => void;
  onPauseTimer: () => void;
}

const REASON_COPY: Record<DistractionReason, string> = {
  tab_switch: 'You switched to another tab while your Focus Timer was running!',
  window_blur: 'You clicked away from your study window during Focus Mode!',
  idle: 'No study activity detected — you stopped focusing!',
  test: 'Preview of your Strict Focus Mode distraction warning!',
};

export function FocusAngryAlert({
  reason,
  distractionCount,
  taskLabel,
  onDismiss,
  onPauseTimer,
}: FocusAngryAlertProps) {
  const dismissBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    dismissBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="focus-angry-title"
      aria-describedby="focus-angry-desc"
      className="no-print angry-alert-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-sm"
    >
      <div className="angry-alert-card flex w-full max-w-xl flex-col items-center rounded-3xl border-2 border-[#f59e0b]/80 bg-gradient-to-b from-[#4c0c19] via-[#340711] to-[#1f050b] px-6 py-8 text-center text-[#fff7ed] shadow-[0_32px_90px_-10px_rgba(0,0,0,0.8)] sm:px-10 sm:py-10">
        {/* Top alert badge */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fca5a5]/45 bg-[#dc2626]/25 px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#fecaca] uppercase">
          <ShieldAlert className="h-3.5 w-3.5 text-[#fbbf24]" aria-hidden="true" />
          <span>Strict Focus Alert</span>
          {distractionCount > 0 && reason !== 'test' && (
            <span className="font-mono text-[#fbbf24]">· #{distractionCount}</span>
          )}
        </span>

        {/* VERY BIG Animated Angry Face SVG */}
        <div className="relative my-4 flex items-center justify-center">
          <svg
            viewBox="0 0 260 220"
            className="angry-face-rumble h-48 w-56 drop-shadow-[0_18px_36px_rgba(220,38,38,0.65)] sm:h-60 sm:w-72"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="angryHeadGrad" cx="50%" cy="38%" r="60%">
                <stop offset="0%" stopColor="#ff5a47" />
                <stop offset="55%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </radialGradient>
              <radialGradient id="angryEyeGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="100%" stopColor="#f97316" />
              </radialGradient>
            </defs>

            {/* Left Steam Puffs */}
            <g className="angry-steam-left">
              <circle cx="44" cy="96" r="10" fill="#fee2e2" opacity="0.92" />
              <circle cx="32" cy="84" r="13" fill="#fff1f2" opacity="0.88" />
              <circle cx="24" cy="72" r="8" fill="#ffe4e6" opacity="0.8" />
            </g>

            {/* Right Steam Puffs */}
            <g className="angry-steam-right">
              <circle cx="216" cy="96" r="10" fill="#fee2e2" opacity="0.92" />
              <circle cx="228" cy="84" r="13" fill="#fff1f2" opacity="0.88" />
              <circle cx="236" cy="72" r="8" fill="#ffe4e6" opacity="0.8" />
            </g>

            {/* Main Furious Face Circle */}
            <circle
              cx="130"
              cy="118"
              r="82"
              fill="url(#angryHeadGrad)"
              stroke="#fbbf24"
              strokeWidth="4.5"
            />

            {/* Flushed cheek shading */}
            <ellipse cx="78" cy="134" rx="18" ry="10" fill="#991b1b" opacity="0.55" />
            <ellipse cx="182" cy="134" rx="18" ry="10" fill="#991b1b" opacity="0.55" />

            {/* Forehead Anger Vein Pop Mark */}
            <g className="angry-vein-throb" transform="translate(174, 62)">
              <path
                d="M-10 -4 Q-4 -4 -4 -10 M4 -10 Q4 -4 10 -4 M10 4 Q4 4 4 10 M-4 10 Q-4 4 -10 4"
                fill="none"
                stroke="#fde047"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </g>

            {/* Left & Right Glowing Glaring Eyes */}
            <ellipse cx="96" cy="112" rx="18" ry="14" fill="url(#angryEyeGlow)" stroke="#450a0a" strokeWidth="3.5" />
            <circle cx="99" cy="114" r="6.5" fill="#180206" />
            <circle cx="101" cy="111" r="2.2" fill="#fff7ed" />

            <ellipse cx="164" cy="112" rx="18" ry="14" fill="url(#angryEyeGlow)" stroke="#450a0a" strokeWidth="3.5" />
            <circle cx="161" cy="114" r="6.5" fill="#180206" />
            <circle cx="159" cy="111" r="2.2" fill="#fff7ed" />

            {/* Fierce Slanted Eyebrows */}
            <path
              d="M66 86 L116 106"
              stroke="#1f050b"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M194 86 L144 106"
              stroke="#1f050b"
              strokeWidth="12"
              strokeLinecap="round"
            />

            {/* Furrow wrinkle lines between brows */}
            <path d="M124 90 L126 102 M136 90 L134 102" stroke="#450a0a" strokeWidth="3" strokeLinecap="round" />

            {/* Shouting / Gritting Angry Mouth */}
            <path
              d="M84 162 Q130 132 176 162 Q168 184 130 184 Q92 184 84 162 Z"
              fill="#2b060d"
              stroke="#1f050b"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* Top clenched teeth */}
            <path
              d="M93 157 Q130 144 167 157 L164 166 Q130 156 96 166 Z"
              fill="#fff7ed"
            />
            {/* Bottom teeth */}
            <path
              d="M98 175 Q130 168 162 175 Q150 181 130 181 Q110 181 98 175 Z"
              fill="#fee2e2"
            />
            {/* Teeth separator lines */}
            <path
              d="M114 152 L114 163 M130 149 L130 160 M146 152 L146 163"
              stroke="#991b1b"
              strokeWidth="1.6"
            />
          </svg>
        </div>

        {/* Bold Shouted Message */}
        <h2
          id="focus-angry-title"
          className="angry-headline-shake font-display text-3xl font-extrabold leading-tight tracking-tight text-[#fef08a] drop-shadow-[0_4px_14px_rgba(220,38,38,0.65)] sm:text-4xl"
        >
          You distracted!!! Stop all this ! Focus!!
        </h2>

        <p id="focus-angry-desc" className="mt-3 max-w-md text-sm font-medium leading-relaxed text-[#fecaca]">
          {REASON_COPY[reason]}
          {taskLabel ? ` Get back to revising "${taskLabel}".` : ' Return to your study desk right now!'}
        </p>

        {/* Actions */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            ref={dismissBtnRef}
            type="button"
            onClick={onDismiss}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#d4af61] px-7 py-2.5 text-sm font-extrabold text-[#202b43] shadow-[0_12px_28px_-8px_rgba(212,175,97,0.65)] hover:bg-[#e5c273] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>I&apos;m Back! Focus Now</span>
          </button>

          {reason !== 'test' && (
            <button
              type="button"
              onClick={onPauseTimer}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-[#fecaca]/35 bg-white/10 px-5 py-2.5 text-xs font-bold text-[#ffe4e6] hover:bg-white/20 cursor-pointer"
            >
              <PauseCircle className="h-4 w-4" aria-hidden="true" />
              <span>Pause Timer</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

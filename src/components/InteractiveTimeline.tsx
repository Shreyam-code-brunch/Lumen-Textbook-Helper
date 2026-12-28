import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { VisualLabTimelineEvent } from '../types/study';

interface InteractiveTimelineProps {
  title?: string;
  events: VisualLabTimelineEvent[];
  compact?: boolean;
}

export function InteractiveTimeline({ title, events, compact = false }: InteractiveTimelineProps) {
  const safeEvents = events.length > 0 ? events : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setIsPlaying(false);
  }, [events]);

  useEffect(() => {
    if (!isPlaying || safeEvents.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev >= safeEvents.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2200);
    return () => window.clearInterval(timer);
  }, [isPlaying, safeEvents.length]);

  if (safeEvents.length === 0) return null;

  const clampedIndex = Math.min(activeIndex, safeEvents.length - 1);
  const current = safeEvents[clampedIndex];
  const progressPct =
    safeEvents.length > 1 ? Math.round((clampedIndex / (safeEvents.length - 1)) * 100) : 100;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          {title && <span className="font-semibold text-[#202b43] dark:text-[#f3f0e8]">{title}</span>}
          {title && <span aria-hidden="true">·</span>}
          <span className="font-mono tabular-nums">
            Step {clampedIndex + 1} / {safeEvents.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveIndex((prev) => Math.max(0, prev - 1));
            }}
            disabled={clampedIndex === 0}
            aria-label="Previous milestone"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {safeEvents.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (clampedIndex >= safeEvents.length - 1 && !isPlaying) {
                  setActiveIndex(0);
                }
                setIsPlaying((prev) => !prev);
              }}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3 py-1 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveIndex((prev) => Math.min(safeEvents.length - 1, prev + 1));
            }}
            disabled={clampedIndex >= safeEvents.length - 1}
            aria-label="Next milestone"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {clampedIndex > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveIndex(0);
              }}
              aria-label="Restart timeline"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-ink-muted hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal proportional rail (scrolls cleanly if many steps) */}
      <div className="overflow-x-auto pb-1">
        <div className="relative min-w-[320px] px-3 pt-2 pb-1">
          {/* Background track */}
          <div
            className="pointer-events-none absolute top-[19px] right-6 left-6 h-0.5 rounded-full bg-[#e2d9ce]"
            aria-hidden="true"
          />
          {/* Animated progress track */}
          <div
            className="pointer-events-none absolute top-[19px] left-6 h-0.5 rounded-full bg-gradient-to-r from-[#641c32] to-[#d4af61] transition-all duration-300 ease-out"
            style={{ width: `calc((100% - 3rem) * ${progressPct / 100})` }}
            aria-hidden="true"
          />

          <div
            className="relative grid gap-2"
            style={{ gridTemplateColumns: `repeat(${safeEvents.length}, minmax(74px, 1fr))` }}
          >
            {safeEvents.map((ev, idx) => {
              const isActive = idx === clampedIndex;
              const isReached = idx <= clampedIndex;
              return (
                <button
                  key={`${ev.dateOrStep}-${idx}`}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveIndex(idx);
                  }}
                  className="group flex flex-col items-center text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641c32] cursor-pointer"
                >
                  <span
                    className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold transition-all tabular-nums ${
                      isActive
                        ? 'scale-110 border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7] shadow-[0_0_0_4px_rgba(212,175,97,0.28)]'
                        : isReached
                          ? 'border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                          : 'border-[#d6cab9] dark:border-[#2e374b] bg-sheet text-ink-muted group-hover:border-[#641c32]/50'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={`mt-1.5 font-mono text-[10.5px] font-semibold leading-tight tabular-nums ${
                      isActive ? 'text-[#641c32] dark:text-[#f4a4b8]' : 'text-ink-muted'
                    }`}
                  >
                    {ev.dateOrStep}
                  </span>
                  <span
                    className={`mt-0.5 line-clamp-2 text-[11px] leading-snug ${
                      isActive ? 'font-bold text-[#202b43] dark:text-[#f3f0e8]' : 'font-medium text-ink-muted'
                    }`}
                  >
                    {ev.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Milestone Detail */}
      <div className="rounded-xl border border-[#d4af61]/45 bg-[#fffdf9] dark:bg-[#131823] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#641c32] dark:text-[#f4a4b8]">
          <span className="font-mono font-bold tabular-nums">{current.dateOrStep}</span>
          {current.eraOrPhase && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-ink-muted">{current.eraOrPhase}</span>
            </>
          )}
        </div>
        <h4 className="font-display mt-1 text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-base">
          {current.title}
        </h4>
        {current.detail && (
          <p className="mt-1 text-xs leading-relaxed text-[#202b43]/80 dark:text-[#d5dbe7] sm:text-sm">
            {current.detail}
          </p>
        )}
      </div>
    </div>
  );
}

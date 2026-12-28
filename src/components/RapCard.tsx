import { Copy, Check, RefreshCw, Volume2, Square, Loader2, GitBranch, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { DiagramSpec } from '../types/study';
import { DiagramRenderer } from './DiagramRenderer';

interface RapCardProps {
  rapLines: [string, string, string, string];
  rapDiagram?: DiagramSpec | null;
  isRegenerating: boolean;
  speakingLineIndex: number | null;
  isLoadingAudio?: boolean;
  onToggleReadAloud: () => void;
  onRegenerate: () => void;
  onCopy: () => void;
}

export function RapCard({
  rapLines,
  rapDiagram,
  isRegenerating,
  speakingLineIndex,
  isLoadingAudio = false,
  onToggleReadAloud,
  onRegenerate,
  onCopy,
}: RapCardProps) {
  const [justCopied, setJustCopied] = useState(false);
  const [isDiagramOpen, setIsDiagramOpen] = useState(false);
  const isSpeaking = speakingLineIndex !== null;

  const handleCopyClick = () => {
    onCopy();
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 1800);
  };

  const renderBar = (line: string, index: number) => {
    const isActiveLine = speakingLineIndex === index;

    return (
      <div
        key={index}
        role="listitem"
        className={`flex items-baseline gap-3.5 rounded-xl px-3.5 py-3 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isActiveLine
            ? 'translate-x-1 scale-[1.015] border border-marigold bg-marigold-soft shadow-[0_8px_22px_-12px_rgba(245,158,11,0.55)]'
            : 'border border-transparent hover:border-rule/80 hover:bg-paper/80'
        }`}
      >
        <span
          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
            isActiveLine ? 'text-amber-800 dark:text-amber-300' : 'text-cobalt/80'
          }`}
        >
          0{index + 1}
        </span>
        <p
          className={`font-display text-[17px] leading-[1.42] tracking-[-0.01em] sm:text-[18.5px] ${
            isActiveLine ? 'font-bold text-ink' : 'font-semibold text-ink'
          }`}
        >
          {line}
        </p>
      </div>
    );
  };

  return (
    <article
      id="rap-section"
      style={{ '--stagger-delay': '100ms' } as CSSProperties}
      className="print-sheet-card stagger-rise flex h-full scroll-mt-20 flex-col rounded-2xl border border-rule bg-sheet p-5 shadow-[0_8px_28px_-16px_rgba(24,34,48,0.12)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-ink-muted">4-Bar Verse · Read It With Flow</p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
            <span
              className="marker-sweep"
              style={{ '--sweep-color': 'rgba(186, 230, 253, 0.85)', '--sweep-delay': '300ms' } as CSSProperties}
            >
              Rap Your Chapter
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={onToggleReadAloud}
          disabled={isRegenerating}
          title={
            isSpeaking || isLoadingAudio
              ? 'Stop rap audio playback'
              : 'Perform the 4-bar rap aloud'
          }
          className={`no-print inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer ${
            isSpeaking || isLoadingAudio
              ? 'border-marigold bg-marigold-soft text-amber-900 dark:text-amber-200 shadow-[0_4px_12px_-6px_rgba(245,158,11,0.5)]'
              : 'border-rule bg-paper text-ink hover:border-marigold/60 hover:bg-marigold-soft/60'
          }`}
        >
          {isLoadingAudio && !isSpeaking ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>Preparing Voice...</span>
            </>
          ) : isSpeaking ? (
            <>
              <span className="inline-flex h-3.5 items-end gap-[2px] shrink-0" aria-hidden="true">
                <span className="rap-eq-bar" style={{ animationDelay: '0ms' }} />
                <span className="rap-eq-bar" style={{ animationDelay: '160ms' }} />
                <span className="rap-eq-bar" style={{ animationDelay: '320ms' }} />
              </span>
              <Square className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
              <span>{isLoadingAudio ? 'Loading Next...' : 'Stop Flow'}</span>
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Play Rap Aloud</span>
            </>
          )}
        </button>
      </div>

      {/* Verse sheet layout grouped into two natural couplets */}
      <div
        className={`mt-5 flex-1 rounded-xl border border-rule/80 bg-paper/75 px-2 py-4 transition-opacity duration-150 sm:px-3 ${
          isRegenerating ? 'opacity-50' : 'opacity-100'
        }`}
      >
        <div role="list" aria-label="Four-bar educational rap" className="space-y-1">
          {renderBar(rapLines[0], 0)}
          {renderBar(rapLines[1], 1)}
          <div className="py-1.5 px-4" aria-hidden="true">
            <div className="h-px w-full bg-rule/80" />
          </div>
          {renderBar(rapLines[2], 2)}
          {renderBar(rapLines[3], 3)}
        </div>
      </div>

      {/* Single larger relevant diagram toggle at the very bottom of Rap (before Cheat Sheet) */}
      {rapDiagram && (
        <div className="no-print mt-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsDiagramOpen((prev) => !prev)}
              aria-expanded={isDiagramOpen}
              aria-label={
                isDiagramOpen
                  ? 'Hide visual concept diagram'
                  : `Show visual concept diagram: ${rapDiagram.title}`
              }
              title={isDiagramOpen ? 'Hide diagram' : `View diagram: ${rapDiagram.title}`}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 cursor-pointer ${
                isDiagramOpen
                  ? 'border-cobalt bg-cobalt text-white shadow-xs'
                  : 'border-rule bg-paper text-cobalt hover:border-cobalt/60 hover:bg-cobalt-soft'
              }`}
            >
              {isDiagramOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <GitBranch className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsDiagramOpen((prev) => !prev)}
              className="text-left text-xs font-semibold text-ink hover:text-cobalt transition-colors cursor-pointer"
            >
              {isDiagramOpen ? 'Hide Concept Diagram' : `Concept Diagram: ${rapDiagram.title}`}
            </button>
          </div>

          <div
            className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isDiagramOpen
                ? 'mt-3 grid-rows-[1fr] opacity-100'
                : 'mt-0 grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              {isDiagramOpen && <DiagramRenderer spec={rapDiagram} large />}
            </div>
          </div>
        </div>
      )}

      <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-rule/80 pt-4">
        <span className="font-mono text-xs text-ink-muted tabular-nums">4 bars · 2 couplets</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyClick}
            disabled={isRegenerating}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {justCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-ok shrink-0" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Rap</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsDiagramOpen(false);
              onRegenerate();
            }}
            disabled={isRegenerating}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-cobalt/40 hover:bg-cobalt-soft/60 hover:text-cobalt disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isRegenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Dropping New Verse...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>New Flow</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

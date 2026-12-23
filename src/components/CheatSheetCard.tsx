import { Copy, Check, RefreshCw, Loader2, GitBranch, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { DiagramSpec } from '../types/study';
import { DiagramRenderer } from './DiagramRenderer';

interface CheatSheetCardProps {
  bullets: [string, string, string];
  diagrams?: (DiagramSpec | null)[];
  isRegenerating: boolean;
  onRegenerate: () => void;
  onCopy: () => void;
}

export function CheatSheetCard({
  bullets,
  diagrams,
  isRegenerating,
  onRegenerate,
  onCopy,
}: CheatSheetCardProps) {
  const [justCopied, setJustCopied] = useState(false);
  const [openIndices, setOpenIndices] = useState<Record<number, boolean>>({});

  const handleCopyClick = () => {
    onCopy();
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 1800);
  };

  const toggleDiagram = (index: number) => {
    setOpenIndices((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  return (
    <article
      id="notes-section"
      style={{ '--stagger-delay': '180ms' } as CSSProperties}
      className="print-sheet-card stagger-rise flex h-full scroll-mt-20 flex-col rounded-2xl border border-rule bg-sheet p-5 shadow-[0_8px_28px_-16px_rgba(24,34,48,0.12)] sm:p-6"
    >
      <div>
        <p className="text-xs font-medium text-ink-muted">3-Bullet Summary · With Diagrams</p>
        <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
          <span
            className="marker-sweep"
            style={{ '--sweep-color': 'rgba(230, 204, 178, 0.85)', '--sweep-delay': '380ms' } as CSSProperties}
          >
            Quick Revision Cheat Sheet
          </span>
        </h2>
      </div>

      <ul
        aria-label="Three-bullet revision cheat sheet"
        className={`mt-5 flex-1 space-y-3 transition-opacity duration-150 ${
          isRegenerating ? 'opacity-50' : 'opacity-100'
        }`}
      >
        {bullets.map((bullet, index) => {
          const diagram = diagrams?.[index] ?? null;
          const isOpen = Boolean(diagram && openIndices[index]);

          return (
            <li
              key={index}
              className={`rounded-xl border px-4 py-3.5 transition-all duration-200 ${
                isOpen
                  ? 'border-cobalt/35 bg-sheet shadow-[0_4px_16px_-10px_rgba(37,99,235,0.2)]'
                  : 'border-rule/80 bg-paper/70'
              }`}
            >
              <div
                className={`flex flex-col gap-3 sm:flex-row sm:items-start ${
                  isOpen ? 'sm:gap-4' : ''
                }`}
              >
                {/* Bullet text + right-side square box button */}
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cobalt-soft font-mono text-xs font-semibold text-cobalt tabular-nums"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>

                  <p className="min-w-0 flex-1 text-[15px] leading-relaxed text-ink transition-all duration-200">
                    {bullet}
                  </p>

                  {diagram && (
                    <button
                      type="button"
                      onClick={() => toggleDiagram(index)}
                      aria-expanded={isOpen}
                      aria-label={
                        isOpen
                          ? `Hide diagram for note ${index + 1}`
                          : `Show diagram for note ${index + 1}`
                      }
                      title={isOpen ? 'Hide diagram' : `View diagram: ${diagram.title}`}
                      className={`no-print mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-all duration-150 cursor-pointer ${
                        isOpen
                          ? 'border-cobalt bg-cobalt text-white shadow-xs'
                          : 'border-rule bg-sheet text-cobalt hover:border-cobalt/60 hover:bg-cobalt-soft'
                      }`}
                    >
                      {isOpen ? (
                        <X className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <GitBranch className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                {/* Diagram slides smoothly into place on the right of the note on sm+ screens */}
                {diagram && isOpen && (
                  <div className="animate-rise w-full sm:w-[240px] sm:shrink-0">
                    <DiagramRenderer spec={diagram} compact />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-rule/80 pt-4">
        <span className="font-mono text-xs text-ink-muted tabular-nums">3 bullets exact</span>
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
                <span>Copy Notes</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenIndices({});
              onRegenerate();
            }}
            disabled={isRegenerating}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-cobalt/40 hover:bg-cobalt-soft/60 hover:text-cobalt disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isRegenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Refreshing...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Regenerate Notes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

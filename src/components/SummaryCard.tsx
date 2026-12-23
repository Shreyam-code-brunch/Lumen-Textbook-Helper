import { useState } from 'react';
import { BookOpen, Copy, Check } from 'lucide-react';

interface SummaryCardProps {
  summary: string;
  onCopy: () => void;
}

export function SummaryCard({ summary, onCopy }: SummaryCardProps) {
  const [justCopied, setJustCopied] = useState(false);

  const handleCopyClick = () => {
    onCopy();
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 1800);
  };

  return (
    <article
      id="summary-section"
      style={{ '--stagger-delay': '0ms' } as React.CSSProperties}
      className="print-sheet-card stagger-rise scroll-mt-20 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_8px_28px_-16px_rgba(24,34,48,0.12)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rule bg-paper text-cobalt"
            aria-hidden="true"
          >
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-medium text-ink-muted">Overview · Read This First</p>
            <h2 className="font-display mt-0.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              <span
                className="marker-sweep"
                style={{ '--sweep-color': 'rgba(187, 247, 208, 0.78)', '--sweep-delay': '180ms' } as React.CSSProperties}
              >
                Textbook Summary
              </span>
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyClick}
          className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {justCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-ok shrink-0" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Copy Summary</span>
            </>
          )}
        </button>
      </div>

      <p className="mt-4 max-w-4xl text-[15px] leading-relaxed text-ink sm:text-[15.5px]">
        {summary}
      </p>
    </article>
  );
}

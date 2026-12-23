export function StudySkeleton() {
  return (
    <div
      aria-live="polite"
      aria-busy="true"
      className="no-print mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="flex items-center gap-2 text-sm font-medium text-ink-muted">
        <span>Writing your 4-line rap, 3-bullet cheat sheet, and 3-question quiz...</span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-rule bg-sheet p-6">
          <div className="h-3 w-36 rounded bg-slate-200/80 animate-pulse" />
          <div className="mt-2 h-7 w-48 rounded bg-slate-200 animate-pulse" />
          <div className="mt-5 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 w-full rounded-xl bg-paper animate-pulse border border-rule/60" />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-rule bg-sheet p-6">
          <div className="h-3 w-32 rounded bg-slate-200/80 animate-pulse" />
          <div className="mt-2 h-7 w-60 rounded bg-slate-200 animate-pulse" />
          <div className="mt-5 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 w-full rounded-xl bg-paper animate-pulse border border-rule/60" />
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-rule bg-sheet p-6">
        <div className="h-3 w-40 rounded bg-slate-200/80 animate-pulse" />
        <div className="mt-2 h-7 w-52 rounded bg-slate-200 animate-pulse" />
        <div className="mt-5 space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 w-full rounded-xl bg-paper animate-pulse border border-rule/60" />
          ))}
        </div>
      </div>
    </div>
  );
}

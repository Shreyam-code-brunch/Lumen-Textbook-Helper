import { useEffect } from 'react';
import { X, Trash2, BookOpen } from 'lucide-react';
import { formatSubjectLabel } from '../data/samples';
import { LANGUAGE_MAP, StudySet } from '../types/study';

interface SavedDrawerProps {
  isOpen: boolean;
  savedSets: StudySet[];
  activeSetId: string | null;
  onClose: () => void;
  onSelectSet: (set: StudySet) => void;
  onDeleteSet: (id: string) => void;
  onClearAll: () => void;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function SavedDrawer({
  isOpen,
  savedSets,
  activeSetId,
  onClose,
  onSelectSet,
  onDeleteSet,
  onClearAll,
}: SavedDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved study sets"
    >
      <div
        className="backdrop-fade fixed inset-0 bg-ink/25 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="drawer-slide-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-rule bg-sheet shadow-2xl">
        <div className="flex items-center justify-between border-b border-rule px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Saved Study Sets</h2>
            <p className="text-xs text-ink-muted">Stored locally in this browser</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rule text-ink-muted hover:bg-paper hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {savedSets.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center px-6 text-center">
              <BookOpen className="h-8 w-8 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink">No saved study sets yet</p>
              <p className="mt-1 text-xs text-ink-muted">
                Every generated rap, cheat sheet, and quiz is saved automatically so you can revisit
                it anytime.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {savedSets.map((set) => {
                const subjectLabel = formatSubjectLabel(set.subject);
                const langLabel = LANGUAGE_MAP[set.language || 'en'].label;
                const isActive = set.id === activeSetId;
                const snippet =
                  set.sourceText.length > 110
                    ? `${set.sourceText.slice(0, 110).trim()}...`
                    : set.sourceText;

                return (
                  <li
                    key={set.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isActive
                        ? 'border-cobalt/50 bg-cobalt-soft/45'
                        : 'border-rule bg-paper/60 hover:bg-paper'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSet(set)}
                        className="flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                          <span className="font-semibold text-ink">{subjectLabel}</span>
                          {set.topic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[140px]">{set.topic}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{langLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(set.createdAt)}</span>
                          {isActive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-cobalt">Open</span>
                            </>
                          )}
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-ink">
                          {set.rapLines[0]}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                          {snippet}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteSet(set.id)}
                        aria-label="Delete saved study set"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-coral-soft hover:text-coral-err transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {savedSets.length > 0 && (
          <div className="border-t border-rule px-5 py-3">
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-ink-muted hover:text-coral-err transition-colors cursor-pointer"
            >
              Clear all saved sets
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

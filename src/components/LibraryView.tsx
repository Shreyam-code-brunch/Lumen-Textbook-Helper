import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  Trash2,
  Pencil,
  BookOpen,
  X,
  Check,
  Sparkles,
  Share2,
  ImageDown,
} from 'lucide-react';
import { LANGUAGE_MAP, StudySet, StudyToolTab } from '../types/study';
import { computeSetMasteryPercent } from '../lib/storage';
import { formatSubjectLabel } from '../data/samples';
import { downloadStudyShareCardPng, shareStudySetNativeOrCopy } from '../lib/shareCard';
import { QuickNotesPad } from './QuickNotesPad';

interface LibraryViewProps {
  savedSets: StudySet[];
  cloudSynced?: boolean;
  cloudNote?: string | null;
  onCloudNoteSave?: (content: string) => void;
  onOpenSet: (set: StudySet, tab?: StudyToolTab) => void;
  onAskAssistant: (set: StudySet) => void;
  onToggleFavorite: (id: string) => void;
  onRenameSet: (id: string, topic: string, chapter?: string) => void;
  onDeleteSet: (id: string) => void;
  onGoToStudio: () => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const COVER_STYLES = [
  'from-[#641c32] to-[#3f1020]',
  'from-[#202b43] to-[#121929]',
  'from-[#214536] to-[#132920]',
  'from-[#5e4418] to-[#36270e]',
  'from-[#4a2645] to-[#2c1529]',
];

export function LibraryView({
  savedSets,
  cloudSynced = false,
  cloudNote = null,
  onCloudNoteSave,
  onOpenSet,
  onAskAssistant,
  onToggleFavorite,
  onRenameSet,
  onDeleteSet,
  onGoToStudio,
  onNotify,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [editingSet, setEditingSet] = useState<StudySet | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editChapter, setEditChapter] = useState('');
  const [confirmDeleteSet, setConfirmDeleteSet] = useState<StudySet | null>(null);

  const subjects = useMemo(() => {
    const unique = new Set<string>();
    savedSets.forEach((s) => unique.add(formatSubjectLabel(s.subject)));
    return ['ALL', ...Array.from(unique)];
  }, [savedSets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedSets.filter((s) => {
      if (onlyFavorites && !s.isFavorite) return false;
      const subj = formatSubjectLabel(s.subject);
      if (selectedSubject !== 'ALL' && subj !== selectedSubject) return false;
      if (!q) return true;
      return (
        subj.toLowerCase().includes(q) ||
        (s.topic || '').toLowerCase().includes(q) ||
        (s.chapter || '').toLowerCase().includes(q) ||
        s.sourceText.toLowerCase().includes(q)
      );
    });
  }, [savedSets, search, selectedSubject, onlyFavorites]);

  return (
    <section className="stagger-rise mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
            Smart Document Library · {savedSets.length} volumes
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[#202b43] dark:text-[#f3f0e8]">
            Digital Bookshelf
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Organize saved chapters, favourites, stories, flashcards, mind maps, and quizzes in one
            shelf.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToStudio}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
        >
          <BookOpen className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
          <span>Add New Chapter</span>
        </button>
      </div>

      <QuickNotesPad
        cloudSynced={cloudSynced}
        cloudNote={cloudNote}
        onCloudSave={onCloudNoteSave}
        onNotify={onNotify}
      />

      {/* Search & Subject Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-rule bg-sheet p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject, chapter, or text..."
            className="h-10 w-full rounded-xl border border-rule bg-paper pl-9 pr-3 text-xs text-ink placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyFavorites((prev) => !prev)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              onlyFavorites
                ? 'border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                : 'border-rule bg-paper text-ink-muted hover:text-ink'
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-[#d4af61] text-[#9c7426] dark:text-[#f0c96e]' : ''}`}
              aria-hidden="true"
            />
            <span>Favourites</span>
          </button>

          <select
            aria-label="Filter by subject"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="h-9 rounded-lg border border-rule bg-paper px-3 text-xs font-medium text-ink focus:border-[#641c32] focus:outline-none cursor-pointer"
          >
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub === 'ALL' ? 'All Subjects' : sub}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bookshelf Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-rule bg-sheet/65 p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            {savedSets.length === 0 ? 'Your bookshelf is empty' : 'No books match your filters'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {savedSets.length === 0
              ? 'Generate your first study set from text, voice, PDF, or camera scan.'
              : 'Try clearing your search or switching subject filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((set, idx) => {
            const coverGrad = COVER_STYLES[idx % COVER_STYLES.length];
            const mastery = computeSetMasteryPercent(set);
            const langLabel = LANGUAGE_MAP[set.language || 'en'].label;
            const artifacts = [
              set.summary ? 'Summary' : null,
              'Rap',
              set.story ? 'Story' : null,
              set.flashcards?.length ? `${set.flashcards.length} Cards` : null,
              set.mindMap ? 'Map' : null,
              'Quiz',
            ].filter((x): x is string => Boolean(x));

            return (
              <article
                key={set.id}
                className="bookshelf-card flex flex-col justify-between rounded-2xl border border-rule bg-sheet p-4 shadow-xs transition-shadow hover:shadow-md"
              >
                <div>
                  {/* 3D Animated Leather Textbook Cover */}
                  <button
                    type="button"
                    onClick={() => onOpenSet(set, 'overview')}
                    className={`book-cover-3d relative flex h-40 w-full flex-col justify-between overflow-hidden rounded-lg rounded-l-sm bg-gradient-to-br ${coverGrad} p-4 text-left text-[#f5ebd7] shadow-[0_12px_26px_-14px_rgba(32,43,67,0.6)] cursor-pointer`}
                  >
                    {/* Gold spine groove */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/45 via-white/10 to-transparent"
                    />
                    <div className="relative z-10 flex items-center justify-between pl-2">
                      <span className="font-mono text-[10px] tracking-[0.18em] text-[#d4af61] uppercase">
                        {formatSubjectLabel(set.subject)}
                      </span>
                      <span className="font-mono text-[10px] text-[#f5ebd7]/75">{langLabel}</span>
                    </div>
                    <div className="relative z-10 pl-2">
                      {set.chapter && (
                        <p className="text-[11px] font-medium text-[#d4af61]/90">{set.chapter}</p>
                      )}
                      <h3 className="font-display line-clamp-2 text-lg font-bold leading-snug text-[#f5ebd7]">
                        {set.topic || set.rapLines[0]}
                      </h3>
                    </div>
                  </button>

                  {/* Unboxed Artifact Metadata */}
                  <p className="mt-3 text-[11px] text-ink-muted">{artifacts.join(' · ')}</p>

                  {/* Progress Bar */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>Mastery</span>
                      <span className="font-mono font-semibold tabular-nums">{mastery}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#f5ebd7] dark:bg-[#231f17]">
                      <div
                        className="h-full rounded-full bg-[#641c32]"
                        style={{ width: `${mastery}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule/80 pt-3">
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenSet(set, 'overview')}
                      className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Resume →
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskAssistant(set)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d4af61]/60 bg-[#f5ebd7]/65 dark:bg-[#231f17]/65 px-2 py-1 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] whitespace-nowrap cursor-pointer"
                      title="Chat about this book in Ask Lumen"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>Ask Lumen</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        void shareStudySetNativeOrCopy(set)
                          .then((res) =>
                            onNotify?.(
                              'ok',
                              res === 'shared'
                                ? 'Study card shared!'
                                : 'Study summary copied to clipboard.'
                            )
                          )
                          .catch(() => onNotify?.('error', 'Could not share study set.'));
                      }}
                      aria-label="Share study summary"
                      title="Share study summary"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void downloadStudyShareCardPng(set)
                          .then((filename) => onNotify?.('ok', `Saved ${filename}`))
                          .catch(() => onNotify?.('error', 'Could not create share card image.'));
                      }}
                      aria-label="Download share card PNG"
                      title="Download shareable card image"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                    >
                      <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(set.id)}
                      aria-label={set.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-[#f8efd6] dark:hover:bg-[#2d2415] cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${set.isFavorite ? 'fill-[#d4af61] text-[#9c7426] dark:text-[#f0c96e]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSet(set);
                        setEditTitle(set.topic || '');
                        setEditChapter(set.chapter || '');
                      }}
                      aria-label="Rename document"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSet(set)}
                      aria-label="Delete document"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-coral-soft hover:text-coral-err cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rename Modal */}
      {editingSet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Rename study document"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
            onClick={() => setEditingSet(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRenameSet(editingSet.id, editTitle, editChapter);
              setEditingSet(null);
            }}
            className="modal-pop relative z-10 w-full max-w-md rounded-2xl border border-rule bg-sheet p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Edit Book Details</h3>
              <button
                type="button"
                onClick={() => setEditingSet(null)}
                aria-label="Cancel rename"
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div>
              <label htmlFor="rename-title" className="text-xs font-semibold text-ink-muted">
                Title / Topic
              </label>
              <input
                id="rename-title"
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                className="mt-1 h-10 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="rename-chapter" className="text-xs font-semibold text-ink-muted">
                Chapter / Unit (optional)
              </label>
              <input
                id="rename-chapter"
                type="text"
                value={editChapter}
                onChange={(e) => setEditChapter(e.target.value)}
                placeholder="e.g., Chapter 4: Thermodynamics"
                className="mt-1 h-10 w-full rounded-xl border border-rule bg-paper px-3 text-sm text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSet(null)}
                className="min-h-[38px] rounded-lg border border-rule bg-paper px-4 text-xs font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#641c32] px-4 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteSet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm document deletion"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/45"
            onClick={() => setConfirmDeleteSet(null)}
            aria-hidden="true"
          />
          <div className="modal-pop relative z-10 w-full max-w-sm rounded-2xl border border-rule bg-sheet p-5 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">Delete this book?</h3>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              This will permanently remove{' '}
              <strong className="text-ink">
                {confirmDeleteSet.topic || formatSubjectLabel(confirmDeleteSet.subject)}
              </strong>{' '}
              along with its saved story, flashcards, mind map, and quiz history from this browser.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSet(null)}
                className="min-h-[38px] rounded-lg border border-rule bg-paper px-4 text-xs font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSet(confirmDeleteSet.id);
                  setConfirmDeleteSet(null);
                }}
                className="min-h-[38px] rounded-lg bg-coral-err px-4 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                Delete Book
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

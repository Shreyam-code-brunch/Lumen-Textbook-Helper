import { useEffect, useRef, useState } from 'react';
import { Check, Cloud, Edit3, StickyNote, Trash2 } from 'lucide-react';

interface QuickNotesPadProps {
  cloudSynced?: boolean;
  cloudNote?: string | null;
  onCloudSave?: (content: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const STORAGE_KEY = 'lumen_quick_notes_pad_v1';

export function QuickNotesPad({
  cloudSynced = false,
  cloudNote = null,
  onCloudSave,
  onNotify,
}: QuickNotesPadProps) {
  const [noteText, setNoteText] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [savedStatus, setSavedStatus] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const hydratedCloudRef = useRef<string | null>(null);
  const noteTextRef = useRef<string>(noteText);
  const cloudTimerRef = useRef<number | null>(null);

  useEffect(() => {
    noteTextRef.current = noteText;
  }, [noteText]);

  // Pull cloud note once when it arrives from Firestore without wiping local offline notes
  useEffect(() => {
    if (cloudNote === null || cloudNote === hydratedCloudRef.current) return;
    hydratedCloudRef.current = cloudNote;
    const localCurrent = noteTextRef.current;
    if (cloudNote.trim() === '' && localCurrent.trim() !== '') {
      // Preserve local offline notes when cloud scratchpad is still empty
      return;
    }
    if (cloudNote !== localCurrent) {
      setNoteText(cloudNote);
      try {
        localStorage.setItem(STORAGE_KEY, cloudNote);
      } catch {
        // ignore quota
      }
    }
  }, [cloudNote]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, noteText);
    } catch {
      // ignore quota
    }
  }, [noteText]);

  useEffect(() => {
    return () => {
      if (cloudTimerRef.current !== null) {
        window.clearTimeout(cloudTimerRef.current);
      }
    };
  }, []);

  const scheduleCloudSave = (text: string) => {
    if (!cloudSynced || !onCloudSave) return;
    if (cloudTimerRef.current !== null) {
      window.clearTimeout(cloudTimerRef.current);
    }
    cloudTimerRef.current = window.setTimeout(() => {
      hydratedCloudRef.current = text;
      onCloudSave(text);
    }, 1500);
  };

  const handleChange = (next: string) => {
    const clamped = next.slice(0, 10000);
    setNoteText(clamped);
    scheduleCloudSave(clamped);
  };

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, noteText);
      if (cloudSynced && onCloudSave) {
        if (cloudTimerRef.current !== null) {
          window.clearTimeout(cloudTimerRef.current);
        }
        hydratedCloudRef.current = noteText;
        onCloudSave(noteText);
      }
      setSavedStatus(true);
      onNotify?.('ok', cloudSynced ? 'Saved scratch notes to cloud.' : 'Saved scratch notes.');
      window.setTimeout(() => setSavedStatus(false), 2000);
    } catch {
      onNotify?.('error', 'Could not save notes.');
    }
  };

  const handleClearConfirmed = () => {
    setNoteText('');
    setConfirmClear(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    if (cloudSynced && onCloudSave) {
      if (cloudTimerRef.current !== null) {
        window.clearTimeout(cloudTimerRef.current);
      }
      hydratedCloudRef.current = '';
      onCloudSave('');
    }
    onNotify?.('ok', 'Cleared scratch pad.');
  };

  return (
    <div className="rounded-2xl border border-[#d4af61]/40 bg-gradient-to-br from-[#fffdfa] dark:from-[#161c2a] via-[#fbf6ec] dark:via-[#121722] to-[#f4ead5] p-4 shadow-[0_10px_28px_-16px_rgba(100,28,50,0.18)]">
      <div className="flex items-center justify-between border-b border-[#d4af61]/30 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#641c32] dark:text-[#f4a4b8]">
          <StickyNote className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
          <span>Quick Scratch Notes</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
            {noteText.length} chars
          </span>
          {confirmClear ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearConfirmed}
                className="rounded-md bg-coral-err px-2 py-0.5 text-[10px] font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-md border border-rule bg-paper px-2 py-0.5 text-[10px] font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!noteText.trim()) return;
                setConfirmClear(true);
              }}
              disabled={!noteText.trim()}
              title="Clear notes"
              aria-label="Clear scratch notes"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-black/5 hover:text-coral-err disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <textarea
        value={noteText}
        onChange={(e) => handleChange(e.target.value)}
        rows={4}
        maxLength={10000}
        placeholder="Jot down quick formulas, reminders, or scratch thoughts here (persists automatically)..."
        className="mt-3 w-full resize-y rounded-xl border border-rule/80 bg-[#fffdf9]/90 dark:bg-[#131823]/90 p-3 text-xs leading-relaxed text-[#202b43] dark:text-[#f3f0e8] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet focus:outline-none"
      />

      <div className="mt-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[10px] italic text-ink-muted">
          {cloudSynced && <Cloud className="h-3 w-3 text-emerald-ok" aria-hidden="true" />}
          <span>{cloudSynced ? 'Auto-synced to cloud' : 'Auto-saved in browser'}</span>
        </span>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#641c32] px-3 py-1 text-[11px] font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
        >
          {savedStatus ? <Check className="h-3 w-3 text-emerald-ok" /> : <Edit3 className="h-3 w-3 text-[#d4af61]" />}
          <span>{savedStatus ? 'Saved!' : 'Save Scratch Note'}</span>
        </button>
      </div>
    </div>
  );
}

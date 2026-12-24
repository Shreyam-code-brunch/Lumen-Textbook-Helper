import { useState, useEffect } from 'react';
import { Check, Trash2, Edit3, StickyNote } from 'lucide-react';

interface QuickNotesPadProps {
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

const STORAGE_KEY = 'lumen_quick_notes_pad_v1';

export function QuickNotesPad({ onNotify }: QuickNotesPadProps) {
  const [noteText, setNoteText] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [savedStatus, setSavedStatus] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, noteText);
    } catch {
      // ignore quota
    }
  }, [noteText]);

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, noteText);
      setSavedStatus(true);
      onNotify?.('ok', 'Saved scratch notes.');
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
    onNotify?.('ok', 'Cleared scratch pad.');
  };

  return (
    <div className="rounded-2xl border border-[#d4af61]/40 bg-gradient-to-br from-[#fffdfa] via-[#fbf6ec] to-[#f4ead5] p-4 shadow-[0_10px_28px_-16px_rgba(100,28,50,0.18)]">
      <div className="flex items-center justify-between border-b border-[#d4af61]/30 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#641c32]">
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
        onChange={(e) => setNoteText(e.target.value)}
        rows={4}
        placeholder="Jot down quick formulas, reminders, or scratch thoughts here (persists automatically)..."
        className="mt-3 w-full resize-y rounded-xl border border-rule/80 bg-[#fffdf9]/90 p-3 text-xs leading-relaxed text-[#202b43] placeholder:text-slate-400 focus:border-[#641c32] focus:bg-sheet focus:outline-none"
      />

      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-[10px] italic text-ink-muted">Auto-saved in browser</span>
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

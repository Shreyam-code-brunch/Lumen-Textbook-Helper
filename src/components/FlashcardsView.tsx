import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Volume2,
  Loader2,
  RotateCw,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Play,
  Pause,
} from 'lucide-react';
import { FlashcardItem, FlashcardRating, LANGUAGE_MAP, OutputLanguage, StudySet } from '../types/study';
import {
  fetchTtsObjectUrl,
  findMatchingVoice,
  getSpeechBcp47,
  loadSpeechVoicesAsync,
} from '../lib/speech';

interface FlashcardsViewProps {
  cards?: FlashcardItem[];
  allSets?: StudySet[];
  language: OutputLanguage;
  isGenerating: boolean;
  onGenerate: () => void;
  onRateCard: (cardId: string, rating: FlashcardRating) => void;
  onRateCardInSet?: (setId: string, cardId: string, rating: FlashcardRating) => void;
  onAskAboutCard?: (questionPrompt: string) => void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
}

function formatDueLabel(dueIso: string, reviews: number): string {
  if (!reviews) return 'New card';
  const diffMs = new Date(dueIso).getTime() - Date.now();
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  if (hours <= 0) return 'Due now';
  if (hours < 24) return `Next in ${hours}h`;
  const days = Math.round(hours / 24);
  return `Next in ${days}d`;
}

export function FlashcardsView({
  cards,
  allSets,
  language,
  isGenerating,
  onGenerate,
  onRateCard,
  onRateCardInSet,
  onAskAboutCard,
  onNotify,
}: FlashcardsViewProps) {
  const [deckMode, setDeckMode] = useState<'chapter' | 'due'>('chapter');
  const [order, setOrder] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoPauseSec, setAutoPauseSec] = useState<3 | 5>(3);
  const [autoPhase, setAutoPhase] = useState<'idle' | 'question' | 'pause' | 'answer'>('idle');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const sessionRef = useRef(0);
  const autoTimerRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  const orderedCardsRef = useRef<FlashcardItem[]>([]);

  const dueAcrossSets = useMemo(() => {
    const now = Date.now();
    const list: { compositeKey: string; card: FlashcardItem; setId: string; setLabel: string }[] = [];
    for (const s of allSets || []) {
      const label = s.topic || s.subject;
      for (const c of s.flashcards || []) {
        const dueMs = new Date(c.dueAt).getTime();
        if (Number.isNaN(dueMs) || dueMs <= now || !c.reviews) {
          list.push({ compositeKey: `${s.id}::${c.id}`, card: c, setId: s.id, setLabel: label });
        }
      }
    }
    return list;
  }, [allSets]);

  const activeEntries = useMemo(() => {
    if (deckMode === 'due') {
      return dueAcrossSets;
    }
    return (cards || []).map((c) => ({
      compositeKey: `cur::${c.id}`,
      card: c,
      setId: '',
      setLabel: '',
    }));
  }, [deckMode, dueAcrossSets, cards]);

  const dueOwnerMap = useMemo(() => {
    const map = new Map<string, { setId: string; setLabel: string; cardId: string }>();
    dueAcrossSets.forEach((x) =>
      map.set(x.compositeKey, { setId: x.setId, setLabel: x.setLabel, cardId: x.card.id })
    );
    return map;
  }, [dueAcrossSets]);

  useEffect(() => {
    const ids = activeEntries.map((e) => e.compositeKey);
    if (ids.length === 0) {
      setOrder([]);
      setIndex(0);
      return;
    }
    setOrder((prev) => {
      if (prev.length === ids.length && prev.every((id) => ids.includes(id))) {
        return prev;
      }
      // Keep existing relative order for cards that are still active (avoids jumping to 0 in Due Today)
      const kept = prev.filter((id) => ids.includes(id));
      const added = ids.filter((id) => !kept.includes(id));
      const next = [...kept, ...added];
      setIndex((currIdx) => Math.min(currIdx, Math.max(0, next.length - 1)));
      setIsFlipped(false);
      setShowHint(false);
      return next;
    });
  }, [activeEntries]);

  const stopAudio = useCallback(() => {
    sessionRef.current += 1;
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    setIsSpeaking(false);
    setIsAutoPlaying(false);
    setAutoPhase('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
      ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      ttsCacheRef.current.clear();
    };
  }, [stopAudio]);

  const entryMap = new Map(activeEntries.map((e) => [e.compositeKey, e]));
  const orderedEntries = order
    .map((id) => entryMap.get(id))
    .filter((e): e is (typeof activeEntries)[number] => Boolean(e));
  const orderedCards = orderedEntries.map((e) => e.card);
  const currentEntry = orderedEntries[index] ?? orderedEntries[0];
  const current = currentEntry?.card;

  useEffect(() => {
    indexRef.current = index;
    orderedCardsRef.current = orderedCards;
  }, [index, orderedCards]);

  const handleFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const handlePrev = useCallback(() => {
    stopAudio();
    setIsFlipped(false);
    setShowHint(false);
    setIndex((prev) => (prev - 1 + orderedCards.length) % Math.max(1, orderedCards.length));
  }, [orderedCards.length, stopAudio]);

  const handleNext = useCallback(() => {
    stopAudio();
    setIsFlipped(false);
    setShowHint(false);
    setIndex((prev) => (prev + 1) % Math.max(1, orderedCards.length));
  }, [orderedCards.length, stopAudio]);

  const handleShuffle = useCallback(() => {
    stopAudio();
    setOrder((prev) => {
      const next = prev.slice();
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    setIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    onNotify('ok', 'Shuffled your flashcard deck.');
  }, [stopAudio, onNotify]);

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
      else if (e.key === ' ') {
        e.preventDefault();
        handleFlip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, handleFlip, handleNext, handlePrev]);

  const speakOnce = useCallback(
    async (text: string, cacheKey: string, sid: number): Promise<void> => {
      const voices = await loadSpeechVoicesAsync();
      if (sessionRef.current !== sid) return;
      const voice = findMatchingVoice(voices, language);

      const runServer = () =>
        new Promise<void>(async (resolve) => {
          try {
            const url = await fetchTtsObjectUrl(text, language, ttsCacheRef.current, cacheKey);
            if (sessionRef.current !== sid) {
              resolve();
              return;
            }
            const audio = new Audio(url);
            audioRef.current = audio;
            audio.onended = () => {
              audioRef.current = null;
              resolve();
            };
            audio.onerror = () => {
              audioRef.current = null;
              resolve();
            };
            await audio.play();
          } catch {
            resolve();
          }
        });

      if (!voice) {
        await runServer();
        return;
      }

      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = voice.lang || getSpeechBcp47(language);
        utt.voice = voice;
        utt.onend = done;
        utt.onerror = () => {
          if (sessionRef.current !== sid) {
            done();
            return;
          }
          void runServer().then(done);
        };
        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utt);
        } catch {
          void runServer().then(done);
        }
      });
    },
    [language]
  );

  const waitForAuto = useCallback((ms: number, sid: number) => {
    return new Promise<boolean>((resolve) => {
      if (sessionRef.current !== sid) {
        resolve(false);
        return;
      }
      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null;
        resolve(sessionRef.current === sid);
      }, ms);
    });
  }, []);

  const handleToggleAutoPlay = useCallback(async () => {
    if (isAutoPlaying) {
      stopAudio();
      return;
    }
    if (orderedCardsRef.current.length === 0) return;

    stopAudio();
    const sid = sessionRef.current;
    setIsAutoPlaying(true);
    setIsSpeaking(true);

    let cursor = indexRef.current;
    while (sessionRef.current === sid) {
      const list = orderedCardsRef.current;
      if (list.length === 0) break;
      const card = list[cursor % list.length];
      setIndex(cursor % list.length);
      setIsFlipped(false);
      setShowHint(false);
      setAutoPhase('question');
      await speakOnce(card.front, `fc:${card.id}:f:${language}`, sid);
      if (sessionRef.current !== sid) break;

      setAutoPhase('pause');
      const okPause = await waitForAuto(autoPauseSec * 1000, sid);
      if (!okPause) break;

      setIsFlipped(true);
      setAutoPhase('answer');
      await speakOnce(card.back, `fc:${card.id}:b:${language}`, sid);
      if (sessionRef.current !== sid) break;

      const okNext = await waitForAuto(1200, sid);
      if (!okNext) break;
      cursor = (cursor + 1) % list.length;
    }

    if (sessionRef.current === sid) {
      setIsAutoPlaying(false);
      setIsSpeaking(false);
      setAutoPhase('idle');
    }
  }, [autoPauseSec, isAutoPlaying, language, speakOnce, stopAudio, waitForAuto]);

  const handleSpeak = useCallback(async () => {
    if (!current) return;
    if (isSpeaking) {
      stopAudio();
      return;
    }
    const text = isFlipped ? current.back : current.front;
    const sid = sessionRef.current + 1;
    sessionRef.current = sid;
    setIsSpeaking(true);

    await speakOnce(text, `fc:${current.id}:${isFlipped ? 'b' : 'f'}:${language}`, sid);
    if (sessionRef.current === sid) {
      setIsSpeaking(false);
    }
  }, [current, isFlipped, isSpeaking, language, speakOnce, stopAudio]);

  if (orderedCards.length === 0) {
    return (
      <section className="stagger-rise rounded-2xl border border-[#d4af61]/45 bg-[#f5ebd7]/65 p-8 text-center sm:p-10">
        <p className="text-xs font-semibold text-[#641c32]">Active Recall · Spaced Repetition</p>
        <h2 className="font-display mt-2 text-2xl font-bold text-[#202b43] sm:text-3xl">
          {deckMode === 'due' ? 'All Caught Up for Today!' : 'Build Your 3D Flashcard Deck'}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#202b43]/75">
          {deckMode === 'due'
            ? 'Every due flashcard across your saved chapters has been reviewed. Come back later as spaced-repetition intervals unlock.'
            : `Generate 6–8 flip cards from your textbook passage in ${LANGUAGE_MAP[language].shortLabel}, rate recall as Easy, Medium, or Hard, and track long-term mastery.`}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {deckMode === 'due' ? (
            <button
              type="button"
              onClick={() => setDeckMode('chapter')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#641c32] px-6 py-2.5 text-sm font-semibold text-[#f5ebd7] transition-colors hover:bg-[#481224] cursor-pointer"
            >
              <span>Back to Current Chapter</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onGenerate}
                disabled={isGenerating}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#641c32] px-6 py-2.5 text-sm font-semibold text-[#f5ebd7] transition-colors hover:bg-[#481224] disabled:opacity-65 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Creating Flashcards...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                    <span>Generate Flashcards</span>
                  </>
                )}
              </button>
              {dueAcrossSets.length > 0 && onRateCardInSet && (
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setDeckMode('due');
                    setIndex(0);
                    setIsFlipped(false);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#d4af61]/70 bg-[#fffdf9] px-5 py-2.5 text-sm font-semibold text-[#641c32] hover:bg-[#faf2e3] cursor-pointer"
                >
                  <span>Review Due Today ({dueAcrossSets.length})</span>
                </button>
              )}
            </>
          )}
        </div>
      </section>
    );
  }

  const masteredCount = orderedCards.filter((c) => c.lastRating === 'easy').length;
  const reviewedCount = orderedCards.filter((c) => c.reviews > 0).length;
  const masteryPct = Math.round((masteredCount / orderedCards.length) * 100);

  return (
    <section className="stagger-rise rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.18)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#641c32]">
            {deckMode === 'due'
              ? `Daily Due Queue · ${orderedCards.length} due across all chapters`
              : `Spaced Repetition · ${orderedCards.length} cards`}
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43]">
            Interactive 3D Flashcards
          </h2>
          {dueAcrossSets.length > 0 && onRateCardInSet && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setDeckMode('chapter');
                  setIndex(0);
                  setIsFlipped(false);
                }}
                className={`min-h-[30px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  deckMode === 'chapter'
                    ? 'border-[#641c32] bg-[#641c32] text-[#f5ebd7]'
                    : 'border-rule bg-paper text-[#202b43] hover:border-[#d4af61]'
                }`}
              >
                Current Chapter ({(cards || []).length})
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setDeckMode('due');
                  setIndex(0);
                  setIsFlipped(false);
                }}
                className={`min-h-[30px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  deckMode === 'due'
                    ? 'border-[#641c32] bg-[#641c32] text-[#f5ebd7]'
                    : 'border-[#d4af61]/70 bg-[#faf2e3] text-[#641c32] hover:bg-[#f5ebd7]'
                }`}
              >
                Due Today ({dueAcrossSets.length})
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right">
            <p className="font-mono text-sm font-bold text-[#202b43] tabular-nums">
              {masteryPct}% Mastered
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              {reviewedCount} / {orderedCards.length} reviewed
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-[#641c32]/40 hover:text-[#641c32] disabled:opacity-55 cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Regenerate</span>
          </button>
        </div>
      </div>

      {/* Mastery progress bar */}
      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#f5ebd7]">
        <div
          className="h-full rounded-full bg-[#641c32] transition-all duration-500 ease-out"
          style={{ width: `${masteryPct}%` }}
        />
      </div>

      {/* 3D Flip Card Stage */}
      {current && (
        <div className="mt-6">
          <div className="fc-scene mx-auto max-w-2xl">
            <div
              role="button"
              tabIndex={0}
              onClick={handleFlip}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleFlip();
                }
              }}
              aria-label={isFlipped ? 'Flashcard answer side. Click to flip to question.' : 'Flashcard question side. Click to reveal answer.'}
              className={`fc-inner cursor-pointer ${isFlipped ? 'is-flipped' : ''}`}
            >
              {/* Front Face */}
              <div
                aria-hidden={isFlipped}
                className="fc-face fc-front flex flex-col justify-between rounded-2xl border border-[#d4af61]/60 bg-gradient-to-br from-[#fffdf8] to-[#f5ebd7] p-6 shadow-[0_14px_34px_-18px_rgba(32,43,67,0.28)] sm:p-8"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#641c32]">
                  <span className="font-semibold">
                    {deckMode === 'due' && currentEntry && dueOwnerMap.get(currentEntry.compositeKey)
                      ? `${dueOwnerMap.get(currentEntry.compositeKey)!.setLabel} · `
                      : ''}
                    {current.concept} · Card {index + 1} / {orderedCards.length}
                  </span>
                  <span className="font-mono text-[11px] text-[#202b43]/65">
                    {formatDueLabel(current.dueAt, current.reviews)}
                  </span>
                </div>

                <p className="font-display my-6 text-center text-xl font-bold leading-snug text-[#202b43] sm:text-2xl">
                  {current.front}
                </p>

                <div className="flex items-center justify-between gap-2 text-xs text-[#202b43]/70">
                  {current.hint ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowHint((prev) => !prev);
                      }}
                      className="font-semibold text-[#641c32] hover:underline cursor-pointer"
                    >
                      {showHint ? `Hint: ${current.hint}` : 'Show hint'}
                    </button>
                  ) : (
                    <span>Prompt</span>
                  )}
                  <span className="inline-flex items-center gap-1 font-medium">
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Tap to flip
                  </span>
                </div>
              </div>

              {/* Back Face */}
              <div
                aria-hidden={!isFlipped}
                className="fc-face fc-back flex flex-col justify-between rounded-2xl border border-[#d4af61]/65 bg-gradient-to-br from-[#202b43] via-[#273452] to-[#641c32] p-6 text-[#f5ebd7] shadow-[0_16px_36px_-18px_rgba(32,43,67,0.45)] sm:p-8"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#d4af61]">
                  <span className="font-semibold">Answer · {current.concept}</span>
                  {current.lastRating && (
                    <span className="inline-flex items-center gap-1 capitalize text-[#f5ebd7]/85">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Last: {current.lastRating}
                    </span>
                  )}
                </div>

                <p className="my-6 text-center text-lg leading-relaxed text-[#f5ebd7] sm:text-xl">
                  {current.back}
                </p>

                <div className="flex items-center justify-between gap-2 text-xs text-[#f5ebd7]/75">
                  <span>Rate how well you remembered below</span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Flip back
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Spaced-Repetition Rating Controls */}
          <div className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous card"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rule bg-paper text-ink hover:border-[#202b43]/40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleShuffle}
                aria-label="Shuffle deck"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-2 text-xs font-medium text-ink hover:border-[#202b43]/40 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSpeak()}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  isSpeaking && !isAutoPlaying
                    ? 'border-[#d4af61] bg-[#f8efd6] text-[#641c32]'
                    : 'border-rule bg-paper text-ink hover:border-[#d4af61]'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSpeaking && !isAutoPlaying ? 'Stop' : 'Read Aloud'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleToggleAutoPlay()}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isAutoPlaying
                    ? 'border-[#641c32] bg-[#641c32] text-[#f5ebd7]'
                    : 'border-[#d4af61]/70 bg-[#faf2e3] text-[#641c32] hover:bg-[#f5ebd7]'
                }`}
                title="Hands-free audio review: reads prompt, pauses to recall, flips & reads answer, then advances"
              >
                {isAutoPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isAutoPlaying ? 'Stop Auto' : 'Auto Audio'}</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoPauseSec((p) => (p === 3 ? 5 : 3))}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-rule bg-paper px-2.5 py-2 font-mono text-[11px] font-semibold text-[#202b43] hover:border-[#d4af61] cursor-pointer"
                title="Toggle recall pause between question and answer"
              >
                {autoPauseSec}s pause
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next card"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rule bg-paper text-ink hover:border-[#202b43]/40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {onAskAboutCard && (
                <button
                  type="button"
                  onClick={() =>
                    onAskAboutCard(
                      `Explain this flashcard concept clearly with an example: "${current.front}" (${current.concept})`
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#d4af61]/70 bg-[#f5ebd7]/65 px-3 py-2 text-xs font-semibold text-[#641c32] hover:bg-[#f5ebd7] cursor-pointer"
                  title="Ask Lumen about this flashcard"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ask Lumen</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2" role="group" aria-label="Rate flashcard recall">
              {(['hard', 'medium', 'easy'] as FlashcardRating[]).map((rating) => {
                const styles =
                  rating === 'hard'
                    ? 'border-coral-err/40 bg-coral-soft text-coral-err hover:bg-red-100'
                    : rating === 'medium'
                      ? 'border-[#d4af61]/70 bg-[#f8efd6] text-[#7c5615] hover:bg-[#f2e2b6]'
                      : 'border-emerald-ok/40 bg-emerald-soft text-emerald-ok hover:bg-emerald-100';
                const label = rating === 'hard' ? 'Hard (6h)' : rating === 'medium' ? 'Medium (1d+)' : 'Easy (3d+)';
                return (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setIsFlipped(false);
                      setShowHint(false);
                      if (deckMode === 'due' && onRateCardInSet && currentEntry) {
                        const owner = dueOwnerMap.get(currentEntry.compositeKey);
                        if (owner) {
                          onRateCardInSet(owner.setId, owner.cardId, rating);
                        } else {
                          onRateCard(current.id, rating);
                        }
                        // In Due Today mode the rated card exits the queue automatically; no extra +1 jump needed
                        return;
                      }
                      onRateCard(current.id, rating);
                      handleNext();
                    }}
                    className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${styles}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          {isAutoPlaying && (
            <div className="mx-auto mt-3 flex max-w-2xl items-center justify-center gap-2 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] px-3 py-2 text-xs font-semibold text-[#641c32]">
              <Volume2 className="h-3.5 w-3.5 shrink-0 animate-pulse" aria-hidden="true" />
              <span>
                {autoPhase === 'question'
                  ? 'Hands-free: Reading prompt…'
                  : autoPhase === 'pause'
                    ? `Hands-free: Pause to recall (${autoPauseSec}s)…`
                    : autoPhase === 'answer'
                      ? 'Hands-free: Reading answer…'
                      : 'Hands-free review active'}
              </span>
            </div>
          )}
          <p className="mt-3 text-center text-[11px] text-ink-muted">
            Keyboard shortcuts: Space to flip · Left/Right arrows to navigate · Auto Audio reads prompt, pauses, then reads answer
          </p>
        </div>
      )}
    </section>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import { FlashcardItem, FlashcardRating, LANGUAGE_MAP, OutputLanguage } from '../types/study';
import {
  fetchTtsObjectUrl,
  findMatchingVoice,
  getSpeechBcp47,
  loadSpeechVoicesAsync,
} from '../lib/speech';

interface FlashcardsViewProps {
  cards?: FlashcardItem[];
  language: OutputLanguage;
  isGenerating: boolean;
  onGenerate: () => void;
  onRateCard: (cardId: string, rating: FlashcardRating) => void;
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
  language,
  isGenerating,
  onGenerate,
  onRateCard,
  onAskAboutCard,
  onNotify,
}: FlashcardsViewProps) {
  const [order, setOrder] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const sessionRef = useRef(0);

  useEffect(() => {
    if (!cards || cards.length === 0) {
      setOrder([]);
      setIndex(0);
      return;
    }
    setOrder((prev) => {
      const ids = cards.map((c) => c.id);
      if (prev.length === ids.length && prev.every((id) => ids.includes(id))) {
        return prev;
      }
      setIndex(0);
      setIsFlipped(false);
      setShowHint(false);
      return ids;
    });
  }, [cards]);

  const stopAudio = useCallback(() => {
    sessionRef.current += 1;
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
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
      ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      ttsCacheRef.current.clear();
    };
  }, [stopAudio]);

  const cardMap = new Map((cards || []).map((c) => [c.id, c]));
  const orderedCards = order.map((id) => cardMap.get(id)).filter((c): c is FlashcardItem => Boolean(c));
  const current = orderedCards[index] ?? orderedCards[0];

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

    const voices = await loadSpeechVoicesAsync();
    if (sessionRef.current !== sid) return;
    const voice = findMatchingVoice(voices, language);

    const runServer = async () => {
      try {
        const key = `fc:${current.id}:${isFlipped ? 'b' : 'f'}:${language}`;
        const url = await fetchTtsObjectUrl(text, language, ttsCacheRef.current, key);
        if (sessionRef.current !== sid) return;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          audioRef.current = null;
          setIsSpeaking(false);
        };
        audio.onerror = () => {
          audioRef.current = null;
          setIsSpeaking(false);
          onNotify('error', 'Could not play flashcard audio.');
        };
        await audio.play();
      } catch (err) {
        if (sessionRef.current !== sid) return;
        setIsSpeaking(false);
        onNotify('error', err instanceof Error ? err.message : 'Read-aloud failed.');
      }
    };

    if (!voice) {
      await runServer();
      return;
    }

    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = voice.lang || getSpeechBcp47(language);
    utt.voice = voice;
    utt.onend = () => setIsSpeaking(false);
    utt.onerror = () => void runServer();
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utt);
    } catch {
      void runServer();
    }
  }, [current, isFlipped, isSpeaking, language, stopAudio, onNotify]);

  if (!cards || cards.length === 0) {
    return (
      <section className="stagger-rise rounded-2xl border border-[#d4af61]/45 bg-[#f5ebd7]/65 p-8 text-center sm:p-10">
        <p className="text-xs font-semibold text-[#641c32]">Active Recall · Spaced Repetition</p>
        <h2 className="font-display mt-2 text-2xl font-bold text-[#202b43] sm:text-3xl">
          Build Your 3D Flashcard Deck
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#202b43]/75">
          Generate 6–8 flip cards from your textbook passage in {LANGUAGE_MAP[language].shortLabel},
          rate recall as Easy, Medium, or Hard, and track long-term mastery.
        </p>
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#641c32] px-6 py-2.5 text-sm font-semibold text-[#f5ebd7] transition-colors hover:bg-[#481224] disabled:opacity-65 cursor-pointer"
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
            Spaced Repetition · {orderedCards.length} cards
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43]">
            Interactive 3D Flashcards
          </h2>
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
                  isSpeaking
                    ? 'border-[#d4af61] bg-[#f8efd6] text-[#641c32]'
                    : 'border-rule bg-paper text-ink hover:border-[#d4af61]'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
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
          <p className="mt-3 text-center text-[11px] text-ink-muted">
            Keyboard shortcuts: Space to flip · Left/Right arrows to navigate
          </p>
        </div>
      )}
    </section>
  );
}

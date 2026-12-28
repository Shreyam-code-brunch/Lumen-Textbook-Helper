import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Loader2,
  Volume2,
  Sparkles,
} from 'lucide-react';
import { LANGUAGE_MAP, OutputLanguage, StoryData, StoryVisualTheme } from '../types/study';
import {
  fetchTtsObjectUrl,
  findMatchingVoice,
  getSpeechBcp47,
  loadSpeechVoicesAsync,
} from '../lib/speech';

interface StoryModeViewProps {
  story?: StoryData;
  language: OutputLanguage;
  isGenerating: boolean;
  onGenerate: () => void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
}

const SPEEDS = [0.85, 1, 1.25, 1.5] as const;

const THEME_PALETTE: Record<
  StoryVisualTheme,
  { bg: string; glow: string; stroke: string; accent: string; label: string }
> = {
  laboratory: {
    bg: 'from-[#202b43] via-[#2c3b59] to-[#641c32]',
    glow: 'rgba(212, 175, 97, 0.3)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Laboratory',
  },
  cosmos: {
    bg: 'from-[#161d31] via-[#202b43] to-[#3f1629]',
    glow: 'rgba(212, 175, 97, 0.35)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Cosmos',
  },
  botany: {
    bg: 'from-[#1f3b2e] via-[#25493a] to-[#202b43]',
    glow: 'rgba(212, 175, 97, 0.28)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Living World',
  },
  history: {
    bg: 'from-[#481224] via-[#641c32] to-[#3a2617]',
    glow: 'rgba(212, 175, 97, 0.34)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Chronicle',
  },
  commerce: {
    bg: 'from-[#202b43] via-[#2a3954] to-[#4f391b]',
    glow: 'rgba(212, 175, 97, 0.32)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Exchange',
  },
  mechanics: {
    bg: 'from-[#1c273d] via-[#283852] to-[#481224]',
    glow: 'rgba(212, 175, 97, 0.28)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Mechanics',
  },
  computing: {
    bg: 'from-[#142236] via-[#202b43] to-[#1e3a52]',
    glow: 'rgba(212, 175, 97, 0.3)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Systems',
  },
  library: {
    bg: 'from-[#481224] via-[#641c32] to-[#202b43]',
    glow: 'rgba(212, 175, 97, 0.32)',
    stroke: '#f5ebd7',
    accent: '#d4af61',
    label: 'Archive',
  },
};

function SceneIllustration({ theme }: { theme: StoryVisualTheme }) {
  const pal = THEME_PALETTE[theme] || THEME_PALETTE.library;
  return (
    <svg
      viewBox="0 0 360 210"
      className="story-ambient-drift h-full w-full"
      fill="none"
      aria-hidden="true"
    >
      {/* Subtle architectural grid lines */}
      <circle cx="180" cy="105" r="82" stroke={pal.accent} strokeOpacity="0.22" strokeWidth="1" strokeDasharray="3 5" />
      <circle cx="180" cy="105" r="56" stroke={pal.stroke} strokeOpacity="0.16" strokeWidth="1" />

      {theme === 'botany' && (
        <>
          <path d="M180 175V68" stroke={pal.accent} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M180 132C142 130 128 100 132 76C158 80 176 102 180 132Z" stroke={pal.stroke} strokeWidth="2" fill={pal.accent} fillOpacity="0.14" />
          <path d="M180 116C218 114 234 86 230 62C204 66 184 88 180 116Z" stroke={pal.stroke} strokeWidth="2" fill={pal.accent} fillOpacity="0.14" />
          <circle cx="180" cy="52" r="14" stroke={pal.accent} strokeWidth="2" fill={pal.accent} fillOpacity="0.22" className="sci-pulse-soft" />
          <path d="M110 42L134 58M250 40L226 56M180 22V34" stroke={pal.accent} strokeWidth="2" strokeLinecap="round" className="sci-flow-dash" />
          <circle cx="152" cy="86" r="3" fill={pal.stroke} className="sci-bubble-rise" />
        </>
      )}

      {theme === 'laboratory' && (
        <>
          <path d="M158 52H202M168 52V94L134 156C130 163 135 172 143 172H217C225 172 230 163 226 156L192 94V52" stroke={pal.stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M148 140H212L222 158C224 162 221 166 216 166H144C139 166 136 162 138 158L148 140Z" fill={pal.accent} fillOpacity="0.28" />
          <circle cx="168" cy="126" r="5" stroke={pal.accent} strokeWidth="1.8" className="sci-bubble-rise" />
          <circle cx="192" cy="116" r="4" stroke={pal.accent} strokeWidth="1.8" className="sci-bubble-rise" />
          <circle cx="180" cy="86" r="3" fill={pal.accent} className="sci-bubble-rise" />
        </>
      )}

      {theme === 'cosmos' && (
        <>
          <circle cx="180" cy="105" r="24" fill={pal.accent} fillOpacity="0.25" stroke={pal.accent} strokeWidth="2" className="sci-pulse-soft" />
          <ellipse cx="180" cy="105" rx="78" ry="26" transform="rotate(-16 180 105)" stroke={pal.stroke} strokeWidth="1.8" strokeOpacity="0.82" />
          <ellipse cx="180" cy="105" rx="64" ry="44" transform="rotate(28 180 105)" stroke={pal.accent} strokeWidth="1.4" strokeOpacity="0.55" />
          <g className="sci-orbit-slow">
            <circle cx="242" cy="84" r="6" fill={pal.stroke} />
            <circle cx="118" cy="122" r="4" fill={pal.accent} />
          </g>
        </>
      )}

      {theme === 'history' && (
        <>
          <path d="M116 158H244M128 74H232M138 74V158M166 74V158M194 74V158M222 74V158M120 74L180 42L240 74" stroke={pal.stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="180" cy="60" r="5" fill={pal.accent} className="sci-pulse-soft" />
          <path d="M104 166H256" stroke={pal.accent} strokeWidth="2" strokeLinecap="round" className="sci-flow-dash" />
        </>
      )}

      {theme === 'commerce' && (
        <>
          <path d="M108 160H252M124 160V120M158 160V96M192 160V110M226 160V74" stroke={pal.stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M118 110L156 84L192 98L232 60" stroke={pal.accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="sci-flow-dash" />
          <circle cx="232" cy="60" r="5" fill={pal.accent} className="sci-pulse-soft" />
          <circle cx="156" cy="84" r="4" fill={pal.stroke} />
        </>
      )}

      {theme === 'mechanics' && (
        <>
          <path d="M108 148Q180 42 252 148" stroke={pal.accent} strokeWidth="2.2" strokeDasharray="5 5" className="sci-flow-dash" />
          <circle cx="180" cy="95" r="7" fill={pal.accent} stroke={pal.stroke} strokeWidth="2" className="sci-pulse-soft" />
          <path d="M180 95H222M180 95V62" stroke={pal.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M98 148H262" stroke={pal.stroke} strokeWidth="2" strokeOpacity="0.6" strokeLinecap="round" />
        </>
      )}

      {theme === 'computing' && (
        <>
          <rect x="142" y="68" width="76" height="74" rx="10" stroke={pal.stroke} strokeWidth="2.2" fill={pal.accent} fillOpacity="0.14" />
          <rect x="160" y="86" width="40" height="38" rx="4" stroke={pal.accent} strokeWidth="1.8" />
          <path d="M160 68V52M180 68V52M200 68V52M160 142V158M180 142V158M200 142V158M142 90H122M142 120H122M218 90H238M218 120H238" stroke={pal.stroke} strokeWidth="1.8" strokeLinecap="round" className="sci-flow-dash" />
          <circle cx="180" cy="105" r="5" fill={pal.accent} className="sci-pulse-soft" />
        </>
      )}

      {theme === 'library' && (
        <>
          <path d="M180 64C158 54 128 56 112 68V154C128 142 158 140 180 150C202 140 232 142 248 154V68C232 56 202 54 180 64Z" stroke={pal.stroke} strokeWidth="2.2" fill={pal.accent} fillOpacity="0.14" strokeLinejoin="round" />
          <path d="M180 64V150" stroke={pal.accent} strokeWidth="2" />
          <path d="M126 88H164M126 106H160M196 88H234M196 106H230" stroke={pal.stroke} strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round" className="sci-flow-dash" />
        </>
      )}
    </svg>
  );
}

export function StoryModeView({
  story,
  language,
  isGenerating,
  onGenerate,
  onNotify,
}: StoryModeViewProps) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [speed, setSpeed] = useState<number>(1);

  const sessionRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const timerRef = useRef<number | null>(null);

  const stopPlayback = useCallback(() => {
    sessionRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.src = '';
      } catch {
        // Ignore pause errors
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    setIsPlaying(false);
    setIsLoadingAudio(false);
  }, []);

  useEffect(() => {
    setSceneIndex(0);
    stopPlayback();
    ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    ttsCacheRef.current.clear();
  }, [story?.createdAt, stopPlayback]);

  useEffect(() => {
    return () => {
      stopPlayback();
      ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      ttsCacheRef.current.clear();
    };
  }, [stopPlayback]);

  const playFromScene = useCallback(
    async (startIdx: number) => {
      if (!story || story.scenes.length === 0) return;
      stopPlayback();
      const sessionId = sessionRef.current + 1;
      sessionRef.current = sessionId;
      const targetLang = story.language || language;
      const abortController = new AbortController();
      abortRef.current = abortController;

      setIsPlaying(true);

      const voices = await loadSpeechVoicesAsync();
      if (sessionRef.current !== sessionId) return;
      const matchedVoice = findMatchingVoice(voices, targetLang);

      const runScene = async (idx: number) => {
        if (sessionRef.current !== sessionId) return;
        if (idx >= story.scenes.length) {
          setIsPlaying(false);
          setIsLoadingAudio(false);
          return;
        }
        setSceneIndex(idx);
        const scene = story.scenes[idx];

        const advance = () => {
          if (sessionRef.current !== sessionId) return;
          timerRef.current = window.setTimeout(() => {
            void runScene(idx + 1);
          }, 320);
        };

        const runServerTts = async () => {
          const key = `story:${story.createdAt}:${idx}`;
          if (!ttsCacheRef.current.has(key)) setIsLoadingAudio(true);
          try {
            const url = await fetchTtsObjectUrl(
              scene.narration,
              targetLang,
              ttsCacheRef.current,
              key,
              abortController.signal
            );
            if (sessionRef.current !== sessionId) return;
            setIsLoadingAudio(false);

            const audio = new Audio(url);
            audio.playbackRate = speed;
            audioRef.current = audio;
            audio.onended = () => {
              activeCleanup();
              advance();
            };
            audio.onerror = () => {
              activeCleanup();
              setIsPlaying(false);
              setIsLoadingAudio(false);
              onNotify('error', 'Could not play scene narration audio.');
            };
            const activeCleanup = () => {
              audioRef.current = null;
            };
            await audio.play();
          } catch (err) {
            if (sessionRef.current !== sessionId) return;
            if (err instanceof DOMException && err.name === 'AbortError') return;
            setIsLoadingAudio(false);
            setIsPlaying(false);
            onNotify('error', err instanceof Error ? err.message : 'Story narration failed.');
          }
        };

        if (!matchedVoice) {
          await runServerTts();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(scene.narration);
        utterance.lang = matchedVoice.lang || getSpeechBcp47(targetLang);
        utterance.voice = matchedVoice;
        utterance.rate = speed;
        utterance.onend = advance;
        utterance.onerror = () => {
          if (sessionRef.current !== sessionId) return;
          try {
            window.speechSynthesis.cancel();
          } catch {
            // Ignore cancel errors
          }
          void runServerTts();
        };

        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utterance);
        } catch {
          void runServerTts();
        }
      };

      void runScene(startIdx);
    },
    [story, language, speed, stopPlayback, onNotify]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  if (!story) {
    return (
      <section className="stagger-rise rounded-2xl border border-[#d4af61]/45 bg-gradient-to-br from-[#641c32] via-[#4c1527] to-[#202b43] p-8 text-[#f5ebd7] shadow-[0_18px_48px_-20px_rgba(32,43,67,0.48)] sm:p-10">
        <div className="mx-auto max-w-xl text-center">
          <p className="text-xs font-medium tracking-[0.2em] text-[#d4af61] uppercase">
            Lumen Story Mode
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#f5ebd7]">
            Turn Your Chapter Into a 60-Second Story
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#f5ebd7]/80">
            Generate a 4–6 scene narrated story with illustrated frames and a clear concept wrap-up
            in {LANGUAGE_MAP[language].shortLabel}. Every fact stays strictly grounded in your
            uploaded textbook excerpt.
          </p>
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#d4af61]/70 bg-[#d4af61] px-6 py-2.5 text-sm font-bold text-[#202b43] transition-all hover:bg-[#e1c074] disabled:opacity-65 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Crafting 60-Second Story...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Generate Cinematic Story</span>
              </>
            )}
          </button>
        </div>
      </section>
    );
  }

  const activeScene = story.scenes[sceneIndex] ?? story.scenes[0];
  const palette = THEME_PALETTE[activeScene.visualTheme] || THEME_PALETTE.library;
  const progressPct = ((sceneIndex + 1) / story.scenes.length) * 100;

  return (
    <section className="stagger-rise overflow-hidden rounded-2xl border border-[#d4af61]/45 bg-[#202b43] text-[#f5ebd7] shadow-[0_20px_50px_-24px_rgba(32,43,67,0.55)]">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4af61]/25 bg-[#481224]/70 px-5 py-4 sm:px-7">
        <div>
          <p className="text-xs font-medium text-[#d4af61]">
            Lumen Story Mode · {story.scenes.length} Scenes · ~{story.estimatedSeconds}s narration
          </p>
          <h2 className="font-display mt-0.5 text-xl font-bold text-[#f5ebd7] sm:text-2xl">
            {story.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            stopPlayback();
            onGenerate();
          }}
          disabled={isGenerating}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#d4af61]/45 bg-[#f5ebd7]/10 px-3.5 py-1.5 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 disabled:opacity-55 whitespace-nowrap cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Rewriting...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Regenerate Story</span>
            </>
          )}
        </button>
      </div>

      {/* Main cinematic stage */}
      <div
        key={`${story.createdAt}-${activeScene.id || sceneIndex}`}
        className={`story-scene-enter grid grid-cols-1 lg:grid-cols-12 bg-gradient-to-br ${palette.bg}`}
      >
        <div className="relative flex min-h-[240px] items-center justify-center overflow-hidden p-6 lg:col-span-6 lg:min-h-[320px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 48%, ${palette.glow} 0%, transparent 66%)`,
            }}
          />
          <SceneIllustration theme={activeScene.visualTheme} />
          <div className="absolute left-5 bottom-4 right-5 flex items-center justify-between gap-2 text-xs text-[#f5ebd7]/80">
            <span>{palette.label}</span>
            <span className="font-mono tabular-nums">
              Scene {activeScene.sceneNumber} / {story.scenes.length}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5 border-t border-[#d4af61]/20 bg-[#1a2234]/65 p-6 lg:col-span-6 lg:border-t-0 lg:border-l sm:p-7">
          <div>
            <p className="text-xs font-medium text-[#d4af61]">
              Key concept: {activeScene.keyConcept}
            </p>
            <h3 className="font-display mt-1.5 text-2xl font-bold leading-tight text-[#f5ebd7]">
              {activeScene.title}
            </h3>
            <p className="mt-4 text-[16px] leading-relaxed text-[#f5ebd7]/95 sm:text-[17px]">
              {activeScene.narration}
            </p>
            {activeScene.visualDescription && (
              <p className="mt-4 border-t border-[#d4af61]/20 pt-3 text-xs leading-relaxed text-[#f5ebd7]/70 italic">
                Visual frame: {activeScene.visualDescription}
              </p>
            )}
          </div>

          {/* Playback controls */}
          <div className="space-y-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f5ebd7]/15">
              <div
                className="h-full rounded-full bg-[#d4af61] transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopPlayback();
                    setSceneIndex((prev) => Math.max(0, prev - 1));
                  }}
                  disabled={sceneIndex === 0}
                  aria-label="Previous scene"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d4af61]/35 bg-[#f5ebd7]/10 text-[#f5ebd7] hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying || isLoadingAudio) {
                      stopPlayback();
                    } else {
                      void playFromScene(sceneIndex);
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#d4af61] px-4 py-2 text-xs font-bold text-[#202b43] transition-colors hover:bg-[#e1c074] cursor-pointer"
                >
                  {isLoadingAudio ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Preparing Voice...</span>
                    </>
                  ) : isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause Story</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play Narration</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void playFromScene(0)}
                  aria-label="Replay story from beginning"
                  title="Replay from scene 1"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d4af61]/35 bg-[#f5ebd7]/10 text-[#f5ebd7] hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopPlayback();
                    setSceneIndex((prev) => Math.min(story.scenes.length - 1, prev + 1));
                  }}
                  disabled={sceneIndex === story.scenes.length - 1}
                  aria-label="Next scene"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d4af61]/35 bg-[#f5ebd7]/10 text-[#f5ebd7] hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-[#d4af61]/30 bg-[#141a29] p-0.5 text-xs">
                <Volume2 className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                      speed === s
                        ? 'bg-[#d4af61] text-[#202b43]'
                        : 'text-[#f5ebd7]/75 hover:text-[#f5ebd7]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scene selector dots */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[#d4af61]/20 bg-[#1a2234] px-5 py-3 sm:px-7">
        {story.scenes.map((scene, idx) => (
          <button
            key={scene.id || `scene-${idx}`}
            type="button"
            onClick={() => {
              stopPlayback();
              setSceneIndex(idx);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              idx === sceneIndex
                ? 'bg-[#641c32] text-[#f5ebd7] border border-[#d4af61]/55'
                : 'text-[#f5ebd7]/65 hover:text-[#f5ebd7] hover:bg-[#f5ebd7]/10 dark:hover:bg-[#2b251b]/10 border border-transparent'
            }`}
          >
            {idx + 1}. {scene.title}
          </button>
        ))}
      </div>

      {/* Concept Explanation Wrap-up */}
      <div className="border-t border-[#d4af61]/30 bg-[#f5ebd7] dark:bg-[#231f17] px-5 py-5 text-[#202b43] dark:text-[#f3f0e8] sm:px-7">
        <div className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              The Academic Concept Behind the Story
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#202b43]/90 dark:text-[#eef0f6]">
              {story.conceptExplanation}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

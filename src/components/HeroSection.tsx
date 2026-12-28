import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, BookOpen, LayoutGrid } from 'lucide-react';

interface HeroSectionProps {
  settled?: boolean;
  onStartClick: () => void;
  onQuickSampleClick: () => void;
  onBrowseSubjectsClick?: () => void;
}

interface HeroSlide {
  src: string;
  label: string;
  alt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    src: '/src/assets/images/notebook_bio_econ_geo_hist_1797741207168.jpg',
    label: 'Biology · Economics · Geography · History',
    alt: 'Open dot-grid notebook with cell diagram, supply and demand curve, globe, and scroll sketches',
  },
  {
    src: '/src/assets/images/notebook_maths_physics_1797728235362.jpg',
    label: 'Maths · Physics',
    alt: 'Open dot-grid notebook with parabola tangent graph, vector triangle, refracting prism, sine wave, and pendulum sketches',
  },
  {
    src: '/src/assets/images/notebook_chemistry_bio_1797728238966.jpg',
    label: 'Chemistry · Biology',
    alt: 'Open dot-grid notebook with benzene ring molecule, conical flask, DNA double helix, and Bohr atom sketches',
  },
  {
    src: '/src/assets/images/notebook_commerce_accounts_1797728237877.jpg',
    label: 'Accountancy · Business Studies',
    alt: 'Open dot-grid notebook with debit credit balance sheet, coin stack, ledger, org pyramid, and bar and pie charts',
  },
  {
    src: '/src/assets/images/notebook_cs_geography_1797728238789.jpg',
    label: 'Computer Science · Geography',
    alt: 'Open dot-grid notebook with binary search tree, microchip circuit traces, topographic contour map, and compass rose',
  },
  {
    src: '/src/assets/images/notebook_history_literature_1797728237783.jpg',
    label: 'History · Civics · Literature',
    alt: 'Open dot-grid notebook with classical fluted column, timeline, feather quill and inkwell, and civic dome sketches',
  },
];

function shuffleSlides(items: HeroSlide[]): HeroSlide[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SLOT_WORDS: { label: string; bg: string; fg: string }[] = [
  { label: 'Your Summary.', bg: '#bbf7d0', fg: '#182230' },
  { label: 'Your Rap.', bg: '#bae6fd', fg: '#182230' },
  { label: 'Your Revision sheet.', bg: '#fde68a', fg: '#182230' },
  { label: 'Your Quiz.', bg: '#fecaca', fg: '#182230' },
  { label: 'Your Visuals.', bg: '#e5e7eb', fg: '#182230' },
  { label: 'Your Recall Modes.', bg: '#b6f3ee', fg: '#182230' },
  { label: 'Your Assistant.', bg: '#ffbfa8', fg: '#182230' },
  { label: 'Your Notes.', bg: '#6e3f1f', fg: '#fffdf9' },
  // Duplicate first item for a completely seamless infinite loop reset
  { label: 'Your Summary.', bg: '#bbf7d0', fg: '#182230' },
];

export function HeroSection({
  settled = true,
  onStartClick,
  onQuickSampleClick,
  onBrowseSubjectsClick,
}: HeroSectionProps) {
  const slides = useMemo(() => shuffleSlides(HERO_SLIDES), []);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!settled || isPaused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [settled, isPaused, slides.length]);

  const currentSlide = slides[activeSlide] ?? slides[0];
  const allFailed = slides.every((slide) => failedSrcs[slide.src]);

  return (
    <section id="top" className="no-print mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-6 lg:px-8 lg:pt-14 lg:pb-12">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
        <div
          key={settled ? 'hero-text-settled' : 'hero-text-wait'}
          className={`flex flex-col justify-center lg:col-span-6 ${
            settled ? 'hero-land-text' : 'opacity-0'
          }`}
        >
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-ink-muted">
              Every concept, a brighter idea
            </p>
            <p className="font-display text-xs font-semibold tracking-[0.16em] text-[#641c32] dark:text-[#f4a4b8] uppercase sm:text-[13px]">
              Understand. Remember. Master.
            </p>
          </div>

          <h1 className="font-display mt-4 text-[clamp(1.75rem,3.6vw,3.1rem)] leading-[1.12] font-bold tracking-tight text-ink">
            <span className="block">Your Textbook.</span>
            <span
              className="hero-slot-window relative mt-1 block h-[1.48em] overflow-hidden"
              aria-live="off"
            >
              <span className="hero-slot-track flex flex-col">
                {SLOT_WORDS.map((item, idx) => (
                  <span
                    key={`${item.label}-${idx}`}
                    className="flex h-[1.48em] items-center whitespace-nowrap"
                  >
                    <span
                      className="inline-block rounded-xl px-2.5 py-0.5 leading-[1.15]"
                      style={{ backgroundColor: item.bg, color: item.fg }}
                    >
                      {item.label}
                    </span>
                  </span>
                ))}
              </span>
            </span>
            <span className="mt-1 block">
              <span className="marker-underline">Your Memory.</span>
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-[17px]">
            Transform textbook content into intelligent notes, interactive quizzes and personalized revision.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartClick}
              className="btn-glow inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cobalt px-6 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-cobalt-hover hover:-translate-y-[1px] active:scale-[0.985] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Paste a Paragraph</span>
              <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickSampleClick}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rule bg-sheet px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Try a Sample Paragraph</span>
            </button>
          </div>

          {onBrowseSubjectsClick && (
            <button
              type="button"
              onClick={onBrowseSubjectsClick}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-xl border border-[#d4af61]/60 bg-[#f8efd6]/55 dark:bg-[#272013]/55 px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:bg-[#f8efd6] dark:hover:bg-[#2d2415] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8] shrink-0" aria-hidden="true" />
              <span>Subject Desks (Literature, History, Geo &amp; Commerce) — in Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8] shrink-0" aria-hidden="true" />
            </button>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-ink-muted">
            <span>Any subject or topic</span>
            <span aria-hidden="true">·</span>
            <span>English, বাংলা &amp; हिन्दी output</span>
            <span aria-hidden="true">·</span>
            <span>Auto-classified from your text</span>
          </div>
        </div>

        <div
          key={settled ? 'hero-media-settled' : 'hero-media-wait'}
          className={`flex flex-col lg:col-span-6 ${settled ? 'hero-land-media' : 'opacity-0'}`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
        >
          <div className="relative aspect-[3/2] w-full flex-1 overflow-hidden rounded-2xl border border-rule bg-sheet shadow-[0_8px_28px_-14px_rgba(24,34,48,0.14)]">
            {!allFailed ? (
              slides.map((slide, idx) => {
                const isActive = idx === activeSlide;
                const isFailed = Boolean(failedSrcs[slide.src]);
                if (isFailed) return null;
                return (
                  <img
                    key={slide.src}
                    src={slide.src}
                    alt={slide.alt}
                    aria-hidden={!isActive}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedSrcs((prev) => ({ ...prev, [slide.src]: true }))
                    }
                    className={`absolute inset-0 h-full w-full object-cover transition-[opacity,filter] duration-[450ms] ease-out will-change-[opacity,filter] ${
                      isActive
                        ? 'z-10 opacity-100 blur-0'
                        : 'pointer-events-none z-0 opacity-0 blur-[1px]'
                    }`}
                  />
                );
              })
            ) : (
              <div className="flex h-full min-h-[240px] w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-cobalt-soft via-paper to-marigold-soft p-8 text-center">
                <BookOpen className="h-10 w-10 text-cobalt" aria-hidden="true" />
                <p className="font-display text-lg font-semibold text-ink">
                  Any Paragraph, Automatically Classified
                </p>
                <p className="max-w-xs text-sm text-ink-muted">
                  From dense textbook chapters to a 4-line rap, 3 revision notes, and a live quiz.
                </p>
              </div>
            )}
          </div>

          {!allFailed && (
            <div className="mt-2.5 flex items-center justify-between gap-3 px-1">
              <p className="truncate text-xs font-medium text-ink-muted transition-opacity duration-300">
                {currentSlide.label}
              </p>
              <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Choose subject spread">
                {slides.map((slide, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <button
                      key={slide.src}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Show ${slide.label}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        isActive
                          ? 'w-5 bg-cobalt'
                          : 'w-2 bg-rule hover:bg-cobalt/50'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

interface LumenIntroProps {
  onComplete: () => void;
}

type IntroPhase = 'idle' | 'opening' | 'morphing' | 'fading';

type FloatingItem = {
  id: string;
  label?: string;
  kind?: 'text' | 'globe' | 'graph' | 'dna';
  left: string;
  delay: string;
  duration: string;
  driftX: string;
  size: string;
  peakOpacity: string;
};

const FLOATING_TERMS: FloatingItem[] = [
  // Wave A (science, maths & humanities)
  { id: 'emc2', label: 'E=mc²', left: '50%', delay: '-0.4s', duration: '12s', driftX: '-152px', size: 'text-xs sm:text-sm', peakOpacity: '0.84' },
  { id: 'ai', label: 'AI', left: '50%', delay: '-1.6s', duration: '12s', driftX: '-88px', size: 'text-xs sm:text-sm font-mono font-bold tracking-widest', peakOpacity: '0.88' },
  { id: 'dna', label: 'DNA', kind: 'dna', left: '50%', delay: '-2.8s', duration: '12s', driftX: '-10px', size: 'text-xs sm:text-sm', peakOpacity: '0.86' },
  { id: 'force', label: 'Force', left: '50%', delay: '-1.1s', duration: '12s', driftX: '78px', size: 'text-xs sm:text-sm', peakOpacity: '0.82' },
  { id: 'globe', kind: 'globe', left: '50%', delay: '-2.2s', duration: '12s', driftX: '148px', size: 'text-sm', peakOpacity: '0.82' },
  { id: 'supply', label: 'Supply', left: '50%', delay: '-0.1s', duration: '12s', driftX: '118px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.78' },

  // Wave B (biology, commerce, literature & physics)
  { id: 'respiration', label: 'Respiration', left: '50%', delay: '-3.7s', duration: '12s', driftX: '-136px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.8' },
  { id: 'sigma', label: 'Σ', left: '50%', delay: '-4.9s', duration: '12s', driftX: '-64px', size: 'text-lg sm:text-xl', peakOpacity: '0.82' },
  { id: 'poetry', label: 'Poetry', left: '50%', delay: '-4.1s', duration: '12s', driftX: '18px', size: 'text-sm sm:text-base italic', peakOpacity: '0.8' },
  { id: 'fma', label: 'F=ma', left: '50%', delay: '-5.5s', duration: '12s', driftX: '92px', size: 'text-xs sm:text-sm font-mono', peakOpacity: '0.82' },
  { id: 'demand', label: 'Demand', left: '50%', delay: '-3.3s', duration: '12s', driftX: '156px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.76' },
  { id: 'revolution', label: 'Revolution', left: '50%', delay: '-5.9s', duration: '12s', driftX: '-116px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.76' },

  // Wave C (history, chemistry, coding & grammar)
  { id: 'year1857', label: '1857', left: '50%', delay: '-6.8s', duration: '12s', driftX: '-144px', size: 'text-xs sm:text-sm font-mono tabular-nums', peakOpacity: '0.8' },
  { id: 'chemeq', label: '2H₂ + O₂ → 2H₂O', left: '50%', delay: '-8.0s', duration: '12s', driftX: '-58px', size: 'text-[10px] sm:text-xs font-mono', peakOpacity: '0.84' },
  { id: 'graph', kind: 'graph', left: '50%', delay: '-7.3s', duration: '12s', driftX: '28px', size: 'text-sm', peakOpacity: '0.84' },
  { id: 'python', label: 'Python', left: '50%', delay: '-8.5s', duration: '12s', driftX: '104px', size: 'text-[11px] sm:text-xs font-mono', peakOpacity: '0.8' },
  { id: 'monsoon', label: 'Monsoon', left: '50%', delay: '-6.4s', duration: '12s', driftX: '154px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.76' },
  { id: 'grammar', label: 'Grammar', left: '50%', delay: '-7.6s', duration: '12s', driftX: '-102px', size: 'text-[11px] sm:text-xs italic', peakOpacity: '0.76' },

  // Wave D (accounts, web dev & economics)
  { id: 'credit', label: 'Debit · Credit', left: '50%', delay: '-9.4s', duration: '12s', driftX: '-128px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.76' },
  { id: 'htmlcss', label: 'HTML / CSS', left: '50%', delay: '-10.5s', duration: '12s', driftX: '-48px', size: 'text-[10px] sm:text-xs font-mono', peakOpacity: '0.8' },
  { id: 'gdp', label: 'GDP', left: '50%', delay: '-9.9s', duration: '12s', driftX: '26px', size: 'text-xs sm:text-sm font-mono', peakOpacity: '0.78' },
  { id: 'java', label: 'Java', left: '50%', delay: '-11.1s', duration: '12s', driftX: '98px', size: 'text-[11px] sm:text-xs font-mono', peakOpacity: '0.8' },
  { id: 'shares', label: 'Shares', left: '50%', delay: '-10.2s', duration: '12s', driftX: '146px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.74' },
  { id: 'atom', label: 'Atom', left: '50%', delay: '-11.6s', duration: '12s', driftX: '-86px', size: 'text-[11px] sm:text-xs', peakOpacity: '0.78' },
];

const ORBIT_PARTICLES = [
  { angle: '0deg', radius: 'clamp(138px, 34vw, 218px)', size: '4px', delay: '0s', duration: '11s' },
  { angle: '45deg', radius: 'clamp(124px, 30vw, 198px)', size: '3px', delay: '-1.5s', duration: '13s' },
  { angle: '90deg', radius: 'clamp(146px, 36vw, 228px)', size: '5px', delay: '-3.2s', duration: '15s' },
  { angle: '135deg', radius: 'clamp(130px, 31vw, 206px)', size: '3px', delay: '-4.8s', duration: '12s' },
  { angle: '180deg', radius: 'clamp(142px, 35vw, 222px)', size: '4px', delay: '-6.4s', duration: '14s' },
  { angle: '225deg', radius: 'clamp(128px, 31vw, 202px)', size: '3.5px', delay: '-7.9s', duration: '12.5s' },
  { angle: '270deg', radius: 'clamp(148px, 37vw, 234px)', size: '4.5px', delay: '-9.1s', duration: '16s' },
  { angle: '315deg', radius: 'clamp(132px, 32vw, 210px)', size: '3px', delay: '-10.2s', duration: '13.5s' },
];

const FEATURE_PAGES = [
  { cls: 'lumen-cin-leaf-1', num: '01', title: 'Smart Summary', subtitle: 'Clear chapter overview', accent: '#15803d', barW: '86%' },
  { cls: 'lumen-cin-leaf-2', num: '02', title: 'Key Concepts', subtitle: 'Auto-classified terms', accent: '#1d4ed8', barW: '74%' },
  { cls: 'lumen-cin-leaf-3', num: '03', title: 'Educational Rap', subtitle: '4-bar rhythmic memory', accent: '#0369a1', barW: '92%' },
  { cls: 'lumen-cin-leaf-4', num: '04', title: 'Visual Diagrams', subtitle: 'Flows, curves & cycles', accent: '#b45309', barW: '78%' },
  { cls: 'lumen-cin-leaf-5', num: '05', title: 'Smart Notes', subtitle: '3-bullet cheat sheet', accent: '#6e3f1f', barW: '84%' },
  { cls: 'lumen-cin-leaf-6', num: '06', title: 'Interactive Quiz', subtitle: 'Instant recall feedback', accent: '#b91c1c', barW: '80%' },
];

function FloatingGlyph({ item }: { item: FloatingItem }) {
  if (item.kind === 'globe') {
    return (
      <svg viewBox="0 0 28 28" className="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="14" cy="14" r="10.5" />
        <ellipse cx="14" cy="14" rx="4.8" ry="10.5" />
        <path d="M4.2 10.5h19.6M4.2 17.5h19.6M3.5 14h21" />
      </svg>
    );
  }
  if (item.kind === 'graph') {
    return (
      <svg viewBox="0 0 34 24" className="h-5 w-7 sm:h-6 sm:w-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h28" opacity="0.65" />
        <path d="M6 17l7-6 5 3 10-9" />
        <circle cx="28" cy="5" r="1.8" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (item.kind === 'dna') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 22 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M5 2c0 6 12 6 12 10S5 16 5 22" />
          <path d="M17 2c0 6-12 6-12 10s12 4 12 10" opacity="0.78" />
          <path d="M7.5 6h7M8.5 12h5M7.5 18h7" opacity="0.65" />
        </svg>
        <span>{item.label}</span>
      </span>
    );
  }
  return <span>{item.label}</span>;
}

export function LumenIntro({ onComplete }: LumenIntroProps) {
  const [phase, setPhase] = useState<IntroPhase>('idle');
  const timersRef = useRef<number[]>([]);
  const completedRef = useRef(false);

  const finishImmediately = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    onComplete();
  }, [onComplete]);

  const handleAwaken = useCallback(() => {
    if (phase !== 'idle') return;
    setPhase('opening');

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const t = window.setTimeout(() => {
        setPhase('fading');
        const t2 = window.setTimeout(finishImmediately, 200);
        timersRef.current.push(t2);
      }, 220);
      timersRef.current.push(t);
      return;
    }

    // Complete 3–4s sequence: open cover + 6 sequential feature pages (0–2.45s) -> golden rays morph (2.45–3.15s) -> fade out into dashboard (3.15–3.55s)
    const tMorph = window.setTimeout(() => setPhase('morphing'), 2450);
    const tFade = window.setTimeout(() => setPhase('fading'), 3080);
    const tDone = window.setTimeout(finishImmediately, 3550);
    timersRef.current.push(tMorph, tFade, tDone);
  }, [phase, finishImmediately]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishImmediately();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, [finishImmediately]);

  const isStarted = phase !== 'idle';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lumen introductory animation"
      className={`lumen-intro-backdrop fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden px-4 py-9 sm:px-6 sm:py-12 transition-opacity duration-500 ease-out ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Warm academic radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 56% 52% at 50% 50%, rgba(242, 194, 122, 0.34) 0%, rgba(138, 86, 40, 0.18) 46%, rgba(22, 11, 6, 0.56) 100%)',
        }}
      />

      {/* Top Brand Title */}
      <div
        className={`relative z-20 flex flex-col items-center text-center transition-all duration-700 ${
          phase === 'morphing' || phase === 'fading'
            ? 'opacity-0 -translate-y-3'
            : phase === 'opening'
              ? 'opacity-65'
              : 'opacity-100'
        }`}
      >
        <h1 className="font-display text-4xl font-bold tracking-[-0.025em] text-[#fdf2dc] sm:text-5xl lg:text-[62px] lumen-intro-title">
          Lumen
        </h1>
        <p className="mt-2 text-[11px] font-medium tracking-[0.28em] text-[#f2dfb9]/90 uppercase sm:text-[13px]">
          Every concept, a brighter idea
        </p>
        <p className="mt-2 text-xs font-medium tracking-[0.14em] text-[#f0d896]/90 sm:text-sm">
          Understand. Remember. Master.
        </p>
      </div>

      {/* Center Interactive 3D Book Stage */}
      <div className="relative z-10 flex w-full max-w-3xl flex-1 items-center justify-center my-2">
        {/* Soft golden light aura */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1/2 h-64 w-[420px] max-w-[92vw] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-all duration-700 ${
            phase === 'morphing'
              ? 'scale-[2.2] opacity-95'
              : phase === 'opening'
                ? 'scale-125 opacity-90'
                : 'opacity-75 lumen-aura-pulse'
          }`}
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(252, 212, 134, 0.62) 0%, rgba(212, 146, 66, 0.28) 52%, transparent 78%)',
          }}
        />

        {/* Orbiting antique gold dust particles */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1/2 h-0 w-0 transition-opacity duration-500 ${
            phase === 'morphing' || phase === 'fading' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {ORBIT_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="lumen-orbit-particle"
              style={
                {
                  '--orbit-angle': p.angle,
                  '--orbit-radius': p.radius,
                  '--orbit-size': p.size,
                  animationDelay: p.delay,
                  animationDuration: p.duration,
                } as CSSProperties
              }
            />
          ))}
        </div>

        {/* Floating academic equations, DNA, symbols, graphs & literary terms */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-[-6%] bottom-[34%] z-20 overflow-visible transition-opacity duration-500 ${
            phase === 'idle' ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {FLOATING_TERMS.map((item) => (
            <span
              key={item.id}
              className={`lumen-float-term font-display font-semibold tracking-wide text-[#f6dca8] whitespace-nowrap select-none ${item.size}`}
              style={
                {
                  left: item.left,
                  animationDelay: item.delay,
                  animationDuration: item.duration,
                  '--drift-x': item.driftX,
                  '--peak-opacity': item.peakOpacity,
                } as CSSProperties
              }
            >
              <FloatingGlyph item={item} />
            </span>
          ))}
        </div>

        {/* Clickable 3D Book (closed -> opens smoothly -> 6 sequential feature pages -> golden morph) */}
        <button
          type="button"
          onClick={handleAwaken}
          disabled={isStarted}
          aria-label="Open the Lumen book to enter the dashboard"
          className={`group relative z-10 border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#f2d39c] ${
            isStarted ? 'cursor-default' : 'cursor-pointer lumen-book-float'
          }`}
        >
          <div className="lumen-cin-scene">
            <div
              className={`lumen-cin-book ${
                phase === 'opening'
                  ? 'is-opening'
                  : phase === 'morphing' || phase === 'fading'
                    ? 'is-opening is-morphing'
                    : ''
              }`}
            >
              {/* Soft ground shadow */}
              <div className="lumen-cin-shadow" aria-hidden="true" />

              {/* Back burgundy hardcover */}
              <div className="lumen-cin-back-cover" aria-hidden="true" />

              {/* Thick cream page block behind the right pages */}
              <div className="lumen-cin-page-block" aria-hidden="true" />

              {/* Left inner endpaper / fixed summary base once cover swings open */}
              <div className="lumen-cin-left-base" aria-hidden="true">
                <div className="flex h-full flex-col justify-between p-4 sm:p-5 text-left">
                  <div>
                    <p className="font-mono text-[9px] font-semibold tracking-[0.2em] text-[#7c2d23] uppercase">
                      Lumen Edition
                    </p>
                    <p className="font-display mt-1 text-base sm:text-lg font-bold text-[#3f1610]">
                      Your Study Studio
                    </p>
                    <div className="mt-3 space-y-1.5">
                      <div className="h-[2.5px] w-full rounded-full bg-[#cfc0a8]" />
                      <div className="h-[2.5px] w-[88%] rounded-full bg-[#d9ccb6]" />
                      <div className="h-[2.5px] w-[92%] rounded-full bg-[#cfc0a8]" />
                      <div className="h-[2.5px] w-[62%] rounded-full bg-[#d9ccb6]" />
                    </div>
                  </div>
                  <svg viewBox="0 0 120 26" className="h-6 w-full" fill="none">
                    <path d="M2 18 C 24 2, 46 22, 68 12 C 88 2, 104 16, 118 5" stroke="#7c2d23" strokeWidth="1.8" strokeLinecap="round" />
                    <circle cx="68" cy="12" r="2.8" fill="#c89b4a" />
                  </svg>
                </div>
              </div>

              {/* Right underlying final page */}
              <div className="lumen-cin-right-base" aria-hidden="true">
                <div className="flex h-full flex-col items-center justify-center p-4 sm:p-5 text-center">
                  <span className="font-mono text-[9px] font-semibold tracking-[0.22em] text-[#8b5e2a] uppercase">
                    Ready to Begin
                  </span>
                  <p className="font-display mt-1.5 text-lg sm:text-xl font-bold text-[#3f1610]">
                    Lumen
                  </p>
                  <div className="mt-2 h-px w-12 bg-[#c89b4a]/70" />
                </div>
              </div>

              {/* 6 Sequential Turning Feature Leaves */}
              {FEATURE_PAGES.map((pg) => (
                <div key={pg.cls} className={`lumen-cin-leaf ${pg.cls}`} aria-hidden="true">
                  <div className="lumen-cin-leaf-face lumen-cin-leaf-front">
                    <div className="flex h-full flex-col justify-between p-4 sm:p-5 text-left">
                      <div>
                        <span
                          className="font-mono text-[9px] font-bold tracking-[0.18em] uppercase"
                          style={{ color: pg.accent }}
                        >
                          {pg.num} · Feature
                        </span>
                        <h3 className="font-display mt-1 text-base sm:text-lg font-bold leading-tight text-[#2d140e]">
                          {pg.title}
                        </h3>
                        <p className="mt-1 text-[10.5px] sm:text-xs font-medium text-[#6e523a]">
                          {pg.subtitle}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <div className="h-[2.5px] rounded-full bg-[#cfc0a8]" style={{ width: pg.barW }} />
                        <div className="h-[2.5px] w-full rounded-full bg-[#dacdb7]" />
                        <div className="h-[2.5px] w-[72%] rounded-full bg-[#cfc0a8]" />
                      </div>
                    </div>
                  </div>
                  <div className="lumen-cin-leaf-face lumen-cin-leaf-back">
                    <div className="flex h-full flex-col justify-end p-4 sm:p-5 opacity-55">
                      <div className="space-y-1.5">
                        <div className="h-[2px] w-[84%] rounded-full bg-[#cbb99e]" />
                        <div className="h-[2px] w-[66%] rounded-full bg-[#d4c4ac]" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Animated Front Burgundy Leather Hardcover (opens in 3D when clicked) */}
              <div className="lumen-cin-front-cover" aria-hidden="true">
                <div className="lumen-cin-cover-face lumen-cin-cover-outside">
                  {/* Antique gold foil double border & corner flourishes */}
                  <div className="lumen-gold-frame">
                    <span className="lumen-corner lumen-corner-tl" />
                    <span className="lumen-corner lumen-corner-tr" />
                    <span className="lumen-corner lumen-corner-bl" />
                    <span className="lumen-corner lumen-corner-br" />
                    <div className="flex h-full flex-col items-center justify-center px-3 text-center">
                      <div className="mb-2.5 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border border-[#e3c17c]/75 bg-[#3c0f0e]/65 shadow-[inset_0_0_12px_rgba(245,204,126,0.28)]">
                        <svg viewBox="0 0 28 28" className="h-6 w-6 sm:h-7 sm:w-7 text-[#f1cf88]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                          <path d="M14 3v5M14 20v5M3 14h5M20 14h5M6.3 6.3l3.5 3.5M18.2 18.2l3.5 3.5M21.7 6.3l-3.5 3.5M9.8 18.2l-3.5 3.5" strokeLinecap="round" />
                          <circle cx="14" cy="14" r="3.2" fill="currentColor" stroke="none" />
                        </svg>
                      </div>
                      <p className="font-display pl-[0.06em] text-lg sm:text-2xl font-bold tracking-[0.06em] text-[#f4d799] lumen-foil-text">
                        LUMEN
                      </p>
                      <div className="my-1.5 h-px w-12 bg-[#e3c17c]/55" />
                      <p className="font-mono w-full pl-[0.18em] text-center text-[8px] sm:text-[9px] font-medium tracking-[0.18em] whitespace-nowrap text-[#ebd19d]/85 uppercase">
                        Textbook Helper
                      </p>
                    </div>
                  </div>
                  {/* Leather spine ridge highlight */}
                  <div className="lumen-spine-ridge" />
                </div>

                {/* Inner gold-ruled endpaper revealed when cover swings open */}
                <div className="lumen-cin-cover-face lumen-cin-cover-inside">
                  <div className="m-3 flex h-[calc(100%-24px)] flex-col items-center justify-center rounded-sm border border-[#c89b4a]/35 bg-[#f2e5cb]/90 text-center">
                    <p className="font-mono text-[9px] tracking-[0.22em] text-[#7b4f21] uppercase">
                      Ex Libris
                    </p>
                    <p className="font-display mt-1 text-base font-bold text-[#491912]">
                      Lumen
                    </p>
                  </div>
                </div>
              </div>

              {/* Center golden seam glow when book is open */}
              <div className="lumen-cin-gutter-light" aria-hidden="true" />
            </div>
          </div>
        </button>

        {/* Golden center rays emerging into warm parchment morph on reveal */}
        {(phase === 'opening' || phase === 'morphing' || phase === 'fading') && (
          <div
            aria-hidden="true"
            className={`lumen-center-rays pointer-events-none fixed inset-0 z-30 ${
              phase === 'morphing' || phase === 'fading' ? 'is-blooming' : ''
            }`}
          />
        )}
      </div>

      {/* Bottom Prompt */}
      <div
        className={`relative z-20 text-center transition-opacity duration-400 ${
          isStarted ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <p className="lumen-prompt-breathe text-[11px] font-medium tracking-[0.26em] text-[#f5e4c4]/90 uppercase sm:text-xs">
          Click the book to open Lumen
        </p>
      </div>

      {/* Skip Intro Button */}
      <button
        type="button"
        onClick={finishImmediately}
        className={`fixed right-5 bottom-5 z-40 inline-flex min-h-[40px] items-center rounded-full border border-[#edd8b7]/30 bg-[#2d1c11]/75 px-4 py-2 text-xs font-medium text-[#f9eedb] backdrop-blur-sm transition-all hover:border-[#f5dcaf]/65 hover:bg-[#3e2818]/90 whitespace-nowrap shrink-0 cursor-pointer ${
          phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        Skip intro
      </button>
    </div>
  );
}

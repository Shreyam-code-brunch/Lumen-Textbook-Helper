import { useState, type CSSProperties } from 'react';
import { ArrowRight, RotateCw } from 'lucide-react';
import { CurveShape, DiagramSpec } from '../types/study';
import { InteractiveTimeline } from './InteractiveTimeline';
import { ScienceVisualCanvas } from './ScienceVisualCanvas';

interface DiagramRendererProps {
  spec: DiagramSpec;
  compact?: boolean;
  large?: boolean;
}

const CURVE_PATHS: Record<CurveShape, string> = {
  down: 'M 42 32 Q 110 88 216 122',
  up: 'M 42 122 Q 118 90 216 32',
  peak: 'M 42 122 Q 129 12 216 122',
  parabola: 'M 42 124 Q 129 8 216 124',
  s_curve: 'M 42 122 C 96 122, 118 32, 216 32',
  sine: 'M 42 78 C 68 24, 96 24, 122 78 C 148 132, 178 132, 216 78',
  decay: 'M 42 28 Q 76 106 216 122',
  equilibrium: 'M 48 34 L 210 120',
};

const CURVE_POINTS: Record<CurveShape, { cx: number; cy: number }[]> = {
  down: [
    { cx: 74, cy: 56 },
    { cx: 132, cy: 90 },
    { cx: 192, cy: 114 },
  ],
  up: [
    { cx: 74, cy: 108 },
    { cx: 132, cy: 78 },
    { cx: 192, cy: 42 },
  ],
  peak: [
    { cx: 76, cy: 84 },
    { cx: 129, cy: 67 },
    { cx: 184, cy: 84 },
  ],
  parabola: [
    { cx: 74, cy: 84 },
    { cx: 129, cy: 66 },
    { cx: 184, cy: 84 },
  ],
  s_curve: [
    { cx: 78, cy: 116 },
    { cx: 129, cy: 77 },
    { cx: 184, cy: 36 },
  ],
  sine: [
    { cx: 82, cy: 38 },
    { cx: 122, cy: 78 },
    { cx: 164, cy: 118 },
  ],
  decay: [
    { cx: 66, cy: 68 },
    { cx: 124, cy: 104 },
    { cx: 194, cy: 119 },
  ],
  equilibrium: [
    { cx: 88, cy: 56 },
    { cx: 129, cy: 77 },
    { cx: 172, cy: 99 },
  ],
};

export function DiagramRenderer({ spec, compact = false, large = false }: DiagramRendererProps) {
  const { kind, title, caption, items, xAxis, yAxis, curveShape = 'down', scienceKind } = spec;
  const [activeCurveIdx, setActiveCurveIdx] = useState<number>(0);

  const renderCurve = () => {
    const safeShape: CurveShape = curveShape in CURVE_PATHS ? curveShape : 'down';
    const points = CURVE_POINTS[safeShape];
    const isEquilibrium = safeShape === 'equilibrium';
    const isPeak = safeShape === 'peak' || safeShape === 'parabola';

    return (
      <div className={large ? 'space-y-3' : 'space-y-2.5'}>
        <svg
          viewBox="0 0 272 164"
          role="img"
          aria-label={title}
          className={`h-auto w-full rounded-lg border border-rule/80 bg-sheet ${
            large ? 'mx-auto max-w-[480px]' : 'max-w-[360px]'
          }`}
        >
          {/* Subtle coordinate grid */}
          <g transform="translate(14, 4)" stroke="#eef2f7" strokeWidth="1">
            <line x1="85" y1="20" x2="85" y2="128" />
            <line x1="130" y1="20" x2="130" y2="128" />
            <line x1="175" y1="20" x2="175" y2="128" />
            <line x1="36" y1="54" x2="224" y2="54" />
            <line x1="36" y1="90" x2="224" y2="90" />
          </g>
          {/* Axes */}
          <g transform="translate(14, 4)" stroke="#202b43" strokeWidth="1.5" strokeLinecap="round">
            <line x1="36" y1="128" x2="228" y2="128" />
            <line x1="36" y1="128" x2="36" y2="18" />
            <polyline points="222,124 228,128 222,132" fill="none" />
            <polyline points="32,24 36,18 40,24" fill="none" />
          </g>

          {/* Optional secondary supply line for equilibrium */}
          {isEquilibrium && (
            <path
              transform="translate(14, 4)"
              d="M 48 120 L 210 34"
              fill="none"
              stroke="#2563eb"
              strokeWidth="2.4"
              strokeLinecap="round"
              className="diagram-curve-path"
            />
          )}

          {/* Peak height dashed reference for parabola / peak */}
          {isPeak && (
            <line
              transform="translate(14, 4)"
              x1="129"
              y1="66"
              x2="129"
              y2="128"
              stroke="#d4af61"
              strokeWidth="1.3"
              strokeDasharray="3 3"
            />
          )}

          {/* Main curve draws itself smoothly left-to-right */}
          <path
            transform="translate(14, 4)"
            d={CURVE_PATHS[safeShape]}
            fill="none"
            stroke={isEquilibrium ? '#641c32' : '#2563eb'}
            strokeWidth="2.75"
            strokeLinecap="round"
            className="diagram-curve-path"
          />

          {/* Interactive Highlight Points */}
          {items.slice(0, 3).map((item, idx) => {
            const pt = points[idx] || points[points.length - 1];
            const selected = activeCurveIdx === idx;
            return (
              <g
                key={idx}
                transform="translate(14, 4)"
                className="diagram-step-in cursor-pointer"
                style={{ '--step-delay': `${220 + idx * 140}ms` } as CSSProperties}
                onClick={() => setActiveCurveIdx(idx)}
              >
                {selected && (
                  <circle cx={pt.cx} cy={pt.cy} r="8" fill="#d4af61" fillOpacity="0.25" />
                )}
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r="4.5"
                  fill={selected ? '#641c32' : '#ffffff'}
                  stroke="#d97706"
                  strokeWidth="2.2"
                />
                <text
                  x={pt.cx}
                  y={pt.cy - 9}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill="#182230"
                >
                  {idx + 1}
                </text>
                {item.label && <title>{item.label}</title>}
              </g>
            );
          })}

          {/* Axis labels */}
          {yAxis && (
            <text
              x="16"
              y="78"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill="#526071"
              transform="rotate(-90 16 78)"
            >
              {yAxis.slice(0, 22)}
            </text>
          )}
          {xAxis && (
            <text x="146" y="152" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#526071">
              {xAxis.slice(0, 26)}
            </text>
          )}
        </svg>

        <ul className="grid grid-cols-1 gap-1 text-xs text-ink">
          {items.slice(0, 3).map((item, idx) => (
            <li
              key={idx}
              onClick={() => setActiveCurveIdx(idx)}
              className={`flex items-start gap-1.5 rounded-md px-1.5 py-0.5 transition-colors cursor-pointer ${
                activeCurveIdx === idx ? 'bg-[#f8efd6]/75 dark:bg-[#272013]/75' : 'hover:bg-sheet/70'
              }`}
            >
              <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300 shrink-0 tabular-nums">
                {idx + 1}.
              </span>
              <span className="min-w-0 break-words">
                <strong className="font-semibold">{item.label}</strong>
                {item.detail ? <span className="text-ink-muted"> — {item.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  const renderFlow = () => (
    <div className={`flex flex-wrap items-stretch gap-2 ${compact ? '' : 'sm:flex-nowrap'}`}>
      {items.map((item, idx) => (
        <div
          key={idx}
          style={{ '--step-delay': `${idx * 110}ms` } as CSSProperties}
          className="diagram-step-in flex min-w-[104px] flex-1 items-center gap-2"
        >
          <div className="flex h-full min-w-0 w-full flex-col justify-center rounded-lg border border-cobalt/25 bg-sheet px-2.5 py-2 text-center shadow-[0_1px_2px_rgba(24,34,48,0.04)]">
            <span className="break-words text-xs font-semibold leading-snug text-ink">{item.label}</span>
            {item.detail && (
              <span className="mt-0.5 break-words text-[11px] leading-tight text-ink-muted">{item.detail}</span>
            )}
          </div>
          {idx < items.length - 1 && (
            <ArrowRight
              style={{ '--step-delay': `${idx * 110 + 90}ms` } as CSSProperties}
              className="diagram-arrow-in h-3.5 w-3.5 shrink-0 text-cobalt"
              aria-hidden="true"
            />
          )}
        </div>
      ))}
    </div>
  );

  const renderCycle = () => (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.slice(0, 4).map((item, idx) => (
          <div
            key={idx}
            style={{ '--step-delay': `${idx * 110}ms` } as CSSProperties}
            className="diagram-step-in flex items-start gap-2 rounded-lg border border-emerald-ok/25 bg-sheet px-2.5 py-2"
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-soft font-mono text-[10px] font-bold text-emerald-ok">
              {idx + 1}
            </span>
            <div className="min-w-0">
              <p className="break-words text-xs font-semibold leading-snug text-ink">{item.label}</p>
              {item.detail && (
                <p className="mt-0.5 break-words text-[11px] leading-tight text-ink-muted">{item.detail}</p>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-ok">
        <RotateCw className="h-3 w-3 shrink-0 sci-orbit-slow" aria-hidden="true" />
        <span>Repeats continuously back to step 1</span>
      </div>
    </div>
  );

  const renderCompare = () => (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.slice(0, 2).map((item, idx) => (
        <div
          key={idx}
          style={{ '--step-delay': `${idx * 120}ms` } as CSSProperties}
          className={`diagram-step-in min-w-0 rounded-lg border px-3 py-2.5 bg-sheet ${
            idx === 0 ? 'border-cobalt/30' : 'border-marigold/45'
          }`}
        >
          <p
            className={`break-words text-xs font-bold leading-snug ${
              idx === 0 ? 'text-cobalt' : 'text-amber-800 dark:text-amber-300'
            }`}
          >
            {item.label}
          </p>
          {item.detail && (
            <p className="mt-1 break-words text-[11.5px] leading-relaxed text-ink-muted">{item.detail}</p>
          )}
        </div>
      ))}
    </div>
  );

  const renderTimeline = () => (
    <InteractiveTimeline
      compact={compact}
      events={items.map((item, idx) => ({
        dateOrStep: item.year || `Step ${idx + 1}`,
        title: item.label,
        detail: item.detail || '',
      }))}
    />
  );

  const renderScience = () => (
    <div className="space-y-2.5">
      <ScienceVisualCanvas
        kind={scienceKind || 'projectile'}
        title={title}
        xAxis={xAxis}
        yAxis={yAxis}
        compact
      />
      {items.length > 0 && (
        <ul className="grid grid-cols-1 gap-1 text-xs text-ink">
          {items.slice(0, 4).map((item, idx) => (
            <li key={idx} className="flex items-start gap-1.5">
              <span className="font-mono text-[11px] font-bold text-[#641c32] dark:text-[#f4a4b8] shrink-0 tabular-nums">
                {idx + 1}.
              </span>
              <span className="min-w-0 break-words">
                <strong className="font-semibold">{item.label}</strong>
                {item.detail ? <span className="text-ink-muted"> — {item.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderEquation = () => (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-rule bg-sheet px-3 py-2.5">
      {items.map((item, idx) => (
        <div
          key={idx}
          style={{ '--step-delay': `${idx * 115}ms` } as CSSProperties}
          className="diagram-step-in flex max-w-full items-center gap-2"
        >
          <div className="min-w-0 max-w-full rounded-md border border-cobalt/25 bg-cobalt-soft/50 px-2.5 py-1.5 text-center">
            <p className="break-words font-mono text-xs font-bold text-ink">{item.label}</p>
            {item.detail && (
              <p className="mt-0.5 break-words text-[10.5px] leading-tight text-ink-muted">{item.detail}</p>
            )}
          </div>
          {idx < items.length - 1 && (
            <span
              style={{ '--step-delay': `${idx * 115 + 80}ms` } as CSSProperties}
              className="diagram-arrow-in font-mono text-xs font-bold text-cobalt"
              aria-hidden="true"
            >
              {idx === items.length - 2 ? '→' : '+'}
            </span>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <figure
      className={`rounded-xl border border-cobalt/25 bg-cobalt-soft/35 ${
        large ? 'p-4 sm:p-5' : 'p-3'
      }`}
    >
      <div className={`flex items-center justify-between gap-2 ${large ? 'mb-3.5' : 'mb-2'}`}>
        <figcaption
          className={`font-bold leading-snug text-ink ${
            large ? 'font-display text-sm sm:text-base' : 'text-xs'
          }`}
        >
          {title}
        </figcaption>
        <span className="font-mono text-[10px] font-medium uppercase tracking-wide text-ink-muted shrink-0">
          {kind === 'science' && scienceKind ? scienceKind.replace(/_/g, ' ') : kind}
        </span>
      </div>

      {kind === 'curve' && renderCurve()}
      {kind === 'flow' && renderFlow()}
      {kind === 'cycle' && renderCycle()}
      {kind === 'compare' && renderCompare()}
      {kind === 'timeline' && renderTimeline()}
      {kind === 'equation' && renderEquation()}
      {kind === 'science' && renderScience()}

      {caption && (
        <p
          className={`border-t border-rule/70 leading-relaxed text-ink-muted ${
            large ? 'mt-3 pt-2.5 text-xs' : 'mt-2 pt-1.5 text-[11px]'
          }`}
        >
          {caption}
        </p>
      )}
    </figure>
  );
}

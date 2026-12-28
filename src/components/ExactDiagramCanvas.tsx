import { useId } from 'react';
import { ExactDiagramCurve, ExactDiagramShape, ExactDiagramSpec } from '../types/study';

interface ExactDiagramCanvasProps {
  diagram: ExactDiagramSpec;
}

const SVG_W = 480;
const SVG_H = 340;
const PAD = { left: 56, right: 24, top: 28, bottom: 44 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

const KIND_LABELS: Record<ExactDiagramSpec['kind'], string> = {
  fbd: 'Free-Body Diagram',
  complex_plane: 'Argand / Contour Plane',
  calculus_integral: 'Definite Integral Area',
  calculus_tangent: 'Tangent & Normal',
  limits_continuity: 'Limits & Continuity',
  differential_eq: 'Differential Equation',
  physics_setup: 'Physics Setup',
  geometry: 'Exact Geometry',
};

const FALLBACK_COLORS = ['#641c32', '#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626'];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatTick(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) < 1e-9) return '0';
  if (Math.abs(val) >= 100 || (Math.abs(val) > 0 && Math.abs(val) < 0.01)) {
    return Number(val.toPrecision(3)).toString();
  }
  return Number(val.toFixed(2)).toString();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(100, 28, 50, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function PillLabel({
  x,
  y,
  text,
  color = '#202b43',
  align = 'middle',
  fontSize = 10,
}: {
  x: number;
  y: number;
  text: string;
  color?: string;
  align?: 'start' | 'middle' | 'end';
  fontSize?: number;
}) {
  if (!text) return null;
  const estWidth = Math.max(20, text.length * (fontSize * 0.65) + 12);
  const boxH = fontSize + 6;
  const safeY = clamp(y, PAD.top + boxH / 2 + 2, SVG_H - PAD.bottom - boxH / 2 - 2);
  let safeX = x;
  let rectX = x - estWidth / 2;

  if (align === 'start') {
    safeX = clamp(x, PAD.left + 6, SVG_W - PAD.right - estWidth - 2);
    rectX = safeX - 4;
  } else if (align === 'end') {
    safeX = clamp(x, PAD.left + estWidth + 2, SVG_W - PAD.right - 6);
    rectX = safeX - estWidth + 4;
  } else {
    safeX = clamp(x, PAD.left + estWidth / 2 + 2, SVG_W - PAD.right - estWidth / 2 - 2);
    rectX = safeX - estWidth / 2;
  }

  return (
    <g pointerEvents="none">
      <rect
        x={rectX}
        y={safeY - boxH / 2}
        width={estWidth}
        height={boxH}
        rx={4}
        fill="rgba(255, 253, 249, 0.92)"
        stroke="rgba(32, 43, 67, 0.12)"
        strokeWidth={0.75}
      />
      <text
        x={safeX}
        y={safeY + fontSize * 0.35}
        textAnchor={align}
        fontSize={fontSize}
        fontWeight={700}
        fill={color}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        {text}
      </text>
    </g>
  );
}

function ArrowHead({
  x,
  y,
  angleRad,
  color,
  size = 7.5,
}: {
  x: number;
  y: number;
  angleRad: number;
  color: string;
  size?: number;
}) {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const x1 = x - size * cos + size * 0.48 * sin;
  const y1 = y - size * sin - size * 0.48 * cos;
  const x2 = x - size * cos - size * 0.48 * sin;
  const y2 = y - size * sin + size * 0.48 * cos;
  return (
    <polygon
      points={`${x.toFixed(1)},${y.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
      fill={color}
    />
  );
}

export function ExactDiagramCanvas({ diagram }: ExactDiagramCanvasProps) {
  const rawId = useId();
  const clipId = `exact-diag-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const rawXMin = Number.isFinite(diagram.axis?.xMin) ? diagram.axis.xMin : -5;
  const rawXMax = Number.isFinite(diagram.axis?.xMax) ? diagram.axis.xMax : 5;
  const rawYMin = Number.isFinite(diagram.axis?.yMin) ? diagram.axis.yMin : -5;
  const rawYMax = Number.isFinite(diagram.axis?.yMax) ? diagram.axis.yMax : 5;

  const xMin = rawXMin;
  const xMax = rawXMax > rawXMin ? rawXMax : rawXMin + 10;
  const yMin = rawYMin;
  const yMax = rawYMax > rawYMin ? rawYMax : rawYMin + 10;

  const xSpan = xMax - xMin;
  const ySpan = yMax - yMin;
  const scaleX = PLOT_W / xSpan;
  const scaleY = PLOT_H / ySpan;

  const toSvgX = (x: number) => PAD.left + ((x - xMin) / xSpan) * PLOT_W;
  const toSvgY = (y: number) => PAD.top + PLOT_H - ((y - yMin) / ySpan) * PLOT_H;

  const showGrid = diagram.axis?.showGrid !== false;
  const isComplex = Boolean(diagram.axis?.isComplexPlane);

  const tickCount = 4;
  const xTicks = Array.from({ length: tickCount + 1 }, (_, i) => xMin + (i / tickCount) * xSpan);
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => yMin + (i / tickCount) * ySpan);

  const hasZeroX = xMin <= 0 && xMax >= 0;
  const hasZeroY = yMin <= 0 && yMax >= 0;
  const zeroSvgX = toSvgX(0);
  const zeroSvgY = toSvgY(0);

  const curves = diagram.curves ?? [];
  const shapes = diagram.shapes ?? [];
  const annotations = diagram.annotations ?? [];

  const legendItems: { label: string; color: string; detail?: string }[] =
    diagram.legend && diagram.legend.length > 0
      ? diagram.legend
      : curves.map((c, idx) => ({
          label: c.label,
          color: c.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        }));

  const renderCurveFill = (curve: ExactDiagramCurve, color: string, key: string) => {
    if (!curve.fillUnder || curve.points.length < 2) return null;
    const { xStart, xEnd } = curve.fillUnder;
    const lo = Math.min(xStart, xEnd);
    const hi = Math.max(xStart, xEnd);
    const baseVal = clamp(0, yMin, yMax);
    const baseSvgY = toSvgY(baseVal);

    const sorted = [...curve.points].sort((a, b) => a.x - b.x);
    const lerpY = (targetX: number): number | null => {
      for (let i = 0; i < sorted.length - 1; i++) {
        const a = sorted[i];
        const b = sorted[i + 1];
        if (targetX >= a.x && targetX <= b.x && Math.abs(b.x - a.x) > 1e-9) {
          const t = (targetX - a.x) / (b.x - a.x);
          return a.y + t * (b.y - a.y);
        }
      }
      return null;
    };

    const inner = sorted.filter((p) => p.x >= lo - 1e-6 && p.x <= hi + 1e-6);
    const segment: { x: number; y: number }[] = [...inner];
    if (segment.length === 0 || segment[0].x > lo + 1e-5) {
      const yLo = lerpY(lo);
      if (yLo !== null) segment.unshift({ x: lo, y: yLo });
    }
    if (segment.length === 0 || segment[segment.length - 1].x < hi - 1e-5) {
      const yHi = lerpY(hi);
      if (yHi !== null) segment.push({ x: hi, y: yHi });
    }
    if (segment.length < 2) return null;

    const first = segment[0];
    const last = segment[segment.length - 1];
    const fillColor = curve.fillUnder.color || color;

    const pts = [
      `${toSvgX(first.x).toFixed(1)},${baseSvgY.toFixed(1)}`,
      ...segment.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`),
      `${toSvgX(last.x).toFixed(1)},${baseSvgY.toFixed(1)}`,
    ].join(' ');

    return (
      <g key={`${key}-fill`}>
        <polygon points={pts} fill={hexToRgba(fillColor, 0.22)} />
        <line
          x1={toSvgX(first.x)}
          y1={baseSvgY}
          x2={toSvgX(first.x)}
          y2={toSvgY(first.y)}
          stroke={fillColor}
          strokeWidth={1.1}
          strokeDasharray="3 3"
          opacity={0.7}
        />
        <line
          x1={toSvgX(last.x)}
          y1={baseSvgY}
          x2={toSvgX(last.x)}
          y2={toSvgY(last.y)}
          stroke={fillColor}
          strokeWidth={1.1}
          strokeDasharray="3 3"
          opacity={0.7}
        />
      </g>
    );
  };

  const renderCurveArrows = (curve: ExactDiagramCurve, color: string, key: string) => {
    if (!curve.showArrow || curve.points.length < 3) return null;
    const n = curve.points.length;
    const first = curve.points[0];
    const last = curve.points[n - 1];
    const distClosed = Math.hypot(toSvgX(first.x) - toSvgX(last.x), toSvgY(first.y) - toSvgY(last.y));
    const isClosed = distClosed < 16 && n >= 8;

    const indices = isClosed ? [Math.floor(n * 0.25), Math.floor(n * 0.75)] : [Math.floor(n * 0.5)];
    return indices.map((idx, i) => {
      const a = curve.points[Math.max(0, idx - 1)];
      const b = curve.points[Math.min(n - 1, idx + 1)];
      const ax = toSvgX(a.x);
      const ay = toSvgY(a.y);
      const bx = toSvgX(b.x);
      const by = toSvgY(b.y);
      if (Math.hypot(bx - ax, by - ay) < 1) return null;
      const angle = Math.atan2(by - ay, bx - ax);
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      return <ArrowHead key={`${key}-arr-${i}`} x={mx} y={my} angleRad={angle} color={color} size={8.5} />;
    });
  };

  const renderShape = (shape: ExactDiagramShape, idx: number) => {
    const color = shape.color || '#202b43';
    const sx = toSvgX(shape.x);
    const sy = toSvgY(shape.y);

    switch (shape.type) {
      case 'arrow': {
        const tx = toSvgX(shape.x2 ?? shape.x + 1);
        const ty = toSvgY(shape.y2 ?? shape.y);
        const dx = tx - sx;
        const dy = ty - sy;
        const len = Math.hypot(dx, dy);
        if (len < 1) return null;
        const angle = Math.atan2(dy, dx);
        const nx = -dy / len;
        const ny = dx / len;
        const labelX = tx + Math.cos(angle) * 14 + nx * 8;
        const labelY = ty + Math.sin(angle) * 14 + ny * 8;

        return (
          <g key={`shape-${idx}`}>
            <line
              x1={sx}
              y1={sy}
              x2={tx - Math.cos(angle) * 5}
              y2={ty - Math.sin(angle) * 5}
              stroke={color}
              strokeWidth={2.4}
              strokeDasharray={shape.dashed ? '5 4' : undefined}
              strokeLinecap="round"
            />
            <ArrowHead x={tx} y={ty} angleRad={angle} color={color} size={8.5} />
            {shape.label && (
              <PillLabel x={labelX} y={labelY} text={shape.label} color={color} fontSize={9.5} />
            )}
          </g>
        );
      }

      case 'line':
      case 'dashed_line': {
        const tx = toSvgX(shape.x2 ?? shape.x + 1);
        const ty = toSvgY(shape.y2 ?? shape.y);
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2;
        const isDashed = shape.type === 'dashed_line' || shape.dashed;
        return (
          <g key={`shape-${idx}`}>
            <line
              x1={sx}
              y1={sy}
              x2={tx}
              y2={ty}
              stroke={color}
              strokeWidth={isDashed ? 1.5 : 2}
              strokeDasharray={isDashed ? '5 4' : undefined}
              strokeLinecap="round"
            />
            {shape.label && (
              <PillLabel x={mx} y={my - 10} text={shape.label} color={color} fontSize={9.5} />
            )}
          </g>
        );
      }

      case 'box': {
        const wPx = clamp(Math.abs(shape.w ?? 1) * scaleX, 28, 150);
        const hPx = clamp(Math.abs(shape.h ?? 1) * scaleY, 24, 110);
        const fill = shape.fill || hexToRgba(color, 0.14);
        const rot = shape.rotationDeg ?? 0;
        return (
          <g key={`shape-${idx}`} transform={rot ? `rotate(${-rot} ${sx} ${sy})` : undefined}>
            <rect
              x={sx - wPx / 2}
              y={sy - hPx / 2}
              width={wPx}
              height={hPx}
              rx={4}
              fill={fill}
              stroke={color}
              strokeWidth={2}
            />
            {shape.label && (
              <text
                x={sx}
                y={sy + 4}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={700}
                fill={color}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {shape.label}
              </text>
            )}
          </g>
        );
      }

      case 'circle': {
        const rWorld = Math.abs(shape.r ?? 1);
        const useElliptical = isComplex || diagram.kind === 'geometry' || diagram.kind === 'calculus_integral';
        const rx = useElliptical
          ? clamp(rWorld * scaleX, 6, PLOT_W * 0.6)
          : clamp(rWorld * ((scaleX + scaleY) / 2), 6, 110);
        const ry = useElliptical
          ? clamp(rWorld * scaleY, 6, PLOT_H * 0.6)
          : rx;
        const fill = shape.fill || (shape.dashed ? 'none' : hexToRgba(color, 0.08));
        return (
          <g key={`shape-${idx}`}>
            <ellipse
              cx={sx}
              cy={sy}
              rx={rx}
              ry={ry}
              fill={fill}
              stroke={color}
              strokeWidth={1.9}
              strokeDasharray={shape.dashed ? '5 4' : undefined}
            />
            {shape.label && (
              <PillLabel x={sx} y={sy - ry - 10} text={shape.label} color={color} fontSize={9.5} />
            )}
          </g>
        );
      }

      case 'polygon': {
        if (!shape.points || shape.points.length < 3) return null;
        const pts = shape.points.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`).join(' ');
        const cx = shape.points.reduce((acc, p) => acc + toSvgX(p.x), 0) / shape.points.length;
        const cy = shape.points.reduce((acc, p) => acc + toSvgY(p.y), 0) / shape.points.length;
        return (
          <g key={`shape-${idx}`}>
            <polygon
              points={pts}
              fill={shape.fill || hexToRgba(color, 0.14)}
              stroke={color}
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
            {shape.label && (
              <PillLabel x={cx} y={cy} text={shape.label} color={color} fontSize={9.5} />
            )}
          </g>
        );
      }

      case 'dot': {
        return (
          <g key={`shape-${idx}`}>
            <circle cx={sx} cy={sy} r={5} fill={color} stroke="#fffdf9" strokeWidth={1.8} />
            {shape.label && (
              <PillLabel x={sx} y={sy - 14} text={shape.label} color={color} fontSize={9.5} />
            )}
          </g>
        );
      }

      case 'open_dot': {
        return (
          <g key={`shape-${idx}`}>
            <circle cx={sx} cy={sy} r={5.4} fill="#fffdf9" stroke={color} strokeWidth={2.4} />
            {shape.label && (
              <PillLabel x={sx} y={sy - 15} text={shape.label} color={color} fontSize={9.5} />
            )}
          </g>
        );
      }

      case 'pole': {
        const poleColor = shape.color || '#dc2626';
        const d = 5.5;
        return (
          <g key={`shape-${idx}`}>
            <circle cx={sx} cy={sy} r={7.5} fill="rgba(255,253,249,0.88)" stroke={hexToRgba(poleColor, 0.35)} strokeWidth={1} />
            <line x1={sx - d} y1={sy - d} x2={sx + d} y2={sy + d} stroke={poleColor} strokeWidth={2.4} strokeLinecap="round" />
            <line x1={sx + d} y1={sy - d} x2={sx - d} y2={sy + d} stroke={poleColor} strokeWidth={2.4} strokeLinecap="round" />
            {shape.label && (
              <PillLabel x={sx} y={sy - 16} text={shape.label} color={poleColor} fontSize={9.5} />
            )}
          </g>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] shadow-[0_10px_28px_-18px_rgba(32,43,67,0.18)]">
      {/* Diagram Header */}
      <div className="border-b border-rule/80 bg-paper/70 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-md border border-[#d4af61]/70 bg-[#f8efd6] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#641c32] uppercase">
            {KIND_LABELS[diagram.kind] || 'Exact Diagram'}
          </span>
          {isComplex && (
            <span className="font-mono text-[10px] font-semibold text-[#2563eb]">
              ℂ : z = x + iy
            </span>
          )}
        </div>
        <h4 className="font-display mt-1.5 text-base font-bold leading-snug text-[#202b43] dark:text-[#f3f0e8]">
          {diagram.title}
        </h4>
        {diagram.subtitle && (
          <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{diagram.subtitle}</p>
        )}
      </div>

      {/* Pure React SVG Canvas */}
      <div className="p-2.5 sm:p-3">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="block h-auto w-full rounded-lg border border-rule/60 bg-[#fffdf9]"
          role="img"
          aria-label={diagram.title}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={PLOT_H} />
            </clipPath>
          </defs>

          {/* Plot Background */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={PLOT_W}
            height={PLOT_H}
            fill={isComplex ? '#f8fafc' : '#fcfaf4'}
          />

          {/* Gridlines & Ticks */}
          {showGrid &&
            xTicks.map((t, i) => {
              const px = toSvgX(t);
              return (
                <g key={`xt-${i}`}>
                  <line
                    x1={px}
                    y1={PAD.top}
                    x2={px}
                    y2={SVG_H - PAD.bottom}
                    stroke="#e5dccb"
                    strokeWidth={0.8}
                    strokeDasharray={i === 0 || i === tickCount ? undefined : '2 3'}
                  />
                  <text
                    x={px}
                    y={SVG_H - PAD.bottom + 14}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill="#5c6270"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {formatTick(t)}
                  </text>
                </g>
              );
            })}

          {showGrid &&
            yTicks.map((t, i) => {
              const py = toSvgY(t);
              return (
                <g key={`yt-${i}`}>
                  <line
                    x1={PAD.left}
                    y1={py}
                    x2={SVG_W - PAD.right}
                    y2={py}
                    stroke="#e5dccb"
                    strokeWidth={0.8}
                    strokeDasharray={i === 0 || i === tickCount ? undefined : '2 3'}
                  />
                  <text
                    x={PAD.left - 8}
                    y={py + 3}
                    textAnchor="end"
                    fontSize={9.5}
                    fill="#5c6270"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {formatTick(t)}
                  </text>
                </g>
              );
            })}

          {/* Outer Frame */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={PLOT_W}
            height={PLOT_H}
            fill="none"
            stroke="#c9bda8"
            strokeWidth={1}
          />

          {/* Zero Coordinate Axes */}
          {showGrid && hasZeroY && (
            <g>
              <line
                x1={PAD.left}
                y1={zeroSvgY}
                x2={SVG_W - PAD.right}
                y2={zeroSvgY}
                stroke="#202b43"
                strokeWidth={1.35}
                opacity={0.78}
              />
              <ArrowHead x={SVG_W - PAD.right} y={zeroSvgY} angleRad={0} color="#202b43" size={6} />
            </g>
          )}
          {showGrid && hasZeroX && (
            <g>
              <line
                x1={zeroSvgX}
                y1={SVG_H - PAD.bottom}
                x2={zeroSvgX}
                y2={PAD.top}
                stroke="#202b43"
                strokeWidth={1.35}
                opacity={0.78}
              />
              <ArrowHead x={zeroSvgX} y={PAD.top} angleRad={-Math.PI / 2} color="#202b43" size={6} />
            </g>
          )}

          {/* Axis Labels */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={SVG_H - 10}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={700}
            fill="#202b43"
          >
            {diagram.axis?.xLabel || (isComplex ? 'Re(z)' : 'x')}
          </text>
          <text
            x={16}
            y={PAD.top + PLOT_H / 2}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={700}
            fill="#202b43"
            transform={`rotate(-90 16 ${PAD.top + PLOT_H / 2})`}
          >
            {diagram.axis?.yLabel || (isComplex ? 'Im(z)' : 'y')}
          </text>

          {/* Clipped Content Layer: Shaded Integrals, Curves & Geometric Shapes */}
          <g clipPath={`url(#${clipId})`}>
            {curves.map((curve, idx) =>
              renderCurveFill(curve, curve.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length], `c-${idx}`)
            )}

            {curves.map((curve, idx) => {
              if (!curve.points || curve.points.length < 2) return null;
              const color = curve.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
              // Split curves across extreme vertical jumps (e.g. vertical asymptotes) so we never draw false vertical slashes
              const maxJump = ySpan * 2.5;
              const segments: typeof curve.points[] = [];
              let current: typeof curve.points = [];
              for (const p of curve.points) {
                if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
                  if (current.length >= 2) segments.push(current);
                  current = [];
                  continue;
                }
                if (current.length > 0) {
                  const prev = current[current.length - 1];
                  if (
                    diagram.kind === 'limits_continuity' &&
                    Math.abs(p.y - prev.y) > maxJump &&
                    Math.abs(p.x - prev.x) < xSpan * 0.25
                  ) {
                    if (current.length >= 2) segments.push(current);
                    current = [p];
                    continue;
                  }
                }
                current.push(p);
              }
              if (current.length >= 2) segments.push(current);

              return (
                <g key={`curve-${idx}`}>
                  {segments.map((seg, sIdx) => {
                    const pts = seg
                      .map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`)
                      .join(' ');
                    return (
                      <polyline
                        key={`seg-${sIdx}`}
                        points={pts}
                        fill="none"
                        stroke={color}
                        strokeWidth={2.4}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        strokeDasharray={curve.dashed ? '6 4' : undefined}
                      />
                    );
                  })}
                  {renderCurveArrows(curve, color, `c-${idx}`)}
                </g>
              );
            })}

            {shapes
              .filter((s) => s.type !== 'dot' && s.type !== 'open_dot' && s.type !== 'pole')
              .map((shape, idx) => renderShape(shape, idx))}
          </g>

          {/* Unclipped Overlay Layer: Point Markers (dot, open_dot, pole) so border points never clip */}
          <g>
            {shapes
              .filter((s) => {
                if (s.type !== 'dot' && s.type !== 'open_dot' && s.type !== 'pole') return false;
                const sx = toSvgX(s.x);
                const sy = toSvgY(s.y);
                return (
                  sx >= PAD.left - 10 &&
                  sx <= SVG_W - PAD.right + 10 &&
                  sy >= PAD.top - 10 &&
                  sy <= SVG_H - PAD.bottom + 10
                );
              })
              .map((shape, idx) => renderShape(shape, 1000 + idx))}
          </g>

          {/* Annotations Layer (clamped safely by PillLabel) */}
          {annotations.map((ann, idx) => (
            <PillLabel
              key={`ann-${idx}`}
              x={toSvgX(ann.x)}
              y={toSvgY(ann.y)}
              text={ann.text}
              color={ann.color || '#202b43'}
              align={ann.align || 'middle'}
              fontSize={9.5}
            />
          ))}
        </svg>
      </div>

      {/* Legend & Caption */}
      {(legendItems.length > 0 || diagram.caption) && (
        <div className="space-y-2 border-t border-rule/80 bg-paper/45 px-4 py-3">
          {legendItems.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {legendItems.map((item, idx) => (
                <span
                  key={`${item.label}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-sheet px-2 py-1 text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8]"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {item.detail && (
                    <span className="font-mono text-[10px] text-ink-muted">· {item.detail}</span>
                  )}
                </span>
              ))}
            </div>
          )}
          {diagram.caption && (
            <p className="text-[11px] leading-relaxed text-ink-muted">{diagram.caption}</p>
          )}
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ActualGraphSpec, PlottedPoint, SchematicSpec } from '../types/study';

interface ScientificGraphCanvasProps {
  graph: ActualGraphSpec;
}

const DEFAULT_SERIES_COLORS = ['#641c32', '#2563eb', '#059669', '#9c7426'];

function formatTick(val: number): string {
  const abs = Math.abs(val);
  if (abs < 1e-6) return '0';
  if (abs >= 100) return val.toFixed(0);
  if (abs >= 10) return Number(val.toFixed(1)).toString();
  return Number(val.toFixed(2)).toString();
}

function interpolateY(points: PlottedPoint[], targetX: number): number | null {
  if (points.length === 0) return null;
  if (points.length === 1) return points[0].y;
  const sorted = [...points].sort((a, b) => a.x - b.x);
  if (targetX <= sorted[0].x) return sorted[0].y;
  if (targetX >= sorted[sorted.length - 1].x) return sorted[sorted.length - 1].y;
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (targetX >= a.x && targetX <= b.x) {
      const span = b.x - a.x;
      if (Math.abs(span) < 1e-9) return a.y;
      const ratio = (targetX - a.x) / span;
      return a.y + ratio * (b.y - a.y);
    }
  }
  return null;
}

function wrapSvgLines(text: string, maxChars: number, maxLines: number): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        current = '';
        break;
      }
      current = word.length > maxChars ? `${word.slice(0, Math.max(1, maxChars - 1))}…` : word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(1, maxChars - 1))}…`;
    }
  }
  return lines;
}

export function ScientificGraphCanvas({ graph }: ScientificGraphCanvasProps) {
  const safeBounds = useMemo(() => {
    let xMin = Number.isFinite(graph.xMin) ? graph.xMin : 0;
    let xMax = Number.isFinite(graph.xMax) ? graph.xMax : 10;
    let yMin = Number.isFinite(graph.yMin) ? graph.yMin : 0;
    let yMax = Number.isFinite(graph.yMax) ? graph.yMax : 10;

    if (Math.abs(xMax - xMin) < 1e-6) {
      xMin -= 1;
      xMax += 1;
    }
    if (Math.abs(yMax - yMin) < 1e-6) {
      yMin -= 1;
      yMax += 1;
    }
    return { xMin, xMax, yMin, yMax };
  }, [graph.xMin, graph.xMax, graph.yMin, graph.yMax]);

  const [probeRatio, setProbeRatio] = useState(0.5);
  const probeX = safeBounds.xMin + probeRatio * (safeBounds.xMax - safeBounds.xMin);

  const width = 520;
  const height = 296;
  const topPad = 30;
  const bottomPad = 50;
  const rightPad = 26;

  const yTicksRaw = Array.from({ length: 5 }, (_, i) => {
    const val = safeBounds.yMin + (i / 4) * (safeBounds.yMax - safeBounds.yMin);
    return { val, text: formatTick(val) };
  });
  const maxYTickChars = Math.max(...yTicksRaw.map((t) => t.text.length), 3);
  const leftPad = Math.max(76, 46 + maxYTickChars * 6);

  const plotW = width - leftPad - rightPad;
  const plotH = height - topPad - bottomPad;

  const toSvgX = (val: number) =>
    leftPad + ((val - safeBounds.xMin) / (safeBounds.xMax - safeBounds.xMin)) * plotW;
  const toSvgY = (val: number) =>
    topPad + plotH - ((val - safeBounds.yMin) / (safeBounds.yMax - safeBounds.yMin)) * plotH;

  const xTicks = Array.from({ length: 5 }, (_, i) => {
    const val = safeBounds.xMin + (i / 4) * (safeBounds.xMax - safeBounds.xMin);
    return { val, x: toSvgX(val) };
  });
  const yTicks = yTicksRaw.map((t) => ({ val: t.val, text: t.text, y: toSvgY(t.val) }));

  const zeroX = safeBounds.xMin <= 0 && safeBounds.xMax >= 0 ? toSvgX(0) : null;
  const zeroY = safeBounds.yMin <= 0 && safeBounds.yMax >= 0 ? toSvgY(0) : null;

  const probeSvgX = toSvgX(probeX);

  // Place keyPoint labels strictly inside the plot frame with collision avoidance
  // so edge points like "Melting starts" at x=0 never cross onto the Y-axis title or ticks.
  const placedKeyPoints = useMemo(() => {
    const list = graph.keyPoints || [];
    const placedBoxes: { x0: number; x1: number; y0: number; y1: number }[] = [];

    return list.map((kp) => {
      const kx = Math.min(leftPad + plotW, Math.max(leftPad, toSvgX(kp.x)));
      const ky = Math.min(topPad + plotH, Math.max(topPad, toSvgY(kp.y)));
      const label = (kp.label || '').trim();
      if (!label) {
        return { kp, kx, ky, label: '', anchor: 'middle' as const, textX: kx, rectX: kx, rectY: ky, boxW: 0, textY: ky };
      }

      const boxW = Math.min(185, Math.max(44, label.length * 5.4 + 12));
      const boxH = 16;

      let anchor: 'start' | 'middle' | 'end' = 'middle';
      let textX = kx;
      if (kx - boxW / 2 < leftPad + 8) {
        anchor = 'start';
        textX = Math.max(leftPad + 8, kx + 6);
      } else if (kx + boxW / 2 > leftPad + plotW - 8) {
        anchor = 'end';
        textX = Math.min(leftPad + plotW - 8, kx - 6);
      }

      const computeRectX = (tx: number, anc: 'start' | 'middle' | 'end') => {
        if (anc === 'start') return tx - 5;
        if (anc === 'end') return tx - boxW + 5;
        return tx - boxW / 2;
      };

      let rectX = computeRectX(textX, anchor);
      if (rectX < leftPad + 4) rectX = leftPad + 4;
      if (rectX + boxW > leftPad + plotW - 4) rectX = leftPad + plotW - 4 - boxW;
      if (anchor === 'start') textX = rectX + 5;
      else if (anchor === 'end') textX = rectX + boxW - 5;
      else textX = rectX + boxW / 2;

      const candidateOffsets = [-16, 14, -32, 30, -48];
      let chosenRectY = Math.min(topPad + plotH - boxH - 4, Math.max(topPad + 3, ky - 20));

      for (const offset of candidateOffsets) {
        const tryY = Math.min(
          topPad + plotH - boxH - 4,
          Math.max(topPad + 3, offset < 0 ? ky + offset - 4 : ky + offset - 6)
        );
        const box = { x0: rectX, x1: rectX + boxW, y0: tryY, y1: tryY + boxH };
        const overlaps = placedBoxes.some(
          (b) => !(box.x1 < b.x0 - 3 || box.x0 > b.x1 + 3 || box.y1 < b.y0 - 2 || box.y0 > b.y1 + 2)
        );
        if (!overlaps) {
          chosenRectY = tryY;
          break;
        }
      }

      placedBoxes.push({ x0: rectX, x1: rectX + boxW, y0: chosenRectY, y1: chosenRectY + boxH });

      return {
        kp,
        kx,
        ky,
        label,
        anchor,
        textX,
        rectX,
        rectY: chosenRectY,
        boxW,
        textY: chosenRectY + 11.2,
      };
    });
  }, [graph.keyPoints, leftPad, plotH, plotW, safeBounds, topPad]);

  const yAxisTitle = `${graph.yLabel}${graph.yUnit ? ` (${graph.yUnit})` : ''}`;
  const xAxisTitle = `${graph.xLabel}${graph.xUnit ? ` (${graph.xUnit})` : ''}`;

  return (
    <div className="space-y-3 rounded-xl border border-rule bg-[#fffdf9] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-base font-bold text-[#202b43]">{graph.title}</h4>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {graph.series.map((s, idx) => {
            const color = s.color || DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length];
            return (
              <span key={s.id || idx} className="inline-flex items-center gap-1.5 font-medium text-[#202b43]">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span>{s.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={graph.title || 'Actual plotted coordinate graph'}
        className="mx-auto h-auto w-full max-w-[680px]"
      >
        {/* Grid lines */}
        <g stroke="#ece4d9" strokeWidth="1">
          {xTicks.map((t, i) => (
            <line key={`gx-${i}`} x1={t.x} y1={topPad} x2={t.x} y2={topPad + plotH} />
          ))}
          {yTicks.map((t, i) => (
            <line key={`gy-${i}`} x1={leftPad} y1={t.y} x2={leftPad + plotW} y2={t.y} />
          ))}
        </g>

        {/* Zero Axes if visible */}
        {zeroX !== null && (
          <line
            x1={zeroX}
            y1={topPad}
            x2={zeroX}
            y2={topPad + plotH}
            stroke="#94a3b8"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}
        {zeroY !== null && (
          <line
            x1={leftPad}
            y1={zeroY}
            x2={leftPad + plotW}
            y2={zeroY}
            stroke="#94a3b8"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}

        {/* Plot Frame Axes */}
        <g stroke="#202b43" strokeWidth="1.5">
          <line x1={leftPad} y1={topPad} x2={leftPad} y2={topPad + plotH} />
          <line x1={leftPad} y1={topPad + plotH} x2={leftPad + plotW} y2={topPad + plotH} />
        </g>

        {/* Optional Inclined Plane Slope Reference Line (clamped inside plot bounds) */}
        {typeof graph.referenceSlopeDeg === 'number' && Math.abs(graph.referenceSlopeDeg) > 0.1 && (
          (() => {
            const rad = (graph.referenceSlopeDeg * Math.PI) / 180;
            const slope = Math.tan(rad);
            if (!Number.isFinite(slope) || Math.abs(slope) > 100) return null;
            const rawPts = [
              { x: safeBounds.xMin, y: safeBounds.xMin * slope },
              { x: safeBounds.xMax, y: safeBounds.xMax * slope },
              ...(Math.abs(slope) > 1e-6
                ? [
                    { x: safeBounds.yMin / slope, y: safeBounds.yMin },
                    { x: safeBounds.yMax / slope, y: safeBounds.yMax },
                  ]
                : []),
            ].filter(
              (pt) =>
                pt.x >= safeBounds.xMin - 1e-6 &&
                pt.x <= safeBounds.xMax + 1e-6 &&
                pt.y >= safeBounds.yMin - 1e-6 &&
                pt.y <= safeBounds.yMax + 1e-6
            );
            if (rawPts.length < 2) return null;
            rawPts.sort((a, b) => a.x - b.x);
            const p0 = rawPts[0];
            const p1 = rawPts[rawPts.length - 1];
            const labelX = Math.min(leftPad + plotW - 10, Math.max(leftPad + 86, toSvgX((p0.x + p1.x) * 0.65)));
            const labelY = Math.min(topPad + plotH - 10, Math.max(topPad + 16, toSvgY((p0.y + p1.y) * 0.5) - 6));
            return (
              <g>
                <line
                  x1={toSvgX(p0.x)}
                  y1={toSvgY(p0.y)}
                  x2={toSvgX(p1.x)}
                  y2={toSvgY(p1.y)}
                  stroke="#9c7426"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                />
                <rect
                  x={labelX - 80}
                  y={labelY - 10}
                  width="82"
                  height="14"
                  rx="3"
                  fill="#fffdf9"
                  fillOpacity="0.9"
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="end"
                  fontSize="9"
                  fontWeight="700"
                  fill="#9c7426"
                >
                  Incline β = {graph.referenceSlopeDeg}°
                </text>
              </g>
            );
          })()
        )}

        {/* Plotted Data Series */}
        {graph.series.map((s, idx) => {
          const color = s.color || DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length];
          const sorted = [...s.points].sort((a, b) => a.x - b.x);
          if (sorted.length === 0) return null;
          const d = sorted
            .map(
              (pt, pIdx) =>
                `${pIdx === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(1)} ${toSvgY(pt.y).toFixed(1)}`
            )
            .join(' ');
          return (
            <path
              key={s.id || idx}
              d={d}
              fill="none"
              stroke={color}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={s.dashed ? '5 4' : undefined}
            />
          );
        })}

        {/* Vertical Probe Line & Series Dots */}
        <line
          x1={probeSvgX}
          y1={topPad}
          x2={probeSvgX}
          y2={topPad + plotH}
          stroke="#d4af61"
          strokeWidth="1.3"
          strokeDasharray="3 3"
        />
        {graph.series.map((s, idx) => {
          const py = interpolateY(s.points, probeX);
          if (py === null) return null;
          const color = s.color || DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length];
          return (
            <circle
              key={`probe-${s.id || idx}`}
              cx={probeSvgX}
              cy={toSvgY(py)}
              r="4.2"
              fill="#fff"
              stroke={color}
              strokeWidth="2.2"
            />
          );
        })}

        {/* Annotated Key Points */}
        {placedKeyPoints.map((item, idx) => (
          <g key={`kp-${idx}`}>
            <circle cx={item.kx} cy={item.ky} r="4.5" fill="#d4af61" stroke="#202b43" strokeWidth="1.6" />
            {item.label && (
              <>
                <rect
                  x={item.rectX}
                  y={item.rectY}
                  width={item.boxW}
                  height="16"
                  rx="4"
                  fill="#fffdf9"
                  fillOpacity="0.93"
                  stroke="#e2d9ce"
                  strokeWidth="0.75"
                />
                <text
                  x={item.textX}
                  y={item.textY}
                  textAnchor={item.anchor}
                  fontSize="8.8"
                  fontWeight="700"
                  fill="#641c32"
                >
                  {item.label}
                </text>
              </>
            )}
          </g>
        ))}

        {/* Tick Numbers */}
        {xTicks.map((t, i) => (
          <text
            key={`tx-${i}`}
            x={t.x}
            y={topPad + plotH + 17}
            textAnchor="middle"
            fontSize="9.2"
            fontFamily="monospace"
            fill="#555960"
          >
            {formatTick(t.val)}
          </text>
        ))}
        {yTicks.map((t, i) => (
          <text
            key={`ty-${i}`}
            x={leftPad - 9}
            y={t.y + 3}
            textAnchor="end"
            fontSize="9.2"
            fontFamily="monospace"
            fill="#555960"
          >
            {t.text}
          </text>
        ))}

        {/* Axis Titles */}
        <text
          x={leftPad + plotW / 2}
          y={height - 10}
          textAnchor="middle"
          fontSize="10.2"
          fontWeight="600"
          fill="#202b43"
        >
          {xAxisTitle}
        </text>
        <text
          x="16"
          y={topPad + plotH / 2}
          textAnchor="middle"
          fontSize="10.2"
          fontWeight="600"
          fill="#202b43"
          transform={`rotate(-90 16 ${topPad + plotH / 2})`}
        >
          {yAxisTitle.length > 30 ? `${yAxisTitle.slice(0, 29)}…` : yAxisTitle}
        </text>
      </svg>

      {/* Interactive Coordinate Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule/80 bg-paper/65 px-3 py-2 text-xs">
        <label className="flex min-w-[180px] flex-1 items-center gap-2.5 font-medium text-[#202b43]">
          <span className="shrink-0">Inspect Coordinate</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={probeRatio}
            onChange={(e) => setProbeRatio(Number(e.target.value))}
            className="h-1.5 flex-1 accent-[#641c32] cursor-pointer"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="font-bold text-[#202b43]">
            x = {formatTick(probeX)}
            {graph.xUnit ? ` ${graph.xUnit}` : ''}
          </span>
          {graph.series.map((s, idx) => {
            const py = interpolateY(s.points, probeX);
            if (py === null) return null;
            const color = s.color || DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length];
            return (
              <span key={s.id || idx} style={{ color }} className="font-semibold">
                {s.label}: {formatTick(py)}
                {graph.yUnit ? ` ${graph.yUnit}` : ''}
              </span>
            );
          })}
        </div>
      </div>

      {graph.caption && <p className="text-xs text-ink-muted">{graph.caption}</p>}
    </div>
  );
}

interface SchematicRendererProps {
  schematic: SchematicSpec;
}

export function SchematicRenderer({ schematic }: SchematicRendererProps) {
  const isModularBoxFlow =
    schematic.kind === 'reaction_profile' ||
    schematic.kind === 'bio_process' ||
    schematic.kind === 'custom_concept';

  const visibleParts = schematic.parts.slice(0, 4);
  const svgWidth = isModularBoxFlow ? 480 : 380;
  const svgHeight = isModularBoxFlow ? (visibleParts.length > 3 ? 236 : 196) : 185;

  return (
    <div className="space-y-3 rounded-xl border border-rule bg-[#fffdf9] p-4">
      <div>
        <h4 className="font-display text-base font-bold text-[#202b43]">{schematic.title}</h4>
        <p className="mt-0.5 text-xs text-[#202b43]/75">{schematic.summary}</p>
        {schematic.formula && (
          <p className="mt-1 font-mono text-xs font-semibold text-[#641c32]">{schematic.formula}</p>
        )}
      </div>

      {/* Focused Visual Schematic SVG */}
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        role="img"
        aria-label={schematic.title || 'Scientific diagram'}
        className="mx-auto h-auto w-full max-w-[560px] rounded-lg border border-rule/70 bg-paper/45"
      >
        {schematic.kind === 'inclined_projectile' && (
          <>
            <line x1="42" y1="154" x2="342" y2="154" stroke="#94a3b8" strokeDasharray="4 3" strokeWidth="1.2" />
            <polygon points="42,154 328,74 328,154" fill="#f5ebd7" fillOpacity="0.8" stroke="#202b43" strokeWidth="1.6" />
            <path d="M42 154Q168 18 286 86" fill="none" stroke="#641c32" strokeWidth="2.8" strokeDasharray="5 4" />
            <line x1="42" y1="154" x2="102" y2="98" stroke="#d4af61" strokeWidth="2.4" />
            <circle cx="286" cy="86" r="4.5" fill="#641c32" />
            <text x="48" y="88" fontSize="9.2" fontWeight="700" fill="#9c7426">v₀ (angle α above slope)</text>
            <text x="206" y="144" fontSize="9" fontWeight="700" fill="#202b43">Incline angle β</text>
            <text x="340" y="72" textAnchor="end" fontSize="9" fontWeight="700" fill="#641c32">Impact R_inc</text>
            <line x1="168" y1="74" x2="168" y2="112" stroke="#2563eb" strokeWidth="2" />
            <rect x="172" y="91" width="96" height="14" rx="3" fill="#fffdf9" fillOpacity="0.88" />
            <text x="176" y="101" fontSize="8.6" fontWeight="700" fill="#2563eb">g cosβ ⊥ / g sinβ ∥</text>
          </>
        )}

        {schematic.kind === 'forces_incline' && (
          <>
            <polygon points="56,154 316,154 316,58" fill="#f5ebd7" stroke="#202b43" strokeWidth="2" />
            <g transform="translate(202, 98) rotate(-20)">
              <rect x="-20" y="-26" width="40" height="26" rx="4" fill="#202b43" stroke="#d4af61" strokeWidth="2" />
              <line x1="0" y1="-26" x2="0" y2="-66" stroke="#059669" strokeWidth="2.4" />
              <text x="6" y="-58" fontSize="9.5" fontWeight="700" fill="#059669">Normal N</text>
              <line x1="20" y1="-13" x2="64" y2="-13" stroke="#d4af61" strokeWidth="2.4" />
              <text x="24" y="-19" fontSize="9" fontWeight="700" fill="#9c7426">Friction fk</text>
              <line x1="-20" y1="-13" x2="-66" y2="-13" stroke="#641c32" strokeWidth="2.4" />
              <text x="-24" y="-19" textAnchor="end" fontSize="9" fontWeight="700" fill="#641c32">mg sinθ</text>
            </g>
            <line x1="202" y1="88" x2="202" y2="140" stroke="#2563eb" strokeWidth="2.2" />
            <text x="208" y="136" fontSize="9.5" fontWeight="700" fill="#2563eb">Weight mg</text>
          </>
        )}

        {schematic.kind === 'kinematics_vectors' && (
          <>
            <line x1="36" y1="142" x2="344" y2="142" stroke="#202b43" strokeWidth="1.6" />
            <circle cx="66" cy="126" r="10" fill="#202b43" />
            <circle cx="268" cy="126" r="10" fill="#641c32" />
            <line x1="78" y1="126" x2="146" y2="126" stroke="#059669" strokeWidth="2.6" />
            <text x="112" y="114" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#059669">u / v₀</text>
            <line x1="66" y1="78" x2="268" y2="78" stroke="#d4af61" strokeWidth="2.2" strokeDasharray="4 3" />
            <text x="167" y="70" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#9c7426">Displacement Δx (given time t)</text>
            <line x1="278" y1="126" x2="332" y2="126" stroke="#641c32" strokeWidth="2.6" />
            <text x="305" y="114" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#641c32">v = u + at</text>
          </>
        )}

        {schematic.kind === 'optics_ray' && (
          <>
            <line x1="20" y1="92" x2="360" y2="92" stroke="#202b43" strokeWidth="1.2" />
            <ellipse cx="190" cy="92" rx="9" ry="64" fill="#eff4ff" stroke="#2563eb" strokeWidth="2" />
            <line x1="82" y1="92" x2="82" y2="52" stroke="#202b43" strokeWidth="3" />
            <polyline points="82,52 190,52 296,128" fill="none" stroke="#641c32" strokeWidth="2" />
            <line x1="82" y1="52" x2="296" y2="128" stroke="#d4af61" strokeWidth="2" />
            <line x1="296" y1="92" x2="296" y2="128" stroke="#641c32" strokeWidth="3" />
            <text x="82" y="110" textAnchor="middle" fontSize="9" fontWeight="700" fill="#202b43">Object (u)</text>
            <text x="296" y="84" textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">Image (v)</text>
          </>
        )}

        {schematic.kind === 'circuit_loop' && (
          <>
            <rect x="74" y="34" width="232" height="114" rx="14" fill="none" stroke="#202b43" strokeWidth="3" />
            <rect x="64" y="74" width="20" height="32" fill="#f5ebd7" />
            <line x1="58" y1="84" x2="90" y2="84" stroke="#641c32" strokeWidth="3.5" />
            <line x1="66" y1="96" x2="82" y2="96" stroke="#202b43" strokeWidth="2.5" />
            <circle cx="190" cy="34" r="16" fill="#f8efd6" stroke="#202b43" strokeWidth="2" />
            <text x="190" y="38" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Load R</text>
            <text x="190" y="96" textAnchor="middle" fontSize="11" fontWeight="700" fill="#641c32">V = I · R</text>
          </>
        )}

        {isModularBoxFlow && (
          <>
            {/* Outer blueprint card */}
            <rect
              x="16"
              y="16"
              width={svgWidth - 32}
              height={svgHeight - 32}
              rx="14"
              fill="#fffdf9"
              stroke="#d4af61"
              strokeWidth="1.5"
            />
            {visibleParts.map((part, idx) => {
              const count = Math.max(1, visibleParts.length);
              const isTwoByTwo = count === 4;
              const colIdx = isTwoByTwo ? idx % 2 : idx;
              const rowIdx = isTwoByTwo ? Math.floor(idx / 2) : 0;
              const colsInRow = isTwoByTwo ? 2 : count;
              const gap = colsInRow === 3 ? 16 : 26;
              const innerPadX = 28;
              const usableW = svgWidth - innerPadX * 2;
              const boxW = (usableW - gap * (colsInRow - 1)) / colsInRow;
              const boxH = isTwoByTwo ? 80 : 124;
              const boxX = innerPadX + colIdx * (boxW + gap);
              const boxY = isTwoByTwo ? 28 + rowIdx * 98 : 36;
              const maxChars = boxW >= 180 ? 22 : boxW >= 130 ? 15 : 13;
              const labelLines = wrapSvgLines(part.label, maxChars, 2);
              const badgeLines = part.badge ? wrapSvgLines(part.badge, maxChars + 2, 1) : [];
              const totalTextLines = labelLines.length + badgeLines.length;
              const centerX = boxX + boxW / 2;
              const baseTextY = boxY + boxH / 2 - (totalTextLines - 1) * 7 + 4;
              const clipId = `schematic-box-${idx}`;

              return (
                <g key={part.id || idx}>
                  <defs>
                    <clipPath id={clipId}>
                      <rect x={boxX + 5} y={boxY + 5} width={boxW - 10} height={boxH - 10} rx="7" />
                    </clipPath>
                  </defs>

                  {/* Connector arrow horizontally between sequential boxes */}
                  {((!isTwoByTwo && idx > 0) || (isTwoByTwo && colIdx === 1)) && (
                    <g>
                      <line
                        x1={boxX - gap + 3}
                        y1={boxY + boxH / 2}
                        x2={boxX - 4}
                        y2={boxY + boxH / 2}
                        stroke="#d4af61"
                        strokeWidth="2.2"
                      />
                      <polyline
                        points={`${boxX - 9},${boxY + boxH / 2 - 4} ${boxX - 3},${boxY + boxH / 2} ${boxX - 9},${boxY + boxH / 2 + 4}`}
                        fill="none"
                        stroke="#d4af61"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  )}

                  {/* Row-to-row connector arrow for 2x2 layout */}
                  {isTwoByTwo && idx === 2 && (
                    <path
                      d={`M ${innerPadX + boxW + gap + boxW / 2} ${28 + boxH + 2} V ${28 + boxH + 9} H ${centerX} V ${boxY - 3}`}
                      fill="none"
                      stroke="#d4af61"
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                  )}

                  <rect
                    x={boxX}
                    y={boxY}
                    width={boxW}
                    height={boxH}
                    rx="10"
                    fill={idx % 2 === 0 ? '#f6eaee' : '#eff4ff'}
                    stroke={idx % 2 === 0 ? '#641c32' : '#202b43'}
                    strokeWidth="1.5"
                  />

                  <g clipPath={`url(#${clipId})`}>
                    <text
                      x={centerX}
                      y={baseTextY}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="700"
                      fill="#202b43"
                    >
                      {labelLines.map((line, lIdx) => (
                        <tspan key={lIdx} x={centerX} dy={lIdx === 0 ? 0 : 13}>
                          {line}
                        </tspan>
                      ))}
                    </text>

                    {badgeLines.length > 0 && (
                      <text
                        x={centerX}
                        y={baseTextY + labelLines.length * 13 + 4}
                        textAnchor="middle"
                        fontSize="9.2"
                        fontWeight="600"
                        fill="#641c32"
                      >
                        {badgeLines[0]}
                      </text>
                    )}
                  </g>
                </g>
              );
            })}
          </>
        )}
      </svg>

      {/* Key Labeled Schematic Components */}
      {schematic.parts.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {schematic.parts.map((part, idx) => (
            <div key={part.id || idx} className="rounded-lg border border-rule/80 bg-paper/55 px-3 py-2">
              <p className="text-xs font-bold text-[#202b43] break-words">
                {part.badge ? `${part.badge} · ` : ''}
                {part.label}
              </p>
              {part.detail && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#202b43]/75 break-words">{part.detail}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

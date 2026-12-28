import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';

interface AnalogClockSetterProps {
  totalMinutes: number;
  maxHours?: number;
  accentColor?: string;
  label?: string;
  onChangeMinutes: (minutes: number) => void;
}

type ActiveHand = 'hour' | 'minute';

const DIAL = 192;
const CX = DIAL / 2;
const CY = DIAL / 2;
const FACE_R = 84;
const HOUR_LEN = 46;
const MIN_LEN = 66;

function degToXY(degFromTop: number, radius: number): { x: number; y: number } {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

function pointerToDeg(clientX: number, clientY: number, svg: SVGSVGElement): number {
  const rect = svg.getBoundingClientRect();
  const scaleX = DIAL / rect.width;
  const scaleY = DIAL / rect.height;
  const px = (clientX - rect.left) * scaleX;
  const py = (clientY - rect.top) * scaleY;
  const angleRad = Math.atan2(py - CY, px - CX);
  let deg = (angleRad * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  return deg;
}

function distToPoint(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function AnalogClockSetter({
  totalMinutes,
  maxHours = 12,
  accentColor = '#641c32',
  label = 'Drag either hand to set duration',
  onChangeMinutes,
}: AnalogClockSetterProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingHandRef = useRef<ActiveHand | null>(null);
  const [selectedHand, setSelectedHand] = useState<ActiveHand>('minute');
  const [isDragging, setIsDragging] = useState(false);

  const safeTotal = Math.max(1, Math.min(maxHours * 60, Math.round(totalMinutes)));
  const hours = Math.floor(safeTotal / 60);
  const minutes = safeTotal % 60;

  // Compute hand angles from 12 o'clock (0°)
  const minuteDeg = minutes * 6;
  const hourDeg = ((hours % 12) + minutes / 60) * 30;

  const hourTip = degToXY(hourDeg, HOUR_LEN);
  const minTip = degToXY(minuteDeg, MIN_LEN);

  const applyAngle = (hand: ActiveHand, deg: number) => {
    const maxMins = maxHours * 60;
    if (hand === 'hour') {
      let newHour = Math.round(deg / 30) % 12;
      if (newHour === 0 && maxHours >= 12 && hours >= 11 && minutes === 0) {
        newHour = 12;
      }
      const next = Math.max(1, Math.min(maxMins, newHour * 60 + minutes));
      onChangeMinutes(next);
    } else {
      const snappedMin = Math.round(deg / 6) % 60;
      const baseHour =
        hours >= maxHours && snappedMin > 0
          ? Math.max(0, maxHours - 1)
          : Math.min(maxHours, hours);
      const next = Math.max(1, Math.min(maxMins, baseHour * 60 + snappedMin));
      onChangeMinutes(next);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    e.stopPropagation();
    const rect = svg.getBoundingClientRect();
    const scaleX = DIAL / rect.width;
    const scaleY = DIAL / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;

    // Pick whichever hand knob is closer if within comfortable grab radius, else use selectedHand
    const dHour = distToPoint(px, py, hourTip.x, hourTip.y);
    const dMin = distToPoint(px, py, minTip.x, minTip.y);
    let chosen: ActiveHand = selectedHand;
    if (dHour < 22 && dHour <= dMin) {
      chosen = 'hour';
    } else if (dMin < 22) {
      chosen = 'minute';
    }

    draggingHandRef.current = chosen;
    setSelectedHand(chosen);
    setIsDragging(true);
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
    applyAngle(chosen, pointerToDeg(e.clientX, e.clientY, svg));
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const active = draggingHandRef.current;
    if (!svg || !active) return;
    e.stopPropagation();
    applyAngle(active, pointerToDeg(e.clientX, e.clientY, svg));
  };

  const handlePointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    draggingHandRef.current = null;
    setIsDragging(false);
    if (svg) {
      try {
        svg.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
  };

  const adjustHours = (delta: number) => {
    const maxMins = maxHours * 60;
    const next = Math.max(1, Math.min(maxMins, safeTotal + delta * 60));
    onChangeMinutes(next);
  };

  const adjustMinutes = (delta: number) => {
    const maxMins = maxHours * 60;
    const next = Math.max(1, Math.min(maxMins, safeTotal + delta));
    onChangeMinutes(next);
  };

  const hourMarks = Array.from({ length: 12 }, (_, i) => i);
  const minuteTicks = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div className="flex flex-col items-center gap-2.5">
      {/* Active Hand Selector Pills */}
      <div className="flex items-center gap-1 rounded-lg border border-rule bg-paper p-0.5 text-[10.5px] font-semibold">
        <button
          type="button"
          onClick={() => setSelectedHand('hour')}
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
            selectedHand === 'hour'
              ? 'bg-[#202b43] text-[#f5ebd7]'
              : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
          <span>Hour hand ({hours}h)</span>
        </button>
        <button
          type="button"
          onClick={() => setSelectedHand('minute')}
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
            selectedHand === 'minute'
              ? 'bg-[#641c32] text-[#f5ebd7]'
              : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#d4af61]" aria-hidden="true" />
          <span>Minute hand ({String(minutes).padStart(2, '0')}m)</span>
        </button>
      </div>

      {/* Interactive 2-Hand Analog Clock SVG */}
      <div className="relative select-none touch-none">
        <svg
          ref={svgRef}
          width={DIAL}
          height={DIAL}
          viewBox={`0 0 ${DIAL} ${DIAL}`}
          role="slider"
          tabIndex={0}
          aria-label={`Analog clock timer setter: ${hours} hours ${minutes} minutes`}
          aria-valuemin={1}
          aria-valuemax={maxHours * 60}
          aria-valuenow={safeTotal}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (selectedHand === 'hour') adjustHours(1);
              else adjustMinutes(1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              if (selectedHand === 'hour') adjustHours(-1);
              else adjustMinutes(-1);
            }
          }}
          className={`block drop-shadow-[0_6px_18px_rgba(32,43,67,0.12)] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Outer brass bezel */}
          <circle
            cx={CX}
            cy={CY}
            r={FACE_R + 7}
            fill="#f8efd6"
            stroke="#d4af61"
            strokeWidth={2.5}
          />
          {/* Inner parchment dial */}
          <circle
            cx={CX}
            cy={CY}
            r={FACE_R}
            fill="#fffdfa"
            stroke="#e2d9ce"
            strokeWidth={1.2}
          />

          {/* 60 subtle minute ticks */}
          {minuteTicks.map((i) => {
            const isHour = i % 5 === 0;
            const inner = degToXY(i * 6, isHour ? FACE_R - 10 : FACE_R - 5);
            const outer = degToXY(i * 6, FACE_R - 1.5);
            return (
              <line
                key={i}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={isHour ? '#202b43' : '#cfc4b2'}
                strokeWidth={isHour ? 2 : 1}
                strokeLinecap="round"
              />
            );
          })}

          {/* Numerals 1–12 */}
          {hourMarks.map((h) => {
            const displayNum = h === 0 ? 12 : h;
            const pos = degToXY(h * 30, FACE_R - 20);
            const isCardinal = h % 3 === 0;
            return (
              <text
                key={h}
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fontSize={isCardinal ? 11.5 : 9.5}
                fontWeight={isCardinal ? 800 : 600}
                fill={isCardinal ? '#202b43' : '#6f737a'}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {displayNum}
              </text>
            );
          })}

          {/* Subtle digital readout inside lower half of clock */}
          <text
            x={CX}
            y={CY + 34}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fill={accentColor}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes} min`}
          </text>

          {/* Hour Hand (short, thick navy) */}
          <g>
            <line
              x1={CX}
              y1={CY}
              x2={hourTip.x}
              y2={hourTip.y}
              stroke="#202b43"
              strokeWidth={selectedHand === 'hour' ? 5.5 : 4.5}
              strokeLinecap="round"
            />
            <circle
              cx={hourTip.x}
              cy={hourTip.y}
              r={selectedHand === 'hour' ? 8.5 : 6.5}
              fill="#202b43"
              stroke="#f5ebd7"
              strokeWidth={2}
            />
          </g>

          {/* Minute Hand (long, sleek burgundy with gold grab knob) */}
          <g>
            <line
              x1={CX}
              y1={CY}
              x2={minTip.x}
              y2={minTip.y}
              stroke={accentColor}
              strokeWidth={selectedHand === 'minute' ? 3.8 : 3}
              strokeLinecap="round"
            />
            <circle
              cx={minTip.x}
              cy={minTip.y}
              r={selectedHand === 'minute' ? 8 : 6}
              fill={accentColor}
              stroke="#d4af61"
              strokeWidth={2.2}
            />
          </g>

          {/* Brass center pivot pin */}
          <circle cx={CX} cy={CY} r={5.5} fill="#d4af61" stroke="#202b43" strokeWidth={1.8} />
        </svg>
      </div>

      {/* Helper caption */}
      <p className="text-[10.5px] font-medium text-ink-muted">{label}</p>

      {/* Fine Stepper Controls (Hours & Minutes) */}
      <div className="grid w-full grid-cols-2 gap-2">
        <div className="flex items-center justify-between rounded-xl border border-rule bg-paper px-2 py-1">
          <button
            type="button"
            onClick={() => adjustHours(-1)}
            aria-label="Subtract 1 hour"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Minus className="h-3 w-3" aria-hidden="true" />
          </button>
          <span className="font-mono text-[11px] font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
            {hours} hr{hours === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={() => adjustHours(1)}
            aria-label="Add 1 hour"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-rule bg-paper px-2 py-1">
          <button
            type="button"
            onClick={() => adjustMinutes(-5)}
            aria-label="Subtract 5 minutes"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Minus className="h-3 w-3" aria-hidden="true" />
          </button>
          <span className="font-mono text-[11px] font-bold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
            {String(minutes).padStart(2, '0')} min
          </span>
          <button
            type="button"
            onClick={() => adjustMinutes(5)}
            aria-label="Add 5 minutes"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

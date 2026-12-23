import React from 'react';

type ShapeType = 'square' | 'circle' | 'triangle';

interface FloatingShape {
  id: string;
  type: ShapeType;
  size: number;
  left: string;
  top: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  duration: string;
  delay: string;
  driftX: string;
  driftY: string;
  rotateStart: string;
  rotateEnd: string;
}

const AMBIENT_SHAPES: FloatingShape[] = [
  {
    id: 'sq-1',
    type: 'square',
    size: 52,
    left: '6%',
    top: '12%',
    stroke: '#d4af61',
    strokeWidth: 1.6,
    opacity: 0.32,
    duration: '14s',
    delay: '-2s',
    driftX: '36px',
    driftY: '-42px',
    rotateStart: '0deg',
    rotateEnd: '72deg',
  },
  {
    id: 'cir-1',
    type: 'circle',
    size: 64,
    left: '86%',
    top: '10%',
    stroke: '#8faee8',
    strokeWidth: 1.5,
    opacity: 0.3,
    duration: '16s',
    delay: '-5s',
    driftX: '-38px',
    driftY: '34px',
    rotateStart: '0deg',
    rotateEnd: '45deg',
  },
  {
    id: 'tri-1',
    type: 'triangle',
    size: 50,
    left: '16%',
    top: '44%',
    stroke: '#c68396',
    strokeWidth: 1.6,
    opacity: 0.28,
    duration: '15s',
    delay: '-7s',
    driftX: '42px',
    driftY: '32px',
    rotateStart: '-20deg',
    rotateEnd: '65deg',
  },
  {
    id: 'cir-2',
    type: 'circle',
    size: 36,
    left: '34%',
    top: '18%',
    stroke: '#86b8a7',
    strokeWidth: 1.5,
    opacity: 0.3,
    duration: '12s',
    delay: '-3s',
    driftX: '-28px',
    driftY: '38px',
    rotateStart: '0deg',
    rotateEnd: '30deg',
  },
  {
    id: 'sq-2',
    type: 'square',
    size: 40,
    left: '74%',
    top: '28%',
    stroke: '#c8a66e',
    strokeWidth: 1.5,
    opacity: 0.28,
    duration: '14s',
    delay: '-8s',
    driftX: '30px',
    driftY: '-44px',
    rotateStart: '15deg',
    rotateEnd: '-55deg',
  },
  {
    id: 'tri-2',
    type: 'triangle',
    size: 58,
    left: '90%',
    top: '52%',
    stroke: '#a89fd4',
    strokeWidth: 1.5,
    opacity: 0.27,
    duration: '17s',
    delay: '-4s',
    driftX: '-40px',
    driftY: '-36px',
    rotateStart: '10deg',
    rotateEnd: '-60deg',
  },
  {
    id: 'cir-3',
    type: 'circle',
    size: 52,
    left: '58%',
    top: '14%',
    stroke: '#c68396',
    strokeWidth: 1.45,
    opacity: 0.25,
    duration: '15s',
    delay: '-10s',
    driftX: '34px',
    driftY: '28px',
    rotateStart: '0deg',
    rotateEnd: '45deg',
  },
  {
    id: 'sq-3',
    type: 'square',
    size: 30,
    left: '48%',
    top: '62%',
    stroke: '#8faee8',
    strokeWidth: 1.5,
    opacity: 0.27,
    duration: '13s',
    delay: '-6s',
    driftX: '-32px',
    driftY: '38px',
    rotateStart: '10deg',
    rotateEnd: '85deg',
  },
  {
    id: 'tri-3',
    type: 'triangle',
    size: 38,
    left: '28%',
    top: '76%',
    stroke: '#d4af61',
    strokeWidth: 1.6,
    opacity: 0.3,
    duration: '14s',
    delay: '-1s',
    driftX: '38px',
    driftY: '-32px',
    rotateStart: '-30deg',
    rotateEnd: '45deg',
  },
  {
    id: 'cir-4',
    type: 'circle',
    size: 46,
    left: '8%',
    top: '80%',
    stroke: '#86b8a7',
    strokeWidth: 1.5,
    opacity: 0.29,
    duration: '16s',
    delay: '-9s',
    driftX: '34px',
    driftY: '-38px',
    rotateStart: '0deg',
    rotateEnd: '30deg',
  },
  {
    id: 'sq-4',
    type: 'square',
    size: 60,
    left: '78%',
    top: '82%',
    stroke: '#c68396',
    strokeWidth: 1.45,
    opacity: 0.26,
    duration: '18s',
    delay: '-11s',
    driftX: '-36px',
    driftY: '-34px',
    rotateStart: '-20deg',
    rotateEnd: '50deg',
  },
  {
    id: 'tri-4',
    type: 'triangle',
    size: 34,
    left: '64%',
    top: '44%',
    stroke: '#86b8a7',
    strokeWidth: 1.5,
    opacity: 0.26,
    duration: '13s',
    delay: '-4s',
    driftX: '-26px',
    driftY: '-36px',
    rotateStart: '12deg',
    rotateEnd: '-65deg',
  },
  {
    id: 'cir-5',
    type: 'circle',
    size: 26,
    left: '44%',
    top: '36%',
    stroke: '#d4af61',
    strokeWidth: 1.5,
    opacity: 0.26,
    duration: '11s',
    delay: '-5s',
    driftX: '24px',
    driftY: '30px',
    rotateStart: '0deg',
    rotateEnd: '30deg',
  },
  {
    id: 'sq-5',
    type: 'square',
    size: 24,
    left: '22%',
    top: '26%',
    stroke: '#a89fd4',
    strokeWidth: 1.5,
    opacity: 0.28,
    duration: '12s',
    delay: '-2s',
    driftX: '28px',
    driftY: '32px',
    rotateStart: '20deg',
    rotateEnd: '90deg',
  },
  {
    id: 'tri-5',
    type: 'triangle',
    size: 44,
    left: '55%',
    top: '86%',
    stroke: '#8faee8',
    strokeWidth: 1.5,
    opacity: 0.27,
    duration: '15s',
    delay: '-8s',
    driftX: '32px',
    driftY: '-38px',
    rotateStart: '-15deg',
    rotateEnd: '60deg',
  },
];

export function AmbientShapesBackground() {
  return (
    <div
      aria-hidden="true"
      className="no-print lumen-ambient-shapes-layer pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {AMBIENT_SHAPES.map((shape) => {
        const style = {
          left: shape.left,
          top: shape.top,
          width: `${shape.size}px`,
          height: `${shape.size}px`,
          color: shape.stroke,
          ['--shape-opacity' as string]: shape.opacity,
          ['--shape-drift-x' as string]: shape.driftX,
          ['--shape-drift-y' as string]: shape.driftY,
          ['--shape-rot-start' as string]: shape.rotateStart,
          ['--shape-rot-end' as string]: shape.rotateEnd,
          animationDuration: shape.duration,
          animationDelay: shape.delay,
        } as React.CSSProperties;

        return (
          <svg
            key={shape.id}
            viewBox="0 0 64 64"
            fill="none"
            className="lumen-ambient-shape absolute"
            style={style}
          >
            {shape.type === 'square' && (
              <rect
                x="10"
                y="10"
                width="44"
                height="44"
                rx="5"
                fill="none"
                stroke="currentColor"
                strokeWidth={shape.strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {shape.type === 'circle' && (
              <circle
                cx="32"
                cy="32"
                r="23"
                fill="none"
                stroke="currentColor"
                strokeWidth={shape.strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {shape.type === 'triangle' && (
              <polygon
                points="32,9 56,51 8,51"
                fill="none"
                stroke="currentColor"
                strokeWidth={shape.strokeWidth}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
        );
      })}
    </div>
  );
}

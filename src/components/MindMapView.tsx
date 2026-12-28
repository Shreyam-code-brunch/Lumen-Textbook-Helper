import { useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  RefreshCw,
  Loader2,
  Sparkles,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import {
  LANGUAGE_MAP,
  MindMapCategory,
  MindMapData,
  MindMapNode,
  OutputLanguage,
} from '../types/study';
import { useTheme } from '../lib/theme';

interface MindMapViewProps {
  mindMap?: MindMapData;
  language: OutputLanguage;
  isGenerating: boolean;
  onGenerate: () => void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
}

interface PositionedNode {
  node: MindMapNode;
  x: number;
  y: number;
  depth: number;
  parentX?: number;
  parentY?: number;
}

const CATEGORY_COLORS: Record<
  MindMapCategory,
  { fill: string; stroke: string; text: string; badgeBg: string; label: string }
> = {
  core: {
    fill: '#641c32',
    stroke: '#d4af61',
    text: '#f5ebd7',
    badgeBg: '#f6eaee',
    label: 'Central Concept',
  },
  burgundy: {
    fill: '#f6eaee',
    stroke: '#641c32',
    text: '#481224',
    badgeBg: '#f6eaee',
    label: 'Primary Theme',
  },
  navy: {
    fill: '#eef1f7',
    stroke: '#202b43',
    text: '#202b43',
    badgeBg: '#eef1f7',
    label: 'Key Mechanism',
  },
  gold: {
    fill: '#f8efd6',
    stroke: '#9c7426',
    text: '#5c4212',
    badgeBg: '#f8efd6',
    label: 'Definition / Rule',
  },
  emerald: {
    fill: '#ecfdf5',
    stroke: '#059669',
    text: '#065f46',
    badgeBg: '#ecfdf5',
    label: 'Outcome / Fact',
  },
  cobalt: {
    fill: '#eff4ff',
    stroke: '#2563eb',
    text: '#1e3a8a',
    badgeBg: '#eff4ff',
    label: 'Process / Link',
  },
  amber: {
    fill: '#fef6e4',
    stroke: '#d97706',
    text: '#78350f',
    badgeBg: '#fef6e4',
    label: 'Example / Context',
  },
};

const DARK_CATEGORY_COLORS: Record<
  MindMapCategory,
  { fill: string; stroke: string; text: string; badgeBg: string; label: string }
> = {
  core: {
    fill: '#7c2540',
    stroke: '#f0c96e',
    text: '#fbf5ea',
    badgeBg: '#2c1520',
    label: 'Central Concept',
  },
  burgundy: {
    fill: '#2c1520',
    stroke: '#f29eb3',
    text: '#fce7ed',
    badgeBg: '#2c1520',
    label: 'Primary Theme',
  },
  navy: {
    fill: '#1b2436',
    stroke: '#93c5fd',
    text: '#e8edf6',
    badgeBg: '#1b2436',
    label: 'Key Mechanism',
  },
  gold: {
    fill: '#2a2213',
    stroke: '#f0c96e',
    text: '#fef3c7',
    badgeBg: '#2a2213',
    label: 'Definition / Rule',
  },
  emerald: {
    fill: '#0e2821',
    stroke: '#34d399',
    text: '#d1fae5',
    badgeBg: '#0e2821',
    label: 'Outcome / Fact',
  },
  cobalt: {
    fill: '#162447',
    stroke: '#60a5fa',
    text: '#dbeafe',
    badgeBg: '#162447',
    label: 'Process / Link',
  },
  amber: {
    fill: '#2b2010',
    stroke: '#fbbf24',
    text: '#fef3c7',
    badgeBg: '#2b2010',
    label: 'Example / Context',
  },
};

const CANVAS_W = 1040;
const CANVAS_H = 580;

export function MindMapView({
  mindMap,
  language,
  isGenerating,
  onGenerate,
  onNotify,
}: MindMapViewProps) {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [selectedNode, setSelectedNode] = useState<MindMapNode | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [nodeOffsets, setNodeOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [theme] = useTheme();
  const isDark = theme === 'dark';
  const palette = isDark ? DARK_CATEGORY_COLORS : CATEGORY_COLORS;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'node'; nodeId: string; startX: number; startY: number; origDx: number; origDy: number }
    | null
  >(null);

  const positioned = useMemo(() => {
    if (!mindMap) return [] as PositionedNode[];
    const items: PositionedNode[] = [];
    const rootX = CANVAS_W / 2;
    const rootY = CANVAS_H / 2;
    const rootOff = nodeOffsets[mindMap.root.id] || { dx: 0, dy: 0 };
    const rx = rootX + rootOff.dx;
    const ry = rootY + rootOff.dy;
    items.push({ node: mindMap.root, x: rx, y: ry, depth: 0 });

    const branches = mindMap.root.children || [];
    const leftCount = Math.ceil(branches.length / 2);

    branches.forEach((branch, idx) => {
      const isLeft = idx < leftCount;
      const sideIdx = isLeft ? idx : idx - leftCount;
      const sideTotal = isLeft ? leftCount : branches.length - leftCount;
      const spreadY = sideTotal === 1 ? 0 : (sideIdx / (sideTotal - 1) - 0.5) * 320;
      const bOff = nodeOffsets[branch.id] || { dx: 0, dy: 0 };
      const bx = rx + (isLeft ? -255 : 255) + bOff.dx;
      const by = ry + spreadY + bOff.dy;
      items.push({ node: branch, x: bx, y: by, depth: 1, parentX: rx, parentY: ry });

      if (!collapsedIds[branch.id] && branch.children && branch.children.length > 0) {
        const subTotal = branch.children.length;
        branch.children.forEach((sub, sIdx) => {
          const subSpread = subTotal === 1 ? 0 : (sIdx / (subTotal - 1) - 0.5) * 116;
          const sOff = nodeOffsets[sub.id] || { dx: 0, dy: 0 };
          const sx = bx + (isLeft ? -195 : 195) + sOff.dx;
          const sy = by + subSpread + sOff.dy;
          items.push({ node: sub, x: sx, y: sy, depth: 2, parentX: bx, parentY: by });
        });
      }
    });

    return items;
  }, [mindMap, collapsedIds, nodeOffsets]);

  const handleExportSvg = () => {
    const svg = svgRef.current;
    if (!svg || !mindMap) return;
    try {
      const serializer = new XMLSerializer();
      const source = serializer.serializeToString(svg);
      const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = mindMap.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'mind-map';
      a.download = `lumen-${slug}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('ok', 'Exported mind map as SVG.');
    } catch {
      onNotify('error', 'Could not export mind map.');
    }
  };

  if (!mindMap) {
    return (
      <section className="stagger-rise rounded-2xl border border-[#d4af61]/45 bg-[#eef1f7]/75 dark:bg-[#1a2232]/75 p-8 text-center sm:p-10">
        <p className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Visual Concept Architecture</p>
        <h2 className="font-display mt-2 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-3xl">
          Map Every Concept Visually
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#202b43]/75 dark:text-[#d5dbe7]">
          Generate an interactive, expandable, zoomable mind map in{' '}
          {LANGUAGE_MAP[language].shortLabel} showing how core ideas and sub-concepts connect.
        </p>
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#202b43] px-6 py-2.5 text-sm font-semibold text-[#f5ebd7] transition-colors hover:bg-[#172033] disabled:opacity-65 cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Building Mind Map...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
              <span>Generate Mind Map</span>
            </>
          )}
        </button>
      </section>
    );
  }

  const activeNode = selectedNode || mindMap.root;
  const activeStyle = palette[activeNode.category] || palette.core;

  return (
    <section className="stagger-rise rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.18)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
            Interactive Mind Map · Drag nodes or pan canvas
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
            {mindMap.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rule bg-paper text-ink hover:bg-slate-50 cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-xs font-semibold text-ink-muted tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.65, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rule bg-paper text-ink hover:bg-slate-50 cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
              setNodeOffsets({});
            }}
            aria-label="Reset mind map layout"
            title="Reset zoom & layout"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rule bg-paper text-ink hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export SVG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCollapsedIds({});
              setNodeOffsets({});
              setSelectedNode(null);
              onGenerate();
            }}
            disabled={isGenerating}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-55 cursor-pointer whitespace-nowrap"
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

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive pan/zoom/drag SVG stage */}
        <div
          className="relative h-[420px] overflow-hidden rounded-xl border border-rule bg-[#fcf9f3] lg:col-span-8 sm:h-[480px] select-none touch-none"
          style={{
            backgroundImage: 'radial-gradient(#dcd1c2 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
          onPointerDown={(e) => {
            if ((e.target as Element).closest('[data-node="true"]')) return;
            dragStateRef.current = {
              kind: 'pan',
              startX: e.clientX,
              startY: e.clientY,
              origX: pan.x,
              origY: pan.y,
            };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const drag = dragStateRef.current;
            if (!drag) return;
            const dx = (e.clientX - drag.startX) / zoom;
            const dy = (e.clientY - drag.startY) / zoom;
            if (drag.kind === 'pan') {
              setPan({ x: drag.origX + (e.clientX - drag.startX), y: drag.origY + (e.clientY - drag.startY) });
            } else {
              setNodeOffsets((prev) => ({
                ...prev,
                [drag.nodeId]: { dx: drag.origDx + dx, dy: drag.origDy + dy },
              }));
            }
          }}
          onPointerUp={() => {
            dragStateRef.current = null;
          }}
          onPointerCancel={() => {
            dragStateRef.current = null;
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="h-full w-full cursor-grab active:cursor-grabbing"
          >
            <g transform={`translate(${pan.x}, ${pan.y}) translate(${CANVAS_W / 2}, ${CANVAS_H / 2}) scale(${zoom}) translate(${-CANVAS_W / 2}, ${-CANVAS_H / 2})`}>
              {/* Connecting curved branches */}
              {positioned
                .filter((p) => p.parentX !== undefined && p.parentY !== undefined)
                .map((p) => {
                  const style = palette[p.node.category] || palette.navy;
                  const midX = ((p.parentX ?? 0) + p.x) / 2;
                  const d = `M ${p.parentX} ${p.parentY} C ${midX} ${p.parentY}, ${midX} ${p.y}, ${p.x} ${p.y}`;
                  return (
                    <path
                      key={`edge-${p.node.id}`}
                      d={d}
                      fill="none"
                      stroke={style.stroke}
                      strokeOpacity={p.depth === 1 ? 0.72 : 0.45}
                      strokeWidth={p.depth === 1 ? 2.6 : 1.7}
                      strokeLinecap="round"
                      className="mindmap-branch-path"
                    />
                  );
                })}

              {/* Nodes */}
              {positioned.map((p) => {
                const style = palette[p.node.category] || palette.navy;
                const isSelected = activeNode.id === p.node.id;
                const hasChildren = Boolean(p.node.children && p.node.children.length > 0 && p.depth === 1);
                const isCollapsed = Boolean(collapsedIds[p.node.id]);
                const boxW = p.depth === 0 ? 192 : p.depth === 1 ? 172 : 154;
                const boxH = p.depth === 0 ? 64 : p.depth === 1 ? 52 : 46;
                const maxLineChars = p.depth === 0 ? 17 : p.depth === 1 ? 16 : 15;
                const words = p.node.label.trim().split(/\s+/);
                const lines: string[] = [];
                let cur = '';
                for (const w of words) {
                  const next = cur ? `${cur} ${w}` : w;
                  if (next.length <= maxLineChars) {
                    cur = next;
                  } else {
                    if (cur) lines.push(cur);
                    if (lines.length >= 2) {
                      cur = '';
                      break;
                    }
                    cur = w.length > maxLineChars ? `${w.slice(0, maxLineChars - 1)}…` : w;
                  }
                }
                if (cur && lines.length < 2) lines.push(cur);
                if (lines.length === 0) lines.push(p.node.label.slice(0, maxLineChars));
                if (lines.length === 2 && words.join(' ').length > lines.join(' ').length && !lines[1].endsWith('…')) {
                  lines[1] = `${lines[1].slice(0, maxLineChars - 1)}…`;
                }
                const lineH = p.depth === 0 ? 15 : 13.5;
                const startY = lines.length === 1 ? 4.5 : -2.5;

                return (
                  <g
                    key={p.node.id}
                    data-node="true"
                    transform={`translate(${p.x}, ${p.y})`}
                    className="cursor-pointer"
                    onClick={() => setSelectedNode(p.node)}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const off = nodeOffsets[p.node.id] || { dx: 0, dy: 0 };
                      dragStateRef.current = {
                        kind: 'node',
                        nodeId: p.node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origDx: off.dx,
                        origDy: off.dy,
                      };
                      (e.currentTarget as Element).closest('[style]')?.setPointerCapture?.(e.pointerId);
                    }}
                  >
                    <rect
                      x={-boxW / 2}
                      y={-boxH / 2}
                      width={boxW}
                      height={boxH}
                      rx={p.depth === 0 ? 16 : 11}
                      fill={style.fill}
                      stroke={isSelected ? '#d4af61' : style.stroke}
                      strokeWidth={isSelected ? 3 : p.depth === 0 ? 2.4 : 1.6}
                    />
                    <text
                      x="0"
                      y={startY}
                      textAnchor="middle"
                      fill={style.text}
                      fontSize={p.depth === 0 ? 13 : p.depth === 1 ? 11.8 : 10.8}
                      fontWeight={p.depth < 2 ? 700 : 600}
                      fontFamily="Plus Jakarta Sans, Noto Sans Bengali, Noto Sans Devanagari, sans-serif"
                    >
                      {lines.map((line, lIdx) => (
                        <tspan key={lIdx} x="0" dy={lIdx === 0 ? 0 : lineH}>
                          {line}
                        </tspan>
                      ))}
                    </text>

                    {hasChildren && (
                      <g
                        transform={`translate(${p.x < CANVAS_W / 2 ? -boxW / 2 : boxW / 2}, 0)`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsedIds((prev) => ({ ...prev, [p.node.id]: !prev[p.node.id] }));
                        }}
                      >
                        <circle r="10" fill={isDark ? '#131823' : '#fffdfa'} stroke={style.stroke} strokeWidth="1.6" />
                        <text
                          y="4"
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight="700"
                          fill={style.stroke}
                        >
                          {isCollapsed ? '+' : '−'}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Node Explanation Inspector */}
        <aside className="flex flex-col justify-between rounded-xl border border-rule bg-[#f5ebd7]/45 dark:bg-[#231f17]/45 p-5 lg:col-span-4">
          <div>
            <p className="text-xs font-semibold" style={{ color: activeStyle.stroke }}>
              {activeStyle.label}
            </p>
            <h3 className="font-display mt-1 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {activeNode.label}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#202b43]/85 dark:text-[#eef0f6]">
              {activeNode.summary}
            </p>

            {/* Quick branch toggle list */}
            {mindMap.root.children && mindMap.root.children.length > 0 && (
              <div className="mt-5 border-t border-rule/80 pt-4">
                <p className="text-xs font-semibold text-ink-muted">Explore Branches</p>
                <ul className="mt-2 space-y-1.5">
                  {mindMap.root.children.map((branch) => {
                    const isCollapsed = Boolean(collapsedIds[branch.id]);
                    const bc = palette[branch.category] || palette.navy;
                    return (
                      <li key={branch.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedNode(branch)}
                          className={`flex-1 truncate text-left text-xs font-semibold transition-colors cursor-pointer ${
                            activeNode.id === branch.id ? 'text-[#641c32] dark:text-[#f4a4b8]' : 'text-[#202b43] dark:text-[#f3f0e8] hover:text-[#641c32] dark:hover:text-[#f4a4b8]'
                          }`}
                        >
                          <span
                            className="mr-2 inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: bc.stroke }}
                            aria-hidden="true"
                          />
                          {branch.label}
                        </button>
                        {branch.children && branch.children.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedIds((prev) => ({ ...prev, [branch.id]: !prev[branch.id] }))
                            }
                            aria-label={isCollapsed ? `Expand ${branch.label}` : `Collapse ${branch.label}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-rule bg-sheet text-ink-muted hover:text-ink cursor-pointer"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <p className="mt-4 text-[11px] text-ink-muted">
            Click any node to read its explanation, drag nodes to rearrange, or toggle +/− to collapse branches.
          </p>
        </aside>
      </div>
    </section>
  );
}

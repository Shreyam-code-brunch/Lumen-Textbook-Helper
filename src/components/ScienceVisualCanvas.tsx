import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { ScienceSimulationKind, VisualLabParams } from '../types/study';
import { InteractiveTimeline } from './InteractiveTimeline';

interface ScienceVisualCanvasProps {
  kind: ScienceSimulationKind;
  title?: string;
  xAxis?: string;
  yAxis?: string;
  initialParams?: VisualLabParams;
  compact?: boolean;
}

const GRAVITY = 9.81;

function clampNum(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function ScienceVisualCanvas({
  kind,
  title,
  xAxis,
  yAxis,
  initialParams,
  compact = false,
}: ScienceVisualCanvasProps) {
  const [isPlaying, setIsPlaying] = useState(!compact);
  const [simTime, setSimTime] = useState(0);

  // Physics controls
  const [angleDeg, setAngleDeg] = useState(() =>
    clampNum(initialParams?.angleDeg ?? (kind === 'forces' ? 30 : 45), 15, 75)
  );
  const [speedMs, setSpeedMs] = useState(() => clampNum(initialParams?.speedMs ?? 26, 12, 45));
  const [amplitude, setAmplitude] = useState(() => clampNum(initialParams?.amplitude ?? 26, 10, 42));
  const [frequencyHz, setFrequencyHz] = useState(() =>
    clampNum(initialParams?.frequencyHz ?? 1.4, 0.5, 3)
  );
  const [voltageV, setVoltageV] = useState(() => clampNum(initialParams?.voltageV ?? 12, 2, 24));
  const [resistanceOhm, setResistanceOhm] = useState(() =>
    clampNum(initialParams?.resistanceOhm ?? 6, 2, 24)
  );
  const [focalLengthCm, setFocalLengthCm] = useState(() =>
    clampNum(initialParams?.focalLengthCm ?? 45, 25, 75)
  );
  const [objectDistCm, setObjectDistCm] = useState(() =>
    clampNum(initialParams?.objectDistCm ?? 95, 35, 145)
  );
  const [withFriction, setWithFriction] = useState(true);
  const [inclineDeg, setInclineDeg] = useState(18);
  const [inclineDir, setInclineDir] = useState<'up' | 'down'>('up');

  // Biology / Geography / Chemistry / Economics interactive states
  const [mitosisStage, setMitosisStage] = useState(0);
  const [tectonicMode, setTectonicMode] = useState<'convergent' | 'divergent' | 'transform'>(
    'convergent'
  );
  const [atmoMode, setAtmoMode] = useState<'cells' | 'seasons'>('cells');
  const [exothermic, setExothermic] = useState(() => initialParams?.exothermic ?? true);
  const [catalystOn, setCatalystOn] = useState(() => initialParams?.catalyst ?? false);
  const [bohrJump, setBohrJump] = useState<'emit' | 'absorb'>('emit');
  const [demandShift, setDemandShift] = useState(0);
  const [supplyShift, setSupplyShift] = useState(0);

  // Reset parameters cleanly when initialParams or kind changes
  useEffect(() => {
    setSimTime(0);
    setIsPlaying(!compact);
    if (initialParams?.angleDeg !== undefined) {
      setAngleDeg(clampNum(initialParams.angleDeg, 15, 75));
    } else {
      setAngleDeg(kind === 'forces' ? 30 : 45);
    }
    if (initialParams?.speedMs !== undefined) setSpeedMs(clampNum(initialParams.speedMs, 12, 45));
    if (initialParams?.amplitude !== undefined) {
      setAmplitude(clampNum(initialParams.amplitude, 10, 42));
    }
    if (initialParams?.frequencyHz !== undefined) {
      setFrequencyHz(clampNum(initialParams.frequencyHz, 0.5, 3));
    }
    if (initialParams?.voltageV !== undefined) setVoltageV(clampNum(initialParams.voltageV, 2, 24));
    if (initialParams?.resistanceOhm !== undefined) {
      setResistanceOhm(clampNum(initialParams.resistanceOhm, 2, 24));
    }
    if (initialParams?.focalLengthCm !== undefined) {
      setFocalLengthCm(clampNum(initialParams.focalLengthCm, 25, 75));
    }
    if (initialParams?.objectDistCm !== undefined) {
      setObjectDistCm(clampNum(initialParams.objectDistCm, 35, 145));
    }
    if (initialParams?.exothermic !== undefined) setExothermic(initialParams.exothermic);
    if (initialParams?.catalyst !== undefined) setCatalystOn(initialParams.catalyst);
  }, [kind, initialParams, compact]);

  // Continuous animation loop respecting prefers-reduced-motion
  useEffect(() => {
    if (!isPlaying) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      setSimTime((prev) => prev + dt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Auto-advance mitosis stage when playing
  useEffect(() => {
    if (kind !== 'cell_division' || !isPlaying || compact) return;
    const id = window.setInterval(() => {
      setMitosisStage((prev) => (prev + 1) % 5);
    }, 2000);
    return () => window.clearInterval(id);
  }, [kind, isPlaying, compact]);

  if (kind === 'timeline') {
    return (
      <InteractiveTimeline
        title={title}
        compact={compact}
        events={[
          { dateOrStep: 'Stage 1', title: 'Initial Condition', detail: 'System baseline or opening historical catalyst.' },
          { dateOrStep: 'Stage 2', title: 'Turning Point', detail: 'Key transition driving measurable change.' },
          { dateOrStep: 'Stage 3', title: 'Climax & Peak', detail: 'Maximum transformation or primary conflict.' },
          { dateOrStep: 'Stage 4', title: 'Resolution', detail: 'Resulting equilibrium or lasting outcome.' },
        ]}
      />
    );
  }

  /* =========================================================
     1. PROJECTILE MOTION (Physics Kinematics)
     ========================================================= */
  if (kind === 'projectile') {
    const rad = (angleDeg * Math.PI) / 180;
    const vx = speedMs * Math.cos(rad);
    const vy0 = speedMs * Math.sin(rad);
    const totalTime = (2 * vy0) / GRAVITY;
    const maxRange = vx * totalTime;
    const maxHeight = (vy0 * vy0) / (2 * GRAVITY);

    const t = compact ? totalTime * 0.35 : simTime % (totalTime + 0.6);
    const clampedT = Math.min(t, totalTime);

    const curX = vx * clampedT;
    const curY = Math.max(0, vy0 * clampedT - 0.5 * GRAVITY * clampedT * clampedT);
    const curVy = vy0 - GRAVITY * clampedT;

    // SVG plot bounds (scale dynamically with generous headroom)
    const maxPlotX = Math.max(maxRange * 1.08, 45);
    const maxPlotY = Math.max(maxHeight * 1.25, 20);
    const xOrigin = 44;
    const yGround = 176;
    const plotW = 296;
    const plotH = 144;

    const toSvgX = (xVal: number) => xOrigin + (xVal / maxPlotX) * plotW;
    const toSvgY = (yVal: number) => yGround - (yVal / maxPlotY) * plotH;

    const pathPoints: string[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i += 1) {
      const st = (i / steps) * totalTime;
      const sx = vx * st;
      const sy = vy0 * st - 0.5 * GRAVITY * st * st;
      pathPoints.push(`${i === 0 ? 'M' : 'L'} ${toSvgX(sx).toFixed(1)} ${toSvgY(sy).toFixed(1)}`);
    }

    const ballX = toSvgX(curX);
    const ballY = toSvgY(curY);
    const peakSvgX = toSvgX(maxRange / 2);
    const peakSvgY = toSvgY(maxHeight);
    const rangeSvgX = toSvgX(maxRange);

    const vxVecLen = clampNum((vx / 40) * 44, 14, 46);
    const vyVecLen = clampNum((curVy / 40) * 44, -44, 44);

    const svgClass = compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]';

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg
            viewBox="0 0 365 212"
            role="img"
            aria-label={title || 'Projectile motion trajectory and velocity vectors'}
            className={svgClass}
          >
            {/* Grid lines */}
            <g stroke="#ece4d9" strokeWidth="1">
              <line x1="44" y1="68" x2="344" y2="68" />
              <line x1="44" y1="104" x2="344" y2="104" />
              <line x1="44" y1="140" x2="344" y2="140" />
              <line x1="118" y1="24" x2="118" y2="176" />
              <line x1="192" y1="24" x2="192" y2="176" />
              <line x1="266" y1="24" x2="266" y2="176" />
            </g>

            {/* Axes */}
            <g stroke="#202b43" strokeWidth="1.5" strokeLinecap="round">
              <line x1="44" y1="176" x2="348" y2="176" />
              <line x1="44" y1="176" x2="44" y2="20" />
              <polyline points="342,172 348,176 342,180" fill="none" />
              <polyline points="40,26 44,20 48,26" fill="none" />
            </g>

            {/* Launch angle arc */}
            <path
              d={`M ${xOrigin + 26} ${yGround} A 26 26 0 0 0 ${(xOrigin + 26 * Math.cos(rad)).toFixed(1)} ${(yGround - 26 * Math.sin(rad)).toFixed(1)}`}
              fill="none"
              stroke="#d4af61"
              strokeWidth="2"
            />
            <text x={xOrigin + 30} y={yGround - 8} fontSize="9.5" fontWeight="700" fill="#9c7426">
              {angleDeg}°
            </text>

            {/* Dashed peak height H_max marker */}
            <line
              x1={peakSvgX}
              y1={peakSvgY}
              x2={peakSvgX}
              y2={yGround}
              stroke="#641c32"
              strokeOpacity="0.4"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <circle cx={peakSvgX} cy={peakSvgY} r="3" fill="#d4af61" />
            <text x={peakSvgX} y={Math.max(18, peakSvgY - 7)} textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">
              H = {maxHeight.toFixed(1)}m
            </text>

            {/* Full parabola */}
            <path
              d={pathPoints.join(' ')}
              fill="none"
              stroke="#202b43"
              strokeOpacity="0.28"
              strokeWidth="2"
              strokeDasharray="4 4"
            />

            {/* Traced path up to current t */}
            <path
              d={pathPoints
                .slice(0, Math.max(2, Math.round((clampedT / Math.max(0.01, totalTime)) * steps) + 1))
                .join(' ')}
              fill="none"
              stroke="#641c32"
              strokeWidth="2.8"
              strokeLinecap="round"
            />

            {/* Range marker */}
            <circle cx={rangeSvgX} cy={yGround} r="3.5" fill="#202b43" />
            <text
              x={Math.min(315, rangeSvgX)}
              y={yGround + 13}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill="#202b43"
            >
              R = {maxRange.toFixed(1)}m
            </text>

            {/* Velocity vectors (vx gold horizontal, vy burgundy vertical) */}
            <line
              x1={ballX}
              y1={ballY}
              x2={ballX + vxVecLen}
              y2={ballY}
              stroke="#d4af61"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <text x={ballX + vxVecLen + 4} y={ballY + 3} fontSize="8.5" fontWeight="700" fill="#9c7426">
              vx
            </text>

            {Math.abs(vyVecLen) > 3 && (
              <>
                <line
                  x1={ballX}
                  y1={ballY}
                  x2={ballX}
                  y2={ballY - vyVecLen}
                  stroke="#641c32"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <text
                  x={ballX < 62 ? ballX + 12 : ballX - 18}
                  y={vyVecLen > 0 ? Math.max(16, ballY - vyVecLen - 5) : Math.min(172, ballY - vyVecLen + 11)}
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#641c32"
                >
                  vy
                </text>
              </>
            )}

            {/* Projectile sphere */}
            <circle cx={ballX} cy={ballY} r="6.5" fill="#641c32" stroke="#f5ebd7" strokeWidth="2" />

            {/* Axis Labels */}
            <text x="16" y="100" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960" transform="rotate(-90 16 100)">
              {yAxis || 'Height y (m)'}
            </text>
            <text x="196" y="203" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960">
              {xAxis || 'Horizontal Distance x (m)'}
            </text>
          </svg>
        </div>

        {!compact && (
          <>
            {/* Playback & Time Scrubber */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rule bg-paper/70 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3 py-1 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimTime(0);
                  setIsPlaying(true);
                }}
                aria-label="Restart projectile"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <label className="flex min-w-[140px] flex-1 items-center gap-2 text-xs font-medium text-[#202b43] dark:text-[#f3f0e8]">
                <span className="shrink-0">Time</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, totalTime)}
                  step={0.02}
                  value={clampedT}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setSimTime(Number(e.target.value));
                  }}
                  className="h-1.5 flex-1 accent-[#641c32] cursor-pointer"
                />
                <span className="font-mono text-[11px] tabular-nums text-[#641c32] dark:text-[#f4a4b8]">
                  {clampedT.toFixed(2)}s
                </span>
              </label>
            </div>

            {/* Physics Parameter Sliders */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2.5 text-xs">
                <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Launch Angle (θ)</span>
                  <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{angleDeg}°</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  step={1}
                  value={angleDeg}
                  onChange={(e) => {
                    setAngleDeg(Number(e.target.value));
                    setSimTime(0);
                  }}
                  className="mt-2 h-1.5 w-full accent-[#641c32] cursor-pointer"
                />
              </label>

              <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2.5 text-xs">
                <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Initial Speed (v₀)</span>
                  <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{speedMs} m/s</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={45}
                  step={1}
                  value={speedMs}
                  onChange={(e) => {
                    setSpeedMs(Number(e.target.value));
                    setSimTime(0);
                  }}
                  className="mt-2 h-1.5 w-full accent-[#641c32] cursor-pointer"
                />
              </label>
            </div>

            {/* Live Kinematic Telemetry */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { k: 'Max Height (H)', v: `${maxHeight.toFixed(1)} m` },
                { k: 'Range (R)', v: `${maxRange.toFixed(1)} m` },
                { k: 'Flight Time (T)', v: `${totalTime.toFixed(2)} s` },
                { k: 'Vertical Speed (vy)', v: `${curVy.toFixed(1)} m/s` },
              ].map((stat) => (
                <div key={stat.k} className="rounded-lg border border-rule bg-paper/55 px-3 py-2">
                  <p className="text-[11px] text-ink-muted">{stat.k}</p>
                  <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                    {stat.v}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  /* =========================================================
     1B. PROJECTILE ON AN INCLINED PLANE (Up-Slope & Down-Slope)
     ========================================================= */
  if (kind === 'inclined_projectile') {
    const betaRadAbs = (inclineDeg * Math.PI) / 180;
    const betaSigned = inclineDir === 'up' ? betaRadAbs : -betaRadAbs;
    const alphaDeg = clampNum(angleDeg, 15, 70); // Launch angle measured above the inclined plane
    const alphaRad = (alphaDeg * Math.PI) / 180;
    const thetaHorizRad = alphaRad + betaSigned;

    const flightTime = Math.max(0.1, (2 * speedMs * Math.sin(alphaRad)) / (GRAVITY * Math.cos(betaRadAbs)));
    const vx = speedMs * Math.cos(thetaHorizRad);
    const vy0 = speedMs * Math.sin(thetaHorizRad);
    const landX = vx * flightTime;
    const landY = vy0 * flightTime - 0.5 * GRAVITY * flightTime * flightTime;
    const rangeAlongIncline = Math.hypot(landX, landY);
    const maxPerpHeight = Math.pow(speedMs * Math.sin(alphaRad), 2) / (2 * GRAVITY * Math.cos(betaRadAbs));

    const t = compact ? flightTime * 0.42 : simTime % (flightTime + 0.65);
    const clampedT = Math.min(t, flightTime);
    const curX = vx * clampedT;
    const curY = vy0 * clampedT - 0.5 * GRAVITY * clampedT * clampedT;

    // Sample full trajectory & slope bounds cleanly
    const samples: { x: number; y: number }[] = [];
    const steps = 40;
    let minX = 0;
    let maxX = Math.max(landX, 15);
    let minY = Math.min(0, landY);
    let maxY = Math.max(10, landY);
    for (let i = 0; i <= steps; i += 1) {
      const st = (i / steps) * flightTime;
      const sx = vx * st;
      const sy = vy0 * st - 0.5 * GRAVITY * st * st;
      samples.push({ x: sx, y: sy });
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }

    const spanX = Math.max(10, (maxX - minX) * 1.18);
    const spanY = Math.max(8, (maxY - minY) * 1.28);
    const leftPad = 48;
    const topPad = 24;
    const plotW = 290;
    const plotH = 152;
    const toSvgX = (xVal: number) => leftPad + ((xVal - minX + spanX * 0.04) / spanX) * plotW;
    const toSvgY = (yVal: number) => topPad + plotH - ((yVal - minY + spanY * 0.08) / spanY) * plotH;

    const launchSvgX = toSvgX(0);
    const launchSvgY = toSvgY(0);
    const slopeEndX = maxX * 1.12;
    const slopeEndY = slopeEndX * Math.tan(betaSigned);
    const slopeEndSvgX = toSvgX(slopeEndX);
    const slopeEndSvgY = toSvgY(slopeEndY);

    const pathD = samples
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(1)} ${toSvgY(pt.y).toFixed(1)}`)
      .join(' ');
    const tracedD = samples
      .slice(0, Math.max(2, Math.round((clampedT / flightTime) * steps) + 1))
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(1)} ${toSvgY(pt.y).toFixed(1)}`)
      .join(' ');

    const ballX = toSvgX(curX);
    const ballY = toSvgY(curY);
    const impactSvgX = toSvgX(landX);
    const impactSvgY = toSvgY(landY);
    const svgClass = compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]';

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg
            viewBox="0 0 365 212"
            role="img"
            aria-label={title || 'Projectile motion on inclined plane'}
            className={svgClass}
          >
            {/* Subtle grid */}
            <g stroke="#ece4d9" strokeWidth="1">
              <line x1="48" y1="62" x2="342" y2="62" />
              <line x1="48" y1="100" x2="342" y2="100" />
              <line x1="48" y1="138" x2="342" y2="138" />
              <line x1="120" y1="24" x2="120" y2="178" />
              <line x1="192" y1="24" x2="192" y2="178" />
              <line x1="264" y1="24" x2="264" y2="178" />
            </g>

            {/* Horizontal reference ground line through launch point */}
            <line
              x1={launchSvgX}
              y1={launchSvgY}
              x2="342"
              y2={launchSvgY}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth="1.2"
            />

            {/* Inclined wedge */}
            <polygon
              points={`${launchSvgX.toFixed(1)},${launchSvgY.toFixed(1)} ${slopeEndSvgX.toFixed(1)},${slopeEndSvgY.toFixed(1)} ${slopeEndSvgX.toFixed(1)},${Math.max(launchSvgY, slopeEndSvgY + 12).toFixed(1)} ${launchSvgX.toFixed(1)},${Math.max(launchSvgY, slopeEndSvgY + 12).toFixed(1)}`}
              fill="#f5ebd7"
              fillOpacity="0.65"
            />
            <line
              x1={launchSvgX}
              y1={launchSvgY}
              x2={slopeEndSvgX}
              y2={slopeEndSvgY}
              stroke="#202b43"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Full dashed path + traced path */}
            <path d={pathD} fill="none" stroke="#202b43" strokeOpacity="0.28" strokeWidth="2" strokeDasharray="4 4" />
            <path d={tracedD} fill="none" stroke="#641c32" strokeWidth="2.8" strokeLinecap="round" />

            {/* Impact marker along incline */}
            <circle cx={impactSvgX} cy={impactSvgY} r="4" fill="#d4af61" stroke="#202b43" strokeWidth="1.5" />
            <rect
              x={Math.min(272, Math.max(54, impactSvgX - 42))}
              y={Math.min(176, Math.max(22, impactSvgY + (inclineDir === 'up' ? 7 : -20)))}
              width="84"
              height="14"
              rx="3"
              fill="#fffdf9"
              fillOpacity="0.9"
            />
            <text
              x={Math.min(314, Math.max(96, impactSvgX))}
              y={Math.min(186, Math.max(32, impactSvgY + (inclineDir === 'up' ? 17 : -10)))}
              textAnchor="middle"
              fontSize="8.6"
              fontWeight="700"
              fill="#202b43"
            >
              R_inc = {rangeAlongIncline.toFixed(1)}m
            </text>

            {/* Launch angles HUD cleanly pinned top-right */}
            <rect x="234" y="6" width="118" height="16" rx="4" fill="#fffdf9" fillOpacity="0.92" stroke="#e2d9ce" strokeWidth="0.8" />
            <text x="346" y="17" textAnchor="end" fontSize="8.6" fontWeight="700" fill="#9c7426">
              α={alphaDeg}° · β={inclineDir === 'up' ? `+${inclineDeg}°` : `-${inclineDeg}°`}
            </text>

            {/* Projectile sphere */}
            <circle cx={ballX} cy={ballY} r="6.2" fill="#641c32" stroke="#f5ebd7" strokeWidth="2" />

            <text x="16" y="102" textAnchor="middle" fontSize="9.2" fontWeight="600" fill="#555960" transform="rotate(-90 16 102)">
              {yAxis || 'Elevation y (m)'}
            </text>
            <text x="196" y="204" textAnchor="middle" fontSize="9.2" fontWeight="600" fill="#555960">
              {xAxis || 'Horizontal Displacement x (m)'}
            </text>
          </svg>
        </div>

        {!compact && (
          <>
            <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-rule bg-paper/70 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3 py-1 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimTime(0);
                  setIsPlaying(true);
                }}
                aria-label="Restart inclined projectile"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setInclineDir((d) => (d === 'up' ? 'down' : 'up'));
                  setSimTime(0);
                }}
                className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
                  inclineDir === 'up'
                    ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                    : 'border-[#202b43] dark:border-[#60a5fa] bg-[#eff4ff] dark:bg-[#172133] text-[#202b43] dark:text-[#dbeafe]'
                }`}
              >
                {inclineDir === 'up' ? 'Direction: Shooting Up Slope' : 'Direction: Shooting Down Slope'}
              </button>

              <label className="flex min-w-[140px] flex-1 items-center gap-2 text-xs font-medium text-[#202b43] dark:text-[#f3f0e8]">
                <span className="shrink-0">Time</span>
                <input
                  type="range"
                  min={0}
                  max={flightTime}
                  step={0.02}
                  value={clampedT}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setSimTime(Number(e.target.value));
                  }}
                  className="h-1.5 flex-1 accent-[#641c32] cursor-pointer"
                />
                <span className="font-mono text-[11px] tabular-nums text-[#641c32] dark:text-[#f4a4b8]">
                  {clampedT.toFixed(2)}s
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
                <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Angle Above Slope (α)</span>
                  <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{alphaDeg}°</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={70}
                  value={alphaDeg}
                  onChange={(e) => {
                    setAngleDeg(Number(e.target.value));
                    setSimTime(0);
                  }}
                  className="mt-2 h-1.5 w-full accent-[#641c32] cursor-pointer"
                />
              </label>
              <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
                <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Incline Angle (β)</span>
                  <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{inclineDeg}°</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={35}
                  value={inclineDeg}
                  onChange={(e) => {
                    setInclineDeg(Number(e.target.value));
                    setSimTime(0);
                  }}
                  className="mt-2 h-1.5 w-full accent-[#641c32] cursor-pointer"
                />
              </label>
              <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
                <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Initial Speed (v₀)</span>
                  <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{speedMs} m/s</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={45}
                  value={speedMs}
                  onChange={(e) => {
                    setSpeedMs(Number(e.target.value));
                    setSimTime(0);
                  }}
                  className="mt-2 h-1.5 w-full accent-[#641c32] cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { k: 'Range Along Slope', v: `${rangeAlongIncline.toFixed(1)} m` },
                { k: 'Flight Time (T)', v: `${flightTime.toFixed(2)} s` },
                { k: 'Max Perp Height', v: `${maxPerpHeight.toFixed(1)} m` },
                { k: 'Horiz Angle (θ)', v: `${((thetaHorizRad * 180) / Math.PI).toFixed(1)}°` },
              ].map((stat) => (
                <div key={stat.k} className="rounded-lg border border-rule bg-paper/55 px-3 py-2">
                  <p className="text-[11px] text-ink-muted">{stat.k}</p>
                  <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">{stat.v}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  /* =========================================================
     2. TRANSVERSE WAVE & SHM OSCILLATOR
     ========================================================= */
  if (kind === 'wave') {
    const phase = compact ? 1.2 : simTime * frequencyHz * Math.PI * 2;
    const pts: string[] = [];
    for (let x = 44; x <= 336; x += 4) {
      const k = (2 * Math.PI) / 110;
      const y = 104 - amplitude * Math.sin(k * (x - 44) - phase);
      pts.push(`${x === 44 ? 'M' : 'L'} ${x} ${y.toFixed(1)}`);
    }
    const probeY = 104 - amplitude * Math.sin(-phase);
    const wavelengthPx = 110;

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 198" role="img" aria-label={title || 'Transverse wave oscillation'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <line x1="36" y1="104" x2="342" y2="104" stroke="#202b43" strokeOpacity="0.35" strokeDasharray="4 4" strokeWidth="1.2" />
            <line x1="44" y1="24" x2="44" y2="180" stroke="#202b43" strokeWidth="1.5" />
            {/* Amplitude bracket */}
            <line x1="72" y1="104" x2="72" y2={104 - amplitude} stroke="#d4af61" strokeWidth="2" />
            <text x="77" y={104 - amplitude / 2 + 3} fontSize="9.5" fontWeight="700" fill="#9c7426">
              A
            </text>
            {/* Wavelength bracket */}
            <line x1="154" y1="36" x2={154 + wavelengthPx} y2="36" stroke="#202b43" strokeWidth="1.5" />
            <line x1="154" y1="31" x2="154" y2="41" stroke="#202b43" strokeWidth="1.5" />
            <line x1={154 + wavelengthPx} y1="31" x2={154 + wavelengthPx} y2="41" stroke="#202b43" strokeWidth="1.5" />
            <text x={154 + wavelengthPx / 2} y="29" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">
              λ (Wavelength)
            </text>

            <path d={pts.join(' ')} fill="none" stroke="#641c32" strokeWidth="3" strokeLinecap="round" />
            <circle cx="44" cy={probeY} r="6" fill="#d4af61" stroke="#202b43" strokeWidth="2" />
            <text x="192" y="190" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960">
              {xAxis || 'Distance / Phase (x)'}
            </text>
          </svg>
        </div>

        {!compact && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause Wave' : 'Play Wave'}</span>
            </button>

            <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
              <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Amplitude (A)</span>
                <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{amplitude}</span>
              </div>
              <input
                type="range"
                min={10}
                max={42}
                value={amplitude}
                onChange={(e) => setAmplitude(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>

            <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
              <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Frequency (f)</span>
                <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{frequencyHz.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.1}
                value={frequencyHz}
                onChange={(e) => setFrequencyHz(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     3. INCLINED PLANE FORCES (Newton's Laws)
     ========================================================= */
  if (kind === 'forces') {
    const rad = (angleDeg * Math.PI) / 180;
    const mu = withFriction ? 0.25 : 0;
    const accel = Math.max(0, GRAVITY * (Math.sin(rad) - mu * Math.cos(rad)));
    const slideProgress = compact ? 0.35 : ((simTime * (0.22 + accel * 0.04)) % 1);
    const xBase = 70;
    const yBase = 178;
    const slopeLen = 220;
    const topX = xBase + slopeLen * Math.cos(rad);
    const topY = yBase - slopeLen * Math.sin(rad);

    // Block moves down the ramp from near top toward base
    const dAlong = 42 + slideProgress * (slopeLen - 92);
    const bx = topX - dAlong * Math.cos(rad);
    const by = topY + dAlong * Math.sin(rad);

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 205" role="img" aria-label={title || 'Inclined plane force diagram'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <polygon
              points={`${xBase},${yBase} ${topX.toFixed(1)},${yBase} ${topX.toFixed(1)},${topY.toFixed(1)}`}
              fill="#f5ebd7"
              stroke="#202b43"
              strokeWidth="2"
            />
            <text x={xBase + 32} y={yBase - 6} fontSize="10" fontWeight="700" fill="#641c32">
              θ = {angleDeg}°
            </text>

            {/* Block rotated along ramp */}
            <g transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${-angleDeg})`}>
              <rect x="-18" y="-26" width="36" height="26" rx="4" fill="#202b43" stroke="#d4af61" strokeWidth="2" />
              {/* Normal force N */}
              <line x1="0" y1="-26" x2="0" y2="-68" stroke="#059669" strokeWidth="2.4" />
              <text x="6" y="-62" fontSize="9.5" fontWeight="700" fill="#059669">N</text>
              {/* Friction fk */}
              {withFriction && (
                <>
                  <line x1="18" y1="-13" x2="54" y2="-13" stroke="#d4af61" strokeWidth="2.4" />
                  <text x="22" y="-19" textAnchor="start" fontSize="9" fontWeight="700" fill="#9c7426">fk</text>
                </>
              )}
              {/* Parallel slide force mg sin theta */}
              <line x1="-18" y1="-13" x2="-60" y2="-13" stroke="#641c32" strokeWidth="2.4" />
              <text x="-22" y="-19" textAnchor="end" fontSize="9" fontWeight="700" fill="#641c32">mg sinθ</text>
            </g>

            {/* Gravity vector mg straight down */}
            <line x1={bx} y1={by - 12} x2={bx} y2={by + 38} stroke="#2563eb" strokeWidth="2.2" />
            <text x={bx + 6} y={by + 34} fontSize="9.5" fontWeight="700" fill="#2563eb">mg</text>
          </svg>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3.5 py-1.5 text-xs font-semibold text-[#f5ebd7] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => setWithFriction((f) => !f)}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                withFriction ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]' : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
              }`}
            >
              {withFriction ? 'Friction: On (μ=0.25)' : 'Friction: Off (μ=0)'}
            </button>
            <label className="flex min-w-[150px] flex-1 items-center gap-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <span>Angle</span>
              <input
                type="range"
                min={15}
                max={55}
                value={angleDeg}
                onChange={(e) => setAngleDeg(Number(e.target.value))}
                className="h-1.5 flex-1 accent-[#641c32] cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{angleDeg}°</span>
            </label>
            <span className="font-mono text-xs font-bold tabular-nums text-[#202b43] dark:text-[#f3f0e8]">
              a = {accel.toFixed(2)} m/s²
            </span>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     4. OPTICS CONVERGING LENS RAY DIAGRAM
     ========================================================= */
  if (kind === 'optics') {
    const lensX = 180;
    const axisY = 104;
    const u = objectDistCm;
    const f = focalLengthCm;
    const vRaw = Math.abs(u - f) < 2 ? 999 : (u * f) / (u - f);
    const v = clampNum(vRaw, -160, 165);
    const mag = -v / u;
    const objX = lensX - u;
    const objH = 36;
    const imgX = lensX + v;
    const imgH = clampNum(objH * mag, -68, 68);

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 200" role="img" aria-label={title || 'Convex lens ray diagram'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <line x1="16" y1={axisY} x2="344" y2={axisY} stroke="#202b43" strokeWidth="1.2" />
            {/* Convex lens */}
            <ellipse cx={lensX} cy={axisY} rx="9" ry="72" fill="#eff4ff" stroke="#2563eb" strokeWidth="2" />
            <circle cx={lensX - f} cy={axisY} r="3" fill="#d4af61" />
            <circle cx={lensX + f} cy={axisY} r="3" fill="#d4af61" />
            <text x={lensX - f} y={axisY + 14} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#9c7426">F</text>
            <text x={lensX + f} y={axisY + 14} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#9c7426">F′</text>

            {/* Object Arrow */}
            <line x1={objX} y1={axisY} x2={objX} y2={axisY - objH} stroke="#202b43" strokeWidth="3" />
            <polygon points={`${objX},${axisY - objH - 6} ${objX - 4},${axisY - objH + 2} ${objX + 4},${axisY - objH + 2}`} fill="#202b43" />

            {/* Light Rays */}
            <polyline
              points={`${objX},${axisY - objH} ${lensX},${axisY - objH} ${imgX.toFixed(1)},${(axisY - imgH).toFixed(1)}`}
              fill="none"
              stroke="#641c32"
              strokeWidth="1.8"
              className="sci-flow-dash"
            />
            <line
              x1={objX}
              y1={axisY - objH}
              x2={imgX}
              y2={axisY - imgH}
              stroke="#d4af61"
              strokeWidth="1.8"
              className="sci-flow-dash"
            />

            {/* Image Arrow */}
            <line x1={imgX} y1={axisY} x2={imgX} y2={axisY - imgH} stroke="#641c32" strokeWidth="3" strokeDasharray={v < 0 ? '4 3' : undefined} />
          </svg>
        </div>
        {!compact && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
              <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Object Distance (u)</span>
                <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{u} cm</span>
              </div>
              <input
                type="range"
                min={35}
                max={145}
                value={u}
                onChange={(e) => setObjectDistCm(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>
            <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
              <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Focal Length (f)</span>
                <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{f} cm</span>
              </div>
              <input
                type="range"
                min={25}
                max={75}
                value={f}
                onChange={(e) => setFocalLengthCm(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     5. ELECTRIC CIRCUIT (Ohm's Law & Electron Flow)
     ========================================================= */
  if (kind === 'circuit') {
    const currentA = voltageV / resistanceOhm;
    const glowOpacity = clampNum(currentA / 4, 0.15, 0.95);
    const dashSpeedSec = clampNum(2.2 / Math.max(0.3, currentA), 0.35, 3.2);

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 190" role="img" aria-label={title || 'Electric circuit current flow'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <rect
              x="64"
              y="36"
              width="232"
              height="118"
              rx="14"
              fill="none"
              stroke="#202b43"
              strokeWidth="3"
            />
            <rect
              x="64"
              y="36"
              width="232"
              height="118"
              rx="14"
              fill="none"
              stroke="#d4af61"
              strokeWidth="2.5"
              strokeDasharray="6 14"
              style={
                isPlaying
                  ? { animation: `sci-flow-dash ${dashSpeedSec.toFixed(2)}s linear infinite` }
                  : undefined
              }
            />
            {/* Battery on left */}
            <rect x="52" y="76" width="24" height="38" fill="#fffdf9" />
            <line x1="50" y1="86" x2="78" y2="86" stroke="#641c32" strokeWidth="3.5" />
            <line x1="56" y1="102" x2="72" y2="102" stroke="#202b43" strokeWidth="2.5" />
            <text x="26" y="99" fontSize="10" fontWeight="700" fill="#641c32">{voltageV}V</text>

            {/* Bulb / Load on top */}
            <circle cx="180" cy="36" r="18" fill={`rgba(212, 175, 97, ${glowOpacity.toFixed(2)})`} stroke="#202b43" strokeWidth="2" />
            <text x="180" y="40" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">
              {resistanceOhm}Ω
            </text>

            {/* Current readout inside loop */}
            <text x="180" y="96" textAnchor="middle" fontSize="13" fontWeight="700" fill="#202b43">
              I = V / R = {currentA.toFixed(2)} A
            </text>
            <text x="180" y="114" textAnchor="middle" fontSize="10" fill="#555960">
              Power P = {(voltageV * currentA).toFixed(1)} W
            </text>
          </svg>
        </div>
        {!compact && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
              <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Voltage (V)</span>
                <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{voltageV} V</span>
              </div>
              <input
                type="range"
                min={2}
                max={24}
                value={voltageV}
                onChange={(e) => setVoltageV(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>
            <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
              <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Resistance (R)</span>
                <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{resistanceOhm} Ω</span>
              </div>
              <input
                type="range"
                min={2}
                max={24}
                value={resistanceOhm}
                onChange={(e) => setResistanceOhm(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     6. BIOLOGY: PHOTOSYNTHESIS (Chloroplast + Calvin Cycle)
     ========================================================= */
  if (kind === 'photosynthesis') {
    return (
      <div className="overflow-hidden rounded-xl border border-rule bg-gradient-to-br from-[#1f3b2e] via-[#25493a] to-[#202b43] p-3 text-[#f5ebd7]">
        <svg viewBox="0 0 360 190" role="img" aria-label={title || 'Chloroplast photosynthesis diagram'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
          {/* Chloroplast outer boundary */}
          <rect x="24" y="26" width="312" height="142" rx="34" fill="rgba(255,255,255,0.04)" stroke="#d4af61" strokeWidth="2" />
          {/* Thylakoid light-reaction box */}
          <rect x="48" y="48" width="118" height="98" rx="16" fill="rgba(212,175,97,0.14)" stroke="#f5ebd7" strokeWidth="1.5" />
          <text x="107" y="68" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#d4af61">Light Reactions</text>
          <text x="107" y="83" textAnchor="middle" fontSize="8.5" fill="#f5ebd7">PS II → ETC → PS I</text>
          {/* Photon arrows */}
          <path d="M18 46L52 68M24 32L58 54" stroke="#d4af61" strokeWidth="2" strokeLinecap="round" className="sci-pulse-soft" />
          <text x="38" y="22" fontSize="9" fontWeight="700" fill="#d4af61">Photons</text>
          {/* Rising O2 bubbles */}
          <circle cx="88" cy="112" r="4" fill="#f5ebd7" className="sci-bubble-rise" />
          <circle cx="114" cy="122" r="3" fill="#d4af61" className="sci-bubble-rise" />
          <text x="107" y="136" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#f5ebd7">H₂O → O₂↑</text>

          {/* ATP & NADPH bridge */}
          <path d="M168 82H214M214 114H168" stroke="#d4af61" strokeWidth="2.2" className="sci-flow-dash" />
          <text x="191" y="74" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#d4af61">ATP / NADPH</text>
          <text x="191" y="128" textAnchor="middle" fontSize="8" fill="#f5ebd7">ADP / NADP⁺</text>

          {/* Calvin Cycle */}
          <circle cx="268" cy="96" r="40" fill="rgba(100,28,50,0.35)" stroke="#d4af61" strokeWidth="2" strokeDasharray="7 5" className="sci-orbit-slow" />
          <text x="268" y="92" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#f5ebd7">Calvin Cycle</text>
          <text x="268" y="106" textAnchor="middle" fontSize="8.5" fill="#d4af61">CO₂ → Glucose</text>
        </svg>
      </div>
    );
  }

  /* =========================================================
     7. BIOLOGY: MITOSIS CELL DIVISION
     ========================================================= */
  if (kind === 'cell_division') {
    const stages = [
      { name: 'Interphase', note: 'DNA replicates inside intact nuclear envelope.' },
      { name: 'Prophase', note: 'Chromosomes condense; spindle fibers emerge.' },
      { name: 'Metaphase', note: 'Chromosomes align along the central metaphase plate.' },
      { name: 'Anaphase', note: 'Sister chromatids separate toward opposite poles.' },
      { name: 'Telophase', note: 'Two new nuclei form and cytoplasm pinches inward.' },
    ];
    const active = stages[mitosisStage];

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 185" role="img" aria-label={title || 'Mitosis cell division'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            {mitosisStage < 4 ? (
              <ellipse cx="180" cy="92" rx="108" ry="68" fill="#f8efd6" stroke="#641c32" strokeWidth="2.4" />
            ) : (
              <>
                <circle cx="132" cy="92" r="56" fill="#f8efd6" stroke="#641c32" strokeWidth="2.4" />
                <circle cx="228" cy="92" r="56" fill="#f8efd6" stroke="#641c32" strokeWidth="2.4" />
              </>
            )}

            {/* Spindle poles */}
            {mitosisStage >= 1 && (
              <>
                <circle cx="88" cy="92" r="5" fill="#d4af61" />
                <circle cx="272" cy="92" r="5" fill="#d4af61" />
              </>
            )}

            {/* Chromosomes / Chromatids per stage */}
            {mitosisStage === 0 && (
              <circle cx="180" cy="92" r="30" fill="#eef1f7" stroke="#202b43" strokeWidth="1.8" strokeDasharray="4 3" />
            )}
            {mitosisStage === 1 && (
              <g stroke="#202b43" strokeWidth="3" strokeLinecap="round">
                <path d="M162 76L174 88M174 76L162 88" />
                <path d="M188 94L200 106M200 94L188 106" />
              </g>
            )}
            {mitosisStage === 2 && (
              <>
                <line x1="88" y1="92" x2="180" y2="66" stroke="#d4af61" strokeWidth="1.2" className="sci-flow-dash" />
                <line x1="272" y1="92" x2="180" y2="66" stroke="#d4af61" strokeWidth="1.2" className="sci-flow-dash" />
                <line x1="88" y1="92" x2="180" y2="118" stroke="#d4af61" strokeWidth="1.2" className="sci-flow-dash" />
                <line x1="272" y1="92" x2="180" y2="118" stroke="#d4af61" strokeWidth="1.2" className="sci-flow-dash" />
                <line x1="180" y1="54" x2="180" y2="78" stroke="#202b43" strokeWidth="4" strokeLinecap="round" />
                <line x1="180" y1="106" x2="180" y2="130" stroke="#641c32" strokeWidth="4" strokeLinecap="round" />
              </>
            )}
            {mitosisStage === 3 && (
              <>
                <line x1="88" y1="92" x2="130" y2="72" stroke="#d4af61" strokeWidth="1.5" />
                <line x1="272" y1="92" x2="230" y2="72" stroke="#d4af61" strokeWidth="1.5" />
                <path d="M134 66L126 76L134 86" fill="none" stroke="#202b43" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M226 66L234 76L226 86" fill="none" stroke="#641c32" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M134 102L126 112L134 122" fill="none" stroke="#202b43" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M226 102L234 112L226 122" fill="none" stroke="#641c32" strokeWidth="3.5" strokeLinecap="round" />
              </>
            )}
            {mitosisStage === 4 && (
              <>
                <circle cx="132" cy="92" r="24" fill="#eef1f7" stroke="#202b43" strokeWidth="1.6" />
                <circle cx="228" cy="92" r="24" fill="#eef1f7" stroke="#202b43" strokeWidth="1.6" />
              </>
            )}

            <text x="180" y="175" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#202b43">
              {active.name}: {active.note}
            </text>
          </svg>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-1.5">
            {stages.map((s, idx) => (
              <button
                key={s.name}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setMitosisStage(idx);
                }}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  mitosisStage === idx
                    ? 'bg-[#641c32] text-[#f5ebd7]'
                    : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     8. BIOLOGY: DNA REPLICATION FORK
     ========================================================= */
  if (kind === 'dna') {
    return (
      <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
        <svg viewBox="0 0 360 185" role="img" aria-label={title || 'DNA double helix replication fork'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
          {/* Unzipped upper & lower template strands */}
          <path d="M40 72Q110 72 156 92Q220 56 324 52" fill="none" stroke="#202b43" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M40 112Q110 112 156 92Q220 128 324 132" fill="none" stroke="#641c32" strokeWidth="3.5" strokeLinecap="round" />
          {/* Complementary base-pair rungs on intact side */}
          {[56, 78, 100, 122].map((x) => (
            <line key={x} x1={x} y1="74" x2={x} y2="110" stroke="#d4af61" strokeWidth="2.4" />
          ))}
          {/* New synthesized complementary strands */}
          <path d="M180 86L320 68" stroke="#059669" strokeWidth="2.6" className="sci-flow-dash" />
          <path d="M180 98L320 116" stroke="#2563eb" strokeWidth="2.6" className="sci-flow-dash" />
          {/* Helicase ring */}
          <polygon points="156,74 176,92 156,110 142,92" fill="#d4af61" fillOpacity="0.88" stroke="#202b43" strokeWidth="1.8" className="sci-pulse-soft" />
          <text x="158" y="138" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Helicase Fork</text>
          <text x="346" y="40" textAnchor="end" fontSize="9" fontWeight="700" fill="#059669">Leading Strand (A–T, G–C)</text>
          <text x="346" y="152" textAnchor="end" fontSize="9" fontWeight="700" fill="#2563eb">Lagging Strand</text>
        </svg>
      </div>
    );
  }

  /* =========================================================
     9. BIOLOGY: NEURON ACTION POTENTIAL GRAPH
     ========================================================= */
  if (kind === 'neuron') {
    const spikeProgress = compact ? 0.42 : (simTime * 0.32) % 1;
    const pathD = 'M 46 138 L 96 138 Q 112 138 122 114 L 146 34 Q 152 24 158 36 L 182 152 Q 194 162 216 138 L 324 138';
    const dotX = 46 + spikeProgress * 278;
    const dotY =
      dotX < 104
        ? 138
        : dotX < 150
          ? 138 - ((dotX - 104) / 46) * 106
          : dotX < 186
            ? 32 + ((dotX - 150) / 36) * 122
            : dotX < 216
              ? 154 - ((dotX - 186) / 30) * 16
              : 138;

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 192" role="img" aria-label={title || 'Neuron action potential curve'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <line x1="46" y1="138" x2="336" y2="138" stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1.2" />
            <line x1="46" y1="114" x2="336" y2="114" stroke="#d4af61" strokeDasharray="3 3" strokeWidth="1.2" />
            <line x1="46" y1="22" x2="46" y2="168" stroke="#202b43" strokeWidth="1.5" />
            <line x1="46" y1="168" x2="338" y2="168" stroke="#202b43" strokeWidth="1.5" />

            <path d={pathD} fill="none" stroke="#641c32" strokeWidth="3" strokeLinecap="round" />
            <circle cx={dotX} cy={dotY} r="5.5" fill="#d4af61" stroke="#202b43" strokeWidth="2" />

            <text x="16" y="38" fontSize="8.5" fontWeight="700" fill="#641c32">+30mV</text>
            <text x="14" y="116" fontSize="8.5" fontWeight="700" fill="#9c7426">-55mV</text>
            <text x="14" y="141" fontSize="8.5" fontWeight="700" fill="#555960">-70mV</text>
            <text x="152" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">Na⁺ Influx (Depolarization)</text>
            <text x="242" y="88" fontSize="9" fontWeight="700" fill="#202b43">K⁺ Outflux</text>
            <text x="192" y="184" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960">Time (ms)</text>
          </svg>
        </div>
        {!compact && (
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3.5 py-1.5 text-xs font-semibold text-[#f5ebd7] cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause Pulse' : 'Play Pulse'}</span>
          </button>
        )}
      </div>
    );
  }

  /* =========================================================
     10. BIOLOGY: CARDIAC CIRCULATION LOOP
     ========================================================= */
  if (kind === 'heart') {
    return (
      <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
        <svg viewBox="0 0 360 190" role="img" aria-label={title || 'Cardiac double circulation loop'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
          {/* Lungs top */}
          <rect x="132" y="16" width="96" height="32" rx="14" fill="#eff4ff" stroke="#2563eb" strokeWidth="1.8" />
          <text x="180" y="36" textAnchor="middle" fontSize="10" fontWeight="700" fill="#202b43">Lungs (O₂ Exchange)</text>
          {/* Heart center */}
          <rect x="128" y="68" width="104" height="58" rx="14" fill="#f6eaee" stroke="#641c32" strokeWidth="2.2" className="sci-pulse-soft" />
          <line x1="180" y1="68" x2="180" y2="126" stroke="#641c32" strokeWidth="1.5" />
          <text x="154" y="94" textAnchor="middle" fontSize="9" fontWeight="700" fill="#202b43">Right (RA/RV)</text>
          <text x="206" y="94" textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">Left (LA/LV)</text>
          {/* Body bottom */}
          <rect x="124" y="144" width="112" height="30" rx="12" fill="#f8efd6" stroke="#d4af61" strokeWidth="1.8" />
          <text x="180" y="163" textAnchor="middle" fontSize="10" fontWeight="700" fill="#202b43">Body Tissues</text>

          {/* Animated pulmonary & systemic flow paths */}
          <path d="M148 68V32H132" fill="none" stroke="#202b43" strokeWidth="2.4" className="sci-flow-dash" />
          <path d="M228 32H212V68" fill="none" stroke="#641c32" strokeWidth="2.4" className="sci-flow-dash" />
          <path d="M212 126V158H236" fill="none" stroke="#641c32" strokeWidth="2.4" className="sci-flow-dash" />
          <path d="M124 158H148V126" fill="none" stroke="#202b43" strokeWidth="2.4" className="sci-flow-dash" />
        </svg>
      </div>
    );
  }

  /* =========================================================
     11. GEOGRAPHY: PLATE TECTONICS CROSS-SECTION
     ========================================================= */
  if (kind === 'tectonics') {
    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 192" role="img" aria-label={title || 'Plate tectonics cross section'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            {/* Asthenosphere / Magma base */}
            <rect x="18" y="110" width="324" height="68" rx="10" fill="#641c32" fillOpacity="0.16" />
            <text x="180" y="166" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#641c32">Mantle Thermal Convection</text>
            <path d="M84 152C84 128 134 128 134 152" fill="none" stroke="#641c32" strokeWidth="2" className="sci-flow-dash" />
            <path d="M276 152C276 128 226 128 226 152" fill="none" stroke="#641c32" strokeWidth="2" className="sci-flow-dash" />

            {tectonicMode === 'convergent' && (
              <>
                <path d="M20 74H158L226 146L194 154L142 96H20Z" fill="#202b43" />
                <polygon points="164,74 340,74 340,104 186,104" fill="#d4af61" fillOpacity="0.72" stroke="#202b43" strokeWidth="1.5" />
                <polygon points="236,74 260,36 284,74" fill="#641c32" />
                <circle cx="260" cy="28" r="5" fill="#d4af61" className="sci-bubble-rise" />
                <text x="90" y="64" textAnchor="middle" fontSize="9" fontWeight="700" fill="#202b43">Subducting Oceanic Plate →</text>
                <text x="260" y="20" textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">Volcanic Arc</text>
              </>
            )}

            {tectonicMode === 'divergent' && (
              <>
                <rect x="20" y="72" width="136" height="32" rx="4" fill="#202b43" />
                <rect x="204" y="72" width="136" height="32" rx="4" fill="#202b43" />
                <polygon points="158,128 180,68 202,128" fill="#641c32" className="sci-pulse-soft" />
                <text x="86" y="62" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">← Plate Pulls Apart</text>
                <text x="274" y="62" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Plate Pulls Apart →</text>
                <text x="180" y="54" textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">Mid-Ocean Ridge</text>
              </>
            )}

            {tectonicMode === 'transform' && (
              <>
                <rect x="28" y="60" width="304" height="28" rx="6" fill="#202b43" />
                <rect x="28" y="100" width="304" height="28" rx="6" fill="#d4af61" fillOpacity="0.8" />
                <line x1="20" y1="94" x2="340" y2="94" stroke="#641c32" strokeWidth="2.5" strokeDasharray="6 4" className="sci-flow-dash" />
                <text x="180" y="52" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Plate A Slides Right →</text>
                <text x="180" y="144" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#641c32">← Plate B Slides Left (Strike-Slip Fault)</text>
              </>
            )}
          </svg>
        </div>

        {!compact && (
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'convergent', label: 'Convergent Subduction' },
                { id: 'divergent', label: 'Divergent Ridge' },
                { id: 'transform', label: 'Transform Fault' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setTectonicMode(m.id)}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  tectonicMode === m.id
                    ? 'bg-[#641c32] text-[#f5ebd7]'
                    : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     12. GEOGRAPHY: WATER CYCLE
     ========================================================= */
  if (kind === 'water_cycle') {
    return (
      <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
        <svg viewBox="0 0 360 192" role="img" aria-label={title || 'Hydrological water cycle'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
          {/* Sun */}
          <circle cx="54" cy="40" r="18" fill="#d4af61" className="sci-pulse-soft" />
          {/* Clouds */}
          <rect x="130" y="28" width="128" height="32" rx="16" fill="#eef1f7" stroke="#202b43" strokeWidth="1.8" />
          <text x="194" y="48" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Condensation</text>
          {/* Mountain & Ocean */}
          <polygon points="210,162 276,72 344,162" fill="#d4af61" fillOpacity="0.45" stroke="#202b43" strokeWidth="1.8" />
          <rect x="18" y="138" width="192" height="28" rx="6" fill="#eff4ff" stroke="#2563eb" strokeWidth="1.8" />
          <text x="114" y="156" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Ocean Reservoir</text>
          {/* Evaporation */}
          <path d="M84 134V68M106 134V68" stroke="#d4af61" strokeWidth="2.2" className="sci-flow-dash" />
          <rect x="61" y="102" width="68" height="14" rx="3" fill="#fffdf9" fillOpacity="0.92" />
          <text x="95" y="112" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#9c7426">Evaporation↑</text>
          {/* Precipitation */}
          <path d="M236 62V112M252 62V96" stroke="#2563eb" strokeWidth="2.2" className="sci-flow-dash" />
          <text x="278" y="92" fontSize="8.5" fontWeight="700" fill="#2563eb">Rain</text>
          {/* Runoff */}
          <path d="M254 114L204 148" stroke="#059669" strokeWidth="2.4" className="sci-flow-dash" />
          <rect x="228" y="137" width="38" height="13" rx="3" fill="#fffdf9" fillOpacity="0.9" />
          <text x="247" y="147" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#059669">Runoff</text>
        </svg>
      </div>
    );
  }

  /* =========================================================
     13. GEOGRAPHY: ATMOSPHERE / SEASONS TILT
     ========================================================= */
  if (kind === 'atmosphere') {
    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 185" role="img" aria-label={title || 'Atmospheric circulation and Earth axial tilt'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            {atmoMode === 'cells' ? (
              <>
                <circle cx="180" cy="96" r="54" fill="#eff4ff" stroke="#202b43" strokeWidth="2" />
                <line x1="126" y1="96" x2="234" y2="96" stroke="#641c32" strokeWidth="2" />
                <text x="180" y="93" textAnchor="middle" fontSize="9" fontWeight="700" fill="#641c32">Equator (Warm Air Rises)</text>
                <path d="M238 88C268 72 268 44 220 44" fill="none" stroke="#641c32" strokeWidth="2.2" className="sci-flow-dash" />
                <path d="M122 88C92 72 92 44 140 44" fill="none" stroke="#2563eb" strokeWidth="2.2" className="sci-flow-dash" />
                <text x="282" y="64" fontSize="9" fontWeight="700" fill="#641c32">Hadley Cell</text>
                <text x="64" y="64" fontSize="9" fontWeight="700" fill="#2563eb">Trade Winds</text>
              </>
            ) : (
              <>
                <circle cx="180" cy="94" r="22" fill="#d4af61" className="sci-pulse-soft" />
                <text x="180" y="98" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#202b43">Sun</text>
                <ellipse cx="180" cy="94" rx="126" ry="52" fill="none" stroke="#202b43" strokeOpacity="0.3" strokeDasharray="4 4" strokeWidth="1.5" />
                {/* Earth at two solstices with 23.5 deg axis */}
                <g transform="translate(56, 94) rotate(23.5)">
                  <circle r="15" fill="#2563eb" fillOpacity="0.82" stroke="#202b43" strokeWidth="1.5" />
                  <line x1="0" y1="-22" x2="0" y2="22" stroke="#641c32" strokeWidth="2" />
                </g>
                <g transform="translate(304, 94) rotate(23.5)">
                  <circle r="15" fill="#2563eb" fillOpacity="0.82" stroke="#202b43" strokeWidth="1.5" />
                  <line x1="0" y1="-22" x2="0" y2="22" stroke="#641c32" strokeWidth="2" />
                </g>
                <text x="56" y="132" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#202b43">23.5° Tilt</text>
                <text x="304" y="132" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#202b43">Opposite Season</text>
              </>
            )}
          </svg>
        </div>
        {!compact && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAtmoMode('cells')}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                atmoMode === 'cells' ? 'bg-[#641c32] text-[#f5ebd7]' : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
              }`}
            >
              Hadley Convection Cells
            </button>
            <button
              type="button"
              onClick={() => setAtmoMode('seasons')}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                atmoMode === 'seasons' ? 'bg-[#641c32] text-[#f5ebd7]' : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
              }`}
            >
              23.5° Axial Tilt & Seasons
            </button>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     14. CHEMISTRY: REACTION ENERGY COORDINATE
     ========================================================= */
  if (kind === 'reaction_energy') {
    const startY = exothermic ? 86 : 136;
    const endY = exothermic ? 142 : 76;
    const peakUncatY = 30;
    const peakCatY = 62;
    const uncatPath = `M 54 ${startY} C 110 ${startY}, 126 ${peakUncatY}, 178 ${peakUncatY} C 228 ${peakUncatY}, 250 ${endY}, 316 ${endY}`;
    const catPath = `M 54 ${startY} C 110 ${startY}, 126 ${peakCatY}, 178 ${peakCatY} C 228 ${peakCatY}, 250 ${endY}, 316 ${endY}`;

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 192" role="img" aria-label={title || 'Reaction coordinate energy profile'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <line x1="48" y1="20" x2="48" y2="168" stroke="#202b43" strokeWidth="1.5" />
            <line x1="48" y1="168" x2="334" y2="168" stroke="#202b43" strokeWidth="1.5" />

            {/* Baseline dashed guides */}
            <line x1="54" y1={startY} x2="210" y2={startY} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="178" y1={endY} x2="316" y2={endY} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" />

            {/* Uncatalyzed curve */}
            <path
              d={uncatPath}
              fill="none"
              stroke={catalystOn ? '#94a3b8' : '#641c32'}
              strokeWidth={catalystOn ? '2' : '3'}
              strokeDasharray={catalystOn ? '5 4' : undefined}
            />
            {/* Catalyzed lower-Ea curve */}
            {catalystOn && (
              <path d={catPath} fill="none" stroke="#059669" strokeWidth="3" />
            )}

            {/* Ea and Delta H labels */}
            <line x1="178" y1={startY} x2="178" y2={catalystOn ? peakCatY : peakUncatY} stroke="#d4af61" strokeWidth="2" />
            <text x="184" y={(startY + (catalystOn ? peakCatY : peakUncatY)) / 2} fontSize="9.5" fontWeight="700" fill="#9c7426">
              Ea {catalystOn ? '(Lowered)' : ''}
            </text>
            <text x="306" y={endY - 8} textAnchor="end" fontSize="9" fontWeight="700" fill="#202b43">
              {exothermic ? 'Products (ΔH < 0)' : 'Products (ΔH > 0)'}
            </text>
            <text x="58" y={startY - 8} fontSize="9" fontWeight="700" fill="#202b43">Reactants</text>
            <text x="190" y="184" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960">Reaction Coordinate</text>
          </svg>
        </div>

        {!compact && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setExothermic((e) => !e)}
              className="min-h-[34px] rounded-lg border border-rule bg-sheet px-3 py-1 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 cursor-pointer"
            >
              {exothermic ? 'Mode: Exothermic (ΔH < 0)' : 'Mode: Endothermic (ΔH > 0)'}
            </button>
            <button
              type="button"
              onClick={() => setCatalystOn((c) => !c)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                catalystOn ? 'bg-[#059669] text-white' : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
              }`}
            >
              {catalystOn ? 'Catalyst: Active (Lower Ea)' : 'Add Catalyst'}
            </button>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     15. CHEMISTRY: BOHR ATOM & PHOTON TRANSITION
     ========================================================= */
  if (kind === 'bohr_atom') {
    const electronRadius = bohrJump === 'emit' ? 40 : 68;
    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
          <svg viewBox="0 0 360 185" role="img" aria-label={title || 'Bohr atomic model and electron transition'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
            <circle cx="180" cy="92" r="14" fill="#641c32" />
            <text x="180" y="96" textAnchor="middle" fontSize="9" fontWeight="700" fill="#f5ebd7">+Ze</text>
            <circle cx="180" cy="92" r="40" fill="none" stroke="#202b43" strokeOpacity="0.45" strokeWidth="1.4" />
            <circle cx="180" cy="92" r="68" fill="none" stroke="#202b43" strokeOpacity="0.28" strokeDasharray="4 4" strokeWidth="1.4" />

            <g className="sci-orbit-slow">
              <circle cx={180 + electronRadius} cy="92" r="6" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
            </g>

            {/* Photon transition arrow */}
            <path
              d={bohrJump === 'emit' ? 'M226 56L278 38' : 'M278 38L226 56'}
              stroke="#d4af61"
              strokeWidth="2.5"
              strokeDasharray="4 3"
              className="sci-flow-dash"
            />
            <text x="346" y="24" textAnchor="end" fontSize="9.2" fontWeight="700" fill="#9c7426">
              {bohrJump === 'emit' ? 'Photon Emitted (hν)' : 'Photon Absorbed (hν)'}
            </text>
          </svg>
        </div>
        {!compact && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setBohrJump('emit')}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                bohrJump === 'emit' ? 'bg-[#641c32] text-[#f5ebd7]' : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
              }`}
            >
              Emission (n=3 → n=2)
            </button>
            <button
              type="button"
              onClick={() => setBohrJump('absorb')}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                bohrJump === 'absorb' ? 'bg-[#641c32] text-[#f5ebd7]' : 'border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8]'
              }`}
            >
              Absorption (n=2 → n=3)
            </button>
          </div>
        )}
      </div>
    );
  }

  /* =========================================================
     16. ECONOMICS: SUPPLY & DEMAND EQUILIBRIUM SHIFT
     ========================================================= */
  const eqQ = 180 + (demandShift - supplyShift) * 0.5;
  const eqP = 92 - (demandShift + supplyShift) * 0.45;
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-rule dark:border-[#3d475b] bg-[#fffdf9] dark:bg-[#e8e1d3] p-2">
        <svg viewBox="0 0 360 192" role="img" aria-label={title || 'Supply and demand equilibrium shift'} className={compact ? 'h-auto w-full' : 'mx-auto h-auto w-full max-w-[680px]'}>
          <line x1="48" y1="20" x2="48" y2="168" stroke="#202b43" strokeWidth="1.5" />
          <line x1="48" y1="168" x2="334" y2="168" stroke="#202b43" strokeWidth="1.5" />

          {/* Demand curve D */}
          <line
            x1={92 + demandShift}
            y1="34"
            x2={268 + demandShift}
            y2="150"
            stroke="#641c32"
            strokeWidth="3"
          />
          <text x={272 + demandShift} y="152" fontSize="10" fontWeight="700" fill="#641c32">D</text>

          {/* Supply curve S */}
          <line
            x1={92 + supplyShift}
            y1="150"
            x2={268 + supplyShift}
            y2="34"
            stroke="#2563eb"
            strokeWidth="3"
          />
          <text x={272 + supplyShift} y="38" fontSize="10" fontWeight="700" fill="#2563eb">S</text>

          {/* Equilibrium crosshairs */}
          <line x1="48" y1={eqP} x2={eqQ} y2={eqP} stroke="#d4af61" strokeDasharray="4 3" strokeWidth="1.4" />
          <line x1={eqQ} y1={eqP} x2={eqQ} y2="168" stroke="#d4af61" strokeDasharray="4 3" strokeWidth="1.4" />
          <circle cx={eqQ} cy={eqP} r="5.5" fill="#d4af61" stroke="#202b43" strokeWidth="2" />
          <text x="34" y={eqP + 3} textAnchor="end" fontSize="9" fontWeight="700" fill="#9c7426">P*</text>
          <text x={eqQ} y="180" textAnchor="middle" fontSize="9" fontWeight="700" fill="#9c7426">Q*</text>
          <text x="16" y="96" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960" transform="rotate(-90 16 96)">
            {yAxis || 'Price (P)'}
          </text>
          <text x="192" y="188" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#555960">
            {xAxis || 'Quantity (Q)'}
          </text>
        </svg>
      </div>
      {!compact && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
            <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <span>Shift Demand Curve</span>
              <span className="font-mono tabular-nums text-[#641c32] dark:text-[#f4a4b8]">{demandShift >= 0 ? `+${demandShift}` : demandShift}</span>
            </div>
            <input
              type="range"
              min={-36}
              max={36}
              value={demandShift}
              onChange={(e) => setDemandShift(Number(e.target.value))}
              className="mt-1.5 h-1.5 w-full accent-[#641c32] cursor-pointer"
            />
          </label>
          <label className="rounded-xl border border-rule bg-sheet px-3.5 py-2 text-xs">
            <div className="flex justify-between font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <span>Shift Supply Curve</span>
              <span className="font-mono tabular-nums text-[#2563eb]">{supplyShift >= 0 ? `+${supplyShift}` : supplyShift}</span>
            </div>
            <input
              type="range"
              min={-36}
              max={36}
              value={supplyShift}
              onChange={(e) => setSupplyShift(Number(e.target.value))}
              className="mt-1.5 h-1.5 w-full accent-[#2563eb] cursor-pointer"
            />
          </label>
        </div>
      )}
    </div>
  );
}

import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Atom,
  BookMarked,
  Calculator,
  Code2,
  Compass,
  Dna,
  FlaskConical,
  Image as ImageIcon,
  LineChart,
  Loader2,
  Sigma,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import {
  AppView,
  DiagramGraphBundle,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
  ScienceSimulationKind,
} from '../types/study';
import { ScienceVisualCanvas } from './ScienceVisualCanvas';
import { SchematicRenderer, ScientificGraphCanvas } from './ScientificGraphCanvas';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

const QuestionSolverSection = lazy(() =>
  import('./QuestionSolverSection').then((m) => ({ default: m.QuestionSolverSection }))
);
const ChemicalReactionLab = lazy(() =>
  import('./ChemicalReactionLab').then((m) => ({ default: m.ChemicalReactionLab }))
);
const ComputerCodingLab = lazy(() =>
  import('./ComputerCodingLab').then((m) => ({ default: m.ComputerCodingLab }))
);
const MathsCalculusLab = lazy(() =>
  import('./MathsCalculusLab').then((m) => ({ default: m.MathsCalculusLab }))
);
const TextbookDiagramStudio = lazy(() =>
  import('./TextbookDiagramStudio').then((m) => ({ default: m.TextbookDiagramStudio }))
);
const CalculatorsLab = lazy(() =>
  import('./CalculatorsLab').then((m) => ({ default: m.CalculatorsLab }))
);
const ReferenceLab = lazy(() =>
  import('./ReferenceLab').then((m) => ({ default: m.ReferenceLab }))
);

function LabLoadingFallback({ label }: { label: string }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-rule bg-sheet p-8 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
      <p className="mt-2.5 text-xs font-semibold text-ink-muted">Loading {label}...</p>
    </div>
  );
}

export type VisualWorkspaceMode =
  | 'samples'
  | 'diagrams'
  | 'graphs'
  | 'calculators'
  | 'reference'
  | 'reactions'
  | 'coding'
  | 'maths'
  | 'solver';

interface VisualsWorkspaceViewProps {
  language: OutputLanguage;
  initialMode?: VisualWorkspaceMode;
  initialSimulator?: ScienceSimulationKind;
  cloudSynced?: boolean;
  cloudDiagramScoresJson?: string | null;
  onCloudDiagramScoresSave?: (json: string) => void;
  cloudFormulaBookmarksJson?: string | null;
  onCloudFormulaBookmarksSave?: (json: string) => void;
  cloudCustomDiagrams?: import('../types/study').TextbookDiagramData[];
  onCloudCustomDiagramSave?: (diagram: import('../types/study').TextbookDiagramData) => Promise<boolean> | void;
  onCloudCustomDiagramDelete?: (diagramId: string) => void;
  onNavigateView?: (view: AppView) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

type SampleCategory = 'physics' | 'biology' | 'geography' | 'chemistry_econ';

interface SampleEntry {
  kind: ScienceSimulationKind;
  category: SampleCategory;
  label: string;
  subtitle: string;
}

const SAMPLE_CATALOG: readonly SampleEntry[] = [
  { kind: 'projectile', category: 'physics', label: 'Projectile Motion', subtitle: 'Parabolic flight path, vx/vy vectors, peak height & range' },
  { kind: 'inclined_projectile', category: 'physics', label: 'Inclined Projectile', subtitle: 'Up-slope & down-slope launch on tilted plane with angle sliders' },
  { kind: 'wave', category: 'physics', label: 'Waves & SHM', subtitle: 'Adjustable amplitude, frequency & wavelength' },
  { kind: 'forces', category: 'physics', label: 'Inclined Forces', subtitle: 'Free-body vectors, normal force, friction & acceleration' },
  { kind: 'optics', category: 'physics', label: 'Optics Lens Rays', subtitle: 'Converging lens ray tracing & focal image formation' },
  { kind: 'circuit', category: 'physics', label: 'Electric Circuit', subtitle: 'Current flow & power scaled by Ohm’s Law' },
  { kind: 'photosynthesis', category: 'biology', label: 'Photosynthesis', subtitle: 'Thylakoid light reactions, O₂ release & Calvin cycle' },
  { kind: 'cell_division', category: 'biology', label: 'Mitosis Stages', subtitle: 'Interactive chromosome alignment & pole separation' },
  { kind: 'dna', category: 'biology', label: 'DNA Replication', subtitle: 'Helicase replication fork & complementary base pairing' },
  { kind: 'neuron', category: 'biology', label: 'Action Potential', subtitle: 'Synced Na⁺/K⁺ voltage spike & refractory recovery' },
  { kind: 'heart', category: 'biology', label: 'Cardiac Loop', subtitle: 'Pulmonary & systemic circulation pathways' },
  { kind: 'tectonics', category: 'geography', label: 'Plate Tectonics', subtitle: 'Convergent subduction, divergent ridge & transform fault' },
  { kind: 'water_cycle', category: 'geography', label: 'Water Cycle', subtitle: 'Evaporation, condensation, precipitation & runoff' },
  { kind: 'atmosphere', category: 'geography', label: 'Climate & Seasons', subtitle: 'Hadley convection cells & 23.5° axial tilt' },
  { kind: 'reaction_energy', category: 'chemistry_econ', label: 'Reaction Energy', subtitle: 'Activation barrier Ea, catalyst shift & ΔH' },
  { kind: 'bohr_atom', category: 'chemistry_econ', label: 'Bohr Atom', subtitle: 'Electron shell orbits & photon emission/absorption' },
  { kind: 'supply_demand', category: 'chemistry_econ', label: 'Supply & Demand', subtitle: 'Curve shifts & market equilibrium (P*, Q*)' },
];

const SAMPLE_CATEGORIES: { id: SampleCategory; label: string; icon: typeof Atom }[] = [
  { id: 'physics', label: 'Physics', icon: Atom },
  { id: 'biology', label: 'Biology', icon: Dna },
  { id: 'geography', label: 'Geography', icon: Compass },
  { id: 'chemistry_econ', label: 'Chem & Econ', icon: TrendingUp },
];

function buildInclinedProjectilePreset(): DiagramGraphBundle {
  const g = 9.81;
  const v0 = 28;
  const alphaDeg = 35;
  const betaDeg = 20;
  const alpha = (alphaDeg * Math.PI) / 180;
  const beta = (betaDeg * Math.PI) / 180;
  const theta = alpha + beta;
  const T = (2 * v0 * Math.sin(alpha)) / (g * Math.cos(beta));
  const vx = v0 * Math.cos(theta);
  const vy0 = v0 * Math.sin(theta);

  const points = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 23) * T;
    return {
      x: Number((vx * t).toFixed(2)),
      y: Number((vy0 * t - 0.5 * g * t * t).toFixed(2)),
    };
  });
  const endPt = points[points.length - 1];
  const rInc = Number((endPt.x / Math.cos(beta)).toFixed(1));
  const peakT = vy0 / g;
  const peakPt = {
    x: Number((vx * peakT).toFixed(2)),
    y: Number((vy0 * peakT - 0.5 * g * peakT * peakT).toFixed(2)),
    label: 'Peak Elevation',
  };

  return {
    title: 'Projectile on 20° Inclined Plane (Up-Slope)',
    subject: 'Physics · Kinematics',
    summary:
      'Actual coordinate plot of y(x) against the 20° inclined surface for v₀ = 28 m/s launched at 35° above the slope.',
    formula: `T = (2 v₀ sin α) / (g cos β) = ${T.toFixed(2)} s · R_inc = ${rInc} m`,
    createdAt: new Date().toISOString(),
    graph: {
      title: 'Trajectory y(x) vs Inclined Slope Surface',
      xLabel: 'Horizontal Distance x',
      xUnit: 'm',
      yLabel: 'Vertical Height y',
      yUnit: 'm',
      xMin: 0,
      xMax: Math.ceil(endPt.x * 1.08),
      yMin: 0,
      yMax: Math.ceil(Math.max(peakPt.y, endPt.y) * 1.16),
      referenceSlopeDeg: betaDeg,
      series: [
        {
          id: 'traj',
          label: 'Projectile Path y(x)',
          points,
        },
      ],
      keyPoints: [peakPt, { x: endPt.x, y: endPt.y, label: 'Impact on Slope' }],
      caption: 'Dashed amber line traces y = x tan(20°). Scrub the coordinate inspector below to read exact (x, y) height.',
    },
    schematic: {
      kind: 'inclined_projectile',
      title: 'Inclined Plane Decomposition Schematic',
      summary: 'Resolve gravity along (-g sinβ) and perpendicular (-g cosβ) to the tilted ramp.',
      formula: 'a_x′ = -g sin β, a_y′ = -g cos β',
      parts: [
        { id: 'v0', label: 'Launch Speed v₀ = 28 m/s', badge: 'α = 35°', detail: 'Measured above the inclined surface (55° horizontal).' },
        { id: 'gx', label: 'Parallel Deceleration', badge: 'g sin β', detail: 'Slows projectile parallel to the incline during ascent.' },
        { id: 'gy', label: 'Perpendicular Gravity', badge: 'g cos β', detail: 'Controls time of flight T = 2 v₀ sin α / (g cos β).' },
        { id: 'range', label: 'Range Along Incline', badge: `${rInc} m`, detail: 'Measured directly along the sloped surface.' },
      ],
    },
  };
}

function buildKinematicsPreset(): DiagramGraphBundle {
  const u = 6;
  const a = 2.5;
  const vPoints = Array.from({ length: 16 }, (_, i) => {
    const t = Number(((i / 15) * 6).toFixed(2));
    return { x: t, y: Number((u + a * t).toFixed(2)) };
  });
  const sPoints = Array.from({ length: 16 }, (_, i) => {
    const t = Number(((i / 15) * 6).toFixed(2));
    return { x: t, y: Number((u * t + 0.5 * a * t * t).toFixed(2)) };
  });
  return {
    title: 'Uniform Acceleration Motion Curves (Given Time t)',
    subject: 'Physics · Kinematics',
    summary: 'Plots velocity v(t) and displacement s(t) over t = 0..6 s for u = 6 m/s and a = 2.5 m/s².',
    formula: 'v = u + at · s = ut + ½at²',
    createdAt: new Date().toISOString(),
    graph: {
      title: 'Velocity v(t) & Displacement s(t) vs Time',
      xLabel: 'Time t',
      xUnit: 's',
      yLabel: 'Magnitude',
      yUnit: 'm or m/s',
      xMin: 0,
      xMax: 6,
      yMin: 0,
      yMax: 85,
      series: [
        { id: 's', label: 'Displacement s(t) [m]', points: sPoints },
        { id: 'v', label: 'Velocity v(t) [m/s]', dashed: true, points: vPoints },
      ],
      keyPoints: [
        { x: 4, y: u * 4 + 0.5 * a * 16, label: 's(4s) = 44m' },
        { x: 4, y: u + a * 4, label: 'v(4s) = 16m/s' },
      ],
      caption: 'Area under the linear v(t) line equals parabolic displacement s(t).',
    },
    schematic: {
      kind: 'kinematics_vectors',
      title: 'Linear Motion Vector Relationship',
      summary: 'Tracks initial velocity, constant acceleration over time t, and final displacement.',
      formula: 'Δx = ½(u + v)t',
      parts: [
        { id: 'u', label: 'Initial Velocity u', badge: '6 m/s', detail: 'Starting velocity at t = 0 s.' },
        { id: 'a', label: 'Acceleration a', badge: '2.5 m/s²', detail: 'Constant rate of velocity increase per second.' },
        { id: 't', label: 'Elapsed Time t', badge: '0 → 6 s', detail: 'Independent variable plotted along X-axis.' },
        { id: 's', label: 'Total Displacement at 6s', badge: '81.0 m', detail: 'Quadratic growth from ½at² term.' },
      ],
    },
  };
}

function buildShmPreset(): DiagramGraphBundle {
  const A = 0.25;
  const omega = Math.PI;
  const xPts = Array.from({ length: 28 }, (_, i) => {
    const t = Number(((i / 27) * 4).toFixed(2));
    return { x: t, y: Number((A * Math.cos(omega * t)).toFixed(3)) };
  });
  const vPts = Array.from({ length: 28 }, (_, i) => {
    const t = Number(((i / 27) * 4).toFixed(2));
    return { x: t, y: Number((-A * omega * Math.sin(omega * t)).toFixed(3)) };
  });
  return {
    title: 'Simple Harmonic Oscillation: Position & Velocity',
    subject: 'Physics · Oscillations',
    summary: 'Shows 90° phase lag between position x(t) (m) and velocity v(t) (m/s) for T = 2.0 s.',
    formula: 'x(t) = A cos(ωt) · v(t) = -Aω sin(ωt)',
    createdAt: new Date().toISOString(),
    graph: {
      title: 'SHM Curves x(t) & v(t) Over Two Cycles',
      xLabel: 'Time t',
      xUnit: 's',
      yLabel: 'x (m) / v (m/s)',
      xMin: 0,
      xMax: 4,
      yMin: -0.9,
      yMax: 0.9,
      series: [
        { id: 'pos', label: 'Position x(t) [m]', points: xPts },
        { id: 'vel', label: 'Velocity v(t) [m/s]', dashed: true, points: vPts },
      ],
      keyPoints: [
        { x: 0, y: 0.25, label: 'Max x (v=0)' },
        { x: 0.5, y: -0.785, label: 'Peak |v| (x=0)' },
      ],
      caption: 'At equilibrium (x = 0), speed reaches its maximum magnitude Aω.',
    },
    schematic: {
      kind: 'custom_concept',
      title: 'SHM Phase Cycle Breakdown',
      summary: 'Energy alternates continuously between elastic potential energy and kinetic energy.',
      formula: 'E_total = ½ k A²',
      parts: [
        { id: 'ext', label: 'Turning Point (+A)', badge: 't = 0s', detail: 'Zero speed; restoring force F = -kA is maximum.' },
        { id: 'eq', label: 'Equilibrium (x = 0)', badge: 't = T/4', detail: 'Zero net force; kinetic energy & speed peak.' },
        { id: 'neg', label: 'Opposite Extreme (-A)', badge: 't = T/2', detail: 'Velocity reverses direction back toward center.' },
      ],
    },
  };
}

function buildSupplyDemandPreset(): DiagramGraphBundle {
  const demandPts = Array.from({ length: 17 }, (_, i) => {
    const q = i * 5;
    return { x: q, y: Number((100 - 1.0 * q).toFixed(1)) };
  });
  const supplyPts = Array.from({ length: 17 }, (_, i) => {
    const q = i * 5;
    return { x: q, y: Number((20 + 0.6 * q).toFixed(1)) };
  });
  return {
    title: 'Supply, Demand & Market Equilibrium',
    subject: 'Economics · Microeconomics',
    summary: 'Shows downward-sloping Demand Qd(P) and upward-sloping Supply Qs(P) intersecting at equilibrium (Q* = 50, P* = 50).',
    formula: 'P_d = 100 − Q · P_s = 20 + 0.6Q ⇒ Q* = 50, P* = 50',
    createdAt: new Date().toISOString(),
    graph: {
      title: 'Price (P) vs Quantity (Q) Equilibrium Curves',
      xLabel: 'Quantity Q',
      xUnit: 'units',
      yLabel: 'Price P',
      yUnit: '₹',
      xMin: 0,
      xMax: 80,
      yMin: 0,
      yMax: 110,
      series: [
        { id: 'demand', label: 'Demand Curve (D)', points: demandPts },
        { id: 'supply', label: 'Supply Curve (S)', dashed: true, points: supplyPts },
      ],
      keyPoints: [
        { x: 50, y: 50, label: 'Equilibrium (50, 50)' },
        { x: 0, y: 100, label: 'Choke Price ₹100' },
      ],
      caption: 'Above P*, surplus drives price down; below P*, shortage pushes price upward toward equilibrium.',
    },
    schematic: {
      kind: 'custom_concept',
      title: 'Market Forces & Adjustment Mechanism',
      summary: 'How buyers and sellers move price to clear excess demand or excess supply.',
      formula: 'At Equilibrium: Q_d = Q_s',
      parts: [
        { id: 'eq', label: 'Market Clearing Point E', badge: 'Q*=50, P*=50', detail: 'Quantity demanded exactly equals quantity supplied.' },
        { id: 'surplus', label: 'Surplus Zone (P > P*)', badge: 'Q_s > Q_d', detail: 'Unsold stock pushes sellers to lower prices.' },
        { id: 'shortage', label: 'Shortage Zone (P < P*)', badge: 'Q_d > Q_s', detail: 'Excess buyers bid prices back up toward P*.' },
      ],
    },
  };
}

function buildEnzymePreset(): DiagramGraphBundle {
  const pts = Array.from({ length: 21 }, (_, i) => {
    const temp = 10 + i * 3;
    const rate = Math.max(0, 100 * Math.exp(-Math.pow((temp - 37) / 14, 2)));
    return { x: temp, y: Number(rate.toFixed(1)) };
  });
  return {
    title: 'Enzyme Reaction Rate vs Temperature',
    subject: 'Biology · Biochemistry',
    summary: 'Illustrates rising kinetic collisions up to optimum temperature (37 °C) followed by rapid denaturation above 45 °C.',
    formula: 'Optimum T ≈ 37 °C (human enzymes)',
    createdAt: new Date().toISOString(),
    graph: {
      title: 'Relative Enzyme Activity (%) vs Temperature (°C)',
      xLabel: 'Temperature T',
      xUnit: '°C',
      yLabel: 'Reaction Rate',
      yUnit: '%',
      xMin: 10,
      xMax: 70,
      yMin: 0,
      yMax: 112,
      series: [{ id: 'rate', label: 'Enzyme Activity', points: pts }],
      keyPoints: [
        { x: 37, y: 100, label: 'Optimum 37 °C' },
        { x: 58, y: 10.5, label: 'Denatured' },
      ],
      caption: 'Shape collapses steeply past the optimum because heat breaks weak hydrogen and ionic bonds.',
    },
    schematic: {
      kind: 'custom_concept',
      title: 'Active Site Thermal Response',
      summary: 'Temperature governs both collision frequency and 3D active-site stability.',
      parts: [
        { id: 'low', label: 'Low Temperature (10–25 °C)', badge: 'Slow', detail: 'Fewer substrate–enzyme collisions per second.' },
        { id: 'opt', label: 'Optimum Temperature (37 °C)', badge: 'Peak Rate', detail: 'Maximum successful enzyme–substrate complexes.' },
        { id: 'den', label: 'Denaturation (> 50 °C)', badge: 'Irreversible', detail: 'Active site unfolds so substrate can no longer bind.' },
      ],
    },
  };
}

function buildQuadraticPreset(): DiagramGraphBundle {
  const pts = Array.from({ length: 21 }, (_, i) => {
    const x = -1 + i * 0.3;
    return { x: Number(x.toFixed(2)), y: Number((x * x - 4 * x + 3).toFixed(2)) };
  });
  return {
    title: 'Quadratic Function & Real Roots',
    subject: 'Mathematics · Algebra',
    summary: 'Exact parabola y = x² − 4x + 3 showing vertex (2, −1), y-intercept (0, 3), and roots at x = 1 and x = 3.',
    formula: 'y = (x − 1)(x − 3) = (x − 2)² − 1',
    createdAt: new Date().toISOString(),
    graph: {
      title: 'Parabola y = x² − 4x + 3',
      xLabel: 'x',
      yLabel: 'y',
      xMin: -1,
      xMax: 5,
      yMin: -2,
      yMax: 9,
      series: [{ id: 'quad', label: 'y = x² − 4x + 3', points: pts }],
      keyPoints: [
        { x: 1, y: 0, label: 'Root x = 1' },
        { x: 2, y: -1, label: 'Vertex (2, −1)' },
        { x: 3, y: 0, label: 'Root x = 3' },
      ],
      caption: 'Discriminant D = b² − 4ac = 16 − 12 = 4 > 0 confirms two distinct real roots.',
    },
    schematic: {
      kind: 'custom_concept',
      title: 'Key Quadratic Features',
      summary: 'Symmetry around x = −b / 2a controls both turning point and roots.',
      formula: 'x = (−b ± √D) / 2a',
      parts: [
        { id: 'axis', label: 'Axis of Symmetry', badge: 'x = 2', detail: 'Vertical mirror line dividing the parabola into two halves.' },
        { id: 'vertex', label: 'Minimum Turning Point', badge: '(2, −1)', detail: 'Because a = 1 > 0, the parabola opens upward.' },
        { id: 'yint', label: 'y-Intercept', badge: '(0, 3)', detail: 'Found directly from the constant term c = 3.' },
      ],
    },
  };
}

const PRESET_BUNDLES: { id: string; label: string; build: () => DiagramGraphBundle }[] = [
  { id: 'econ-sd', label: 'Econ: Supply & Demand', build: buildSupplyDemandPreset },
  { id: 'bio-enzyme', label: 'Bio: Enzyme Activity', build: buildEnzymePreset },
  { id: 'math-quad', label: 'Maths: Quadratic Roots', build: buildQuadraticPreset },
  { id: 'kinematics', label: 'Physics: v(t) & s(t)', build: buildKinematicsPreset },
  { id: 'incline-proj', label: 'Physics: Inclined Projectile', build: buildInclinedProjectilePreset },
  { id: 'shm', label: 'Physics: SHM Curves', build: buildShmPreset },
];

export function VisualsWorkspaceView({
  language,
  initialMode = 'samples',
  initialSimulator = 'projectile',
  cloudSynced = false,
  cloudDiagramScoresJson = null,
  onCloudDiagramScoresSave,
  cloudFormulaBookmarksJson = null,
  onCloudFormulaBookmarksSave,
  cloudCustomDiagrams,
  onCloudCustomDiagramSave,
  onCloudCustomDiagramDelete,
  onNavigateView,
  onAskAssistant,
  onNotify,
}: VisualsWorkspaceViewProps) {
  const [mode, setMode] = useState<VisualWorkspaceMode>(initialMode);
  const [sampleCategory, setSampleCategory] = useState<SampleCategory>('physics');
  const [selectedSample, setSelectedSample] = useState<ScienceSimulationKind>(initialSimulator);

  // Diagrams & Actual Graphs state (start neutral with Kinematics instead of inclined plane)
  const [activeBundle, setActiveBundle] = useState<DiagramGraphBundle>(() =>
    buildKinematicsPreset()
  );
  const [customTopic, setCustomTopic] = useState('');
  const [customCondition, setCustomCondition] = useState('');
  const [isGeneratingGraph, setIsGeneratingGraph] = useState(false);
  const [graphError, setGraphError] = useState<string | null>(null);
  const [graphGuardNotice, setGraphGuardNotice] = useState<GuardNotice | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setSelectedSample(initialSimulator);
    const match = SAMPLE_CATALOG.find((s) => s.kind === initialSimulator);
    if (match) setSampleCategory(match.category);
  }, [initialSimulator]);

  const activeSampleEntry = SAMPLE_CATALOG.find((s) => s.kind === selectedSample);
  const filteredSamples = SAMPLE_CATALOG.filter((s) => s.category === sampleCategory);

  const handleGenerateCustomGraph = async () => {
    const trimmedTopic = customTopic.trim();
    const trimmedCond = customCondition.trim();
    if (`${trimmedTopic} ${trimmedCond}`.trim().length < 3) {
      setGraphError('Please enter a topic, equation, or condition to plot.');
      return;
    }

    setIsGeneratingGraph(true);
    setGraphError(null);
    setGraphGuardNotice(null);
    try {
      const response = await fetchWithBackoff('/api/diagram-graph', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: trimmedTopic,
          conditionOrEquation: trimmedCond,
          language,
        }),
      });
      const payload = await parseJsonSafe<
        DiagramGraphBundle & {
          error?: string;
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || !payload.graph || !payload.schematic) {
        if (payload.guardReason) {
          setGraphGuardNotice({
            reason: payload.guardReason,
            message: payload.error || 'This input does not belong in Scientific Graphs.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload.error || 'Could not generate diagram and graph.');
      }
      const normalizedBundle: DiagramGraphBundle = {
        title: payload.title || customTopic.trim() || 'Scientific Diagram & Graph',
        subject: payload.subject || 'Science & Maths',
        summary: payload.summary || '',
        formula: payload.formula,
        graph: payload.graph,
        schematic: payload.schematic,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      setActiveBundle(normalizedBundle);
      onNotify?.('ok', `Generated diagram and graph for "${normalizedBundle.title}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Diagram generation failed.';
      setGraphError(msg);
      onNotify?.('error', msg);
    } finally {
      setIsGeneratingGraph(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-14 sm:px-6 lg:px-8">
      {/* Studio Workspace Header & Mode Switcher */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
            Study Labs, Diagrams, Graphs & Calculators
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-3xl">
            Visual Labs, Calculators & Question Solver
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Create labeled diagrams and graphs for any study subject, use Scientific & Commercial calculators, run simulations, balance reactions, practice coding, and solve problems step by step.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Visuals workspace modes"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-rule bg-sheet p-1"
        >
          {[
            { id: 'diagrams' as VisualWorkspaceMode, label: 'Textbook Diagrams', icon: ImageIcon },
            { id: 'samples' as VisualWorkspaceMode, label: 'Visual Samples', icon: Atom },
            { id: 'graphs' as VisualWorkspaceMode, label: 'Diagrams & Graphs', icon: LineChart },
            { id: 'calculators' as VisualWorkspaceMode, label: 'Calculators', icon: Calculator },
            { id: 'reference' as VisualWorkspaceMode, label: 'Periodic & Formulas', icon: BookMarked },
            { id: 'reactions' as VisualWorkspaceMode, label: 'Chemical Reactions', icon: FlaskConical },
            { id: 'coding' as VisualWorkspaceMode, label: 'Computer & Coding', icon: Code2 },
            { id: 'maths' as VisualWorkspaceMode, label: 'Maths & Calculus', icon: Sigma },
            { id: 'solver' as VisualWorkspaceMode, label: 'Question Solver', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#641c32] text-[#f5ebd7] shadow-xs'
                    : 'text-ink-muted hover:bg-paper hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODE 1: VISUAL SAMPLES GALLERY */}
      {mode === 'samples' && (
        <section className="stagger-rise space-y-5 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule/80 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Interactive Visual Samples</p>
              <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {activeSampleEntry?.label || 'Scientific Simulation'}
              </h2>
              <p className="mt-1 text-sm text-[#202b43]/75 dark:text-[#d5dbe7]">{activeSampleEntry?.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode('diagrams')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper/70 px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />
                <span>Textbook Diagrams</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('graphs')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper/70 px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
              >
                <LineChart className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />
                <span>Coordinate Graphs</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('solver')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#641c32] px-3 py-1.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
              >
                <Calculator className="h-3.5 w-3.5 text-[#d4af61]" />
                <span>Solve a Question</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-paper p-1 w-fit">
              {SAMPLE_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = sampleCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSampleCategory(cat.id);
                      const first = SAMPLE_CATALOG.find((s) => s.category === cat.id);
                      if (first) setSelectedSample(first.kind);
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      active ? 'bg-sheet text-[#641c32] dark:text-[#f4a4b8] shadow-xs' : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredSamples.map((sim) => {
                const active = selectedSample === sim.kind;
                return (
                  <button
                    key={sim.kind}
                    type="button"
                    onClick={() => setSelectedSample(sim.kind)}
                    className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                        : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                    }`}
                  >
                    {sim.label}
                  </button>
                );
              })}
            </div>
          </div>

          <ScienceVisualCanvas kind={selectedSample} title={activeSampleEntry?.label} />
        </section>
      )}

      {/* MODE: LABELED TEXTBOOK DIAGRAMS */}
      {mode === 'diagrams' && (
        <Suspense fallback={<LabLoadingFallback label="Textbook Diagrams" />}>
          <TextbookDiagramStudio
            language={language}
            cloudSynced={cloudSynced}
            cloudScoresJson={cloudDiagramScoresJson}
            onCloudScoresSave={onCloudDiagramScoresSave}
            cloudCustomDiagrams={cloudCustomDiagrams}
            onCloudCustomDiagramSave={onCloudCustomDiagramSave}
            onCloudCustomDiagramDelete={onCloudCustomDiagramDelete}
            onNavigateView={onNavigateView}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* MODE 2: DIAGRAMS & ACTUAL COORDINATE GRAPHS */}
      {mode === 'graphs' && (
        <div className="stagger-rise space-y-6">
          {/* Custom Generator + Presets Bar */}
          <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
              <div>
                <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                  All-Subject Graphs & Diagrams (Study Topics Only) · {LANGUAGE_MAP[language].shortLabel}
                </p>
                <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Plot Graphs & Diagrams for Any Academic Subject
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_BUNDLES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActiveBundle(p.build());
                      setGraphError(null);
                    }}
                    className="min-h-[32px] rounded-lg border border-rule bg-paper/70 px-3 py-1 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
              <label className="md:col-span-5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Topic or Phenomenon</span>
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="e.g. Demand & Supply, Enzyme vs pH, Demographic Transition, Big-O O(n log n), Projectile"
                  className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
                />
              </label>

              <label className="md:col-span-5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                <span>Equation, Data, or Study Parameters (Optional)</span>
                <input
                  type="text"
                  value={customCondition}
                  onChange={(e) => setCustomCondition(e.target.value)}
                  placeholder="e.g. Break-even FC=5000, P=50, VC=30 or y = x^2 - 4x + 3"
                  className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
                />
              </label>

              <div className="flex items-end md:col-span-2">
                <button
                  type="button"
                  onClick={() => void handleGenerateCustomGraph()}
                  disabled={isGeneratingGraph}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-60 cursor-pointer"
                >
                  {isGeneratingGraph ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Plotting...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" />
                      <span>Generate</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Voice, Camera, Photo & PDF Input Toolbar */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3">
              <span className="text-xs font-medium text-ink-muted">Import topic or equation from:</span>
              <MediaInputToolbar
                language={language}
                disabled={isGeneratingGraph}
                maxChars={1500}
                onTextExtracted={(extracted) => {
                  setCustomTopic(extracted.slice(0, 140));
                  setCustomCondition(extracted.length > 140 ? extracted.slice(140) : '');
                  setGraphGuardNotice(null);
                  setGraphError(null);
                }}
                onNotify={onNotify}
              />
            </div>

            {graphGuardNotice ? (
              <div className="mt-3">
                <GuardNoticeBanner
                  notice={graphGuardNotice}
                  onDismiss={() => {
                    setGraphGuardNotice(null);
                    setGraphError(null);
                  }}
                  onNavigateView={onNavigateView}
                />
              </div>
            ) : (
              graphError && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 dark:bg-[#311418] px-3 py-2 text-xs text-red-900 dark:text-red-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{graphError}</span>
                </div>
              )
            )}
          </div>

          {/* Side-by-Side Graph + Scientific Diagram */}
          <section className="space-y-4 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
            <div className="border-b border-rule/80 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                <Activity className="h-3.5 w-3.5" />
                <span>{activeBundle.subject}</span>
              </div>
              <h3 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                {activeBundle.title}
              </h3>
              <p className="mt-1 text-sm text-[#202b43]/75 dark:text-[#d5dbe7]">{activeBundle.summary}</p>
              {activeBundle.formula && (
                <p className="mt-1.5 font-mono text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                  {activeBundle.formula}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <ScientificGraphCanvas graph={activeBundle.graph} />
              <SchematicRenderer schematic={activeBundle.schematic} />
            </div>
          </section>
        </div>
      )}

      {/* MODE: SCIENTIFIC & COMMERCIAL CALCULATORS */}
      {mode === 'calculators' && (
        <Suspense fallback={<LabLoadingFallback label="Calculators" />}>
          <CalculatorsLab onNotify={onNotify} />
        </Suspense>
      )}

      {/* MODE: OFFLINE PERIODIC TABLE & FORMULA REFERENCE */}
      {mode === 'reference' && (
        <Suspense fallback={<LabLoadingFallback label="Periodic Table & Formulas" />}>
          <ReferenceLab
            cloudSynced={cloudSynced}
            cloudBookmarksJson={cloudFormulaBookmarksJson}
            onCloudBookmarksSave={onCloudFormulaBookmarksSave}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* MODE 3: CHEMICAL REACTIONS LAB */}
      {mode === 'reactions' && (
        <div className="stagger-rise">
          <Suspense fallback={<LabLoadingFallback label="Chemical Reactions Lab" />}>
            <ChemicalReactionLab
              language={language}
              onNavigateView={onNavigateView}
              onAskAssistant={onAskAssistant}
              onNotify={onNotify}
            />
          </Suspense>
        </div>
      )}

      {/* MODE 4: COMPUTER & CODING LAB */}
      {mode === 'coding' && (
        <div className="stagger-rise">
          <Suspense fallback={<LabLoadingFallback label="Computer & Coding Lab" />}>
            <ComputerCodingLab
              language={language}
              onNavigateView={onNavigateView}
              onAskAssistant={onAskAssistant}
              onNotify={onNotify}
            />
          </Suspense>
        </div>
      )}

      {/* MODE 5: MATHS & CALCULUS LAB */}
      {mode === 'maths' && (
        <div className="stagger-rise">
          <Suspense fallback={<LabLoadingFallback label="Maths & Calculus Lab" />}>
            <MathsCalculusLab
              language={language}
              onNavigateView={onNavigateView}
              onAskAssistant={onAskAssistant}
              onNotify={onNotify}
            />
          </Suspense>
        </div>
      )}

      {/* MODE 6: GUIDED QUESTION & CONDITION SOLVER */}
      {mode === 'solver' && (
        <div className="stagger-rise">
          <Suspense fallback={<LabLoadingFallback label="Question Solver" />}>
            <QuestionSolverSection
              language={language}
              onLaunchSimulator={(simKind) => {
                setSelectedSample(simKind);
                const match = SAMPLE_CATALOG.find((s) => s.kind === simKind);
                if (match) setSampleCategory(match.category);
                setMode('samples');
              }}
              onNavigateView={onNavigateView}
              onNotify={onNotify}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}

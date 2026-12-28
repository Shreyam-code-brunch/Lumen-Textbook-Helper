import { useEffect, useState } from 'react';
import { Atom, Compass, Dna, Loader2, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import {
  LANGUAGE_MAP,
  OutputLanguage,
  ScienceSimulationKind,
  VisualLabData,
} from '../types/study';
import { InteractiveTimeline } from './InteractiveTimeline';
import { ScienceVisualCanvas } from './ScienceVisualCanvas';

interface VisualLabViewProps {
  visualLab?: VisualLabData;
  subject: string;
  language: OutputLanguage;
  isGenerating: boolean;
  onGenerate: () => void;
  onOpenVisualWorkspace?: (mode: 'diagrams' | 'graphs' | 'calculators' | 'solver') => void;
}

type LabCategory = 'physics' | 'biology' | 'geography' | 'chemistry_econ';

interface SimulatorCatalogEntry {
  kind: ScienceSimulationKind;
  category: LabCategory;
  label: string;
  subtitle: string;
}

const SIMULATOR_CATALOG: readonly SimulatorCatalogEntry[] = [
  { kind: 'projectile', category: 'physics', label: 'Projectile Motion', subtitle: 'Parabolic trajectory, vx/vy vectors, range & peak height' },
  { kind: 'inclined_projectile', category: 'physics', label: 'Inclined Projectile', subtitle: 'Up-slope & down-slope launch along tilted plane' },
  { kind: 'wave', category: 'physics', label: 'Waves & SHM', subtitle: 'Adjustable amplitude, frequency & wavelength' },
  { kind: 'forces', category: 'physics', label: 'Inclined Forces', subtitle: 'Free-body vectors, normal force, friction & acceleration' },
  { kind: 'optics', category: 'physics', label: 'Optics Lens Rays', subtitle: 'Converging lens ray tracing & focal point image' },
  { kind: 'circuit', category: 'physics', label: 'Electric Circuit', subtitle: 'Current flow & power scaled by Ohm’s Law' },
  { kind: 'photosynthesis', category: 'biology', label: 'Photosynthesis', subtitle: 'Thylakoid light reactions, O₂ release & Calvin cycle' },
  { kind: 'cell_division', category: 'biology', label: 'Mitosis Stages', subtitle: 'Step-by-step chromosome alignment & separation' },
  { kind: 'dna', category: 'biology', label: 'DNA Replication', subtitle: 'Helicase unzipping & complementary base pairing' },
  { kind: 'neuron', category: 'biology', label: 'Action Potential', subtitle: 'Synced Na⁺/K⁺ voltage spike & refractory recovery' },
  { kind: 'heart', category: 'biology', label: 'Cardiac Loop', subtitle: 'Pulmonary & systemic blood circulation flow' },
  { kind: 'tectonics', category: 'geography', label: 'Plate Tectonics', subtitle: 'Convergent subduction, divergent ridge & transform fault' },
  { kind: 'water_cycle', category: 'geography', label: 'Water Cycle', subtitle: 'Evaporation, condensation, precipitation & runoff' },
  { kind: 'atmosphere', category: 'geography', label: 'Climate & Seasons', subtitle: 'Hadley convection cells & 23.5° axial tilt' },
  { kind: 'reaction_energy', category: 'chemistry_econ', label: 'Reaction Energy', subtitle: 'Activation energy Ea, catalyst effect & ΔH' },
  { kind: 'bohr_atom', category: 'chemistry_econ', label: 'Bohr Atom', subtitle: 'Electron shell orbits & photon emission/absorption' },
  { kind: 'supply_demand', category: 'chemistry_econ', label: 'Supply & Demand', subtitle: 'Curve shifts & live market equilibrium (P*, Q*)' },
];

const CATEGORY_TABS: { id: LabCategory; label: string; icon: typeof Atom }[] = [
  { id: 'physics', label: 'Physics', icon: Atom },
  { id: 'biology', label: 'Biology', icon: Dna },
  { id: 'geography', label: 'Geography', icon: Compass },
  { id: 'chemistry_econ', label: 'Chem & Econ', icon: TrendingUp },
];

export function VisualLabView({
  visualLab,
  subject,
  language,
  isGenerating,
  onGenerate,
  onOpenVisualWorkspace,
}: VisualLabViewProps) {
  const [selectedKind, setSelectedKind] = useState<ScienceSimulationKind>(
    visualLab?.primaryVisual || 'projectile'
  );
  const [activeCategory, setActiveCategory] = useState<LabCategory>('physics');

  useEffect(() => {
    if (!visualLab) return;
    setSelectedKind(visualLab.primaryVisual);
    const match = SIMULATOR_CATALOG.find((c) => c.kind === visualLab.primaryVisual);
    if (match) setActiveCategory(match.category);
  }, [visualLab?.createdAt, visualLab?.primaryVisual]);

  const activeCatalog = SIMULATOR_CATALOG.find((c) => c.kind === selectedKind);
  const filteredSims = SIMULATOR_CATALOG.filter((c) => c.category === activeCategory);
  const isShowingAiMatched = Boolean(visualLab && selectedKind === visualLab.primaryVisual);

  return (
    <section className="stagger-rise space-y-6 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.18)] sm:p-7">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule/80 pb-5">
        <div>
          <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
            {visualLab
              ? `${visualLab.subjectArea.charAt(0).toUpperCase() + visualLab.subjectArea.slice(1)} · Interactive Diagrams & Graphs`
              : `${subject} · Scientific Diagrams, Graphs & Timelines`}
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
            {visualLab && isShowingAiMatched
              ? visualLab.title
              : activeCatalog?.label || 'Interactive Science & Timeline Lab'}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#202b43]/75 dark:text-[#d5dbe7]">
            {visualLab && isShowingAiMatched
              ? visualLab.summary
              : activeCatalog?.subtitle ||
                `Generate a passage-matched scientific animation and timeline in ${LANGUAGE_MAP[language].shortLabel}, or explore live Physics, Biology, Geography, Chemistry, and Economics models below.`}
          </p>
          {visualLab?.formulaOrLaw && isShowingAiMatched && (
            <p className="mt-2 font-mono text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              Key Law / Equation: {visualLab.formulaOrLaw}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenVisualWorkspace && (
            <>
              <button
                type="button"
                onClick={() => onOpenVisualWorkspace('diagrams')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#d4af61]/60 bg-[#faf2e3] dark:bg-[#1e1b15] px-3 py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:border-[#641c32] dark:hover:border-[#e68ea6] cursor-pointer"
              >
                <span>Textbook Diagrams</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenVisualWorkspace('graphs')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rule bg-paper/75 px-3 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
              >
                <span>Actual Graphs</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenVisualWorkspace('calculators')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rule bg-paper/75 px-3 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
              >
                <span>Calculators</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenVisualWorkspace('solver')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rule bg-paper/75 px-3 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
              >
                <span>Question Solver</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#481224] disabled:opacity-60 shrink-0 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Building Passage Visual...</span>
              </>
            ) : visualLab ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                <span>Regenerate Visual</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                <span>Match Passage to Visual</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Subject Simulator Switcher */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-paper p-1">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(tab.id);
                    const firstInCat = SIMULATOR_CATALOG.find((c) => c.category === tab.id);
                    if (firstInCat) setSelectedKind(firstInCat.kind);
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sheet text-[#641c32] dark:text-[#f4a4b8] shadow-xs'
                      : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {visualLab && !isShowingAiMatched && (
            <button
              type="button"
              onClick={() => {
                setSelectedKind(visualLab.primaryVisual);
                const match = SIMULATOR_CATALOG.find((c) => c.kind === visualLab.primaryVisual);
                if (match) setActiveCategory(match.category);
              }}
              className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
            >
              Return to Passage Visual
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filteredSims.map((sim) => {
            const active = selectedKind === sim.kind;
            return (
              <button
                key={sim.kind}
                type="button"
                onClick={() => setSelectedKind(sim.kind)}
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

      {/* Primary Interactive Simulation / Scientific Canvas */}
      {selectedKind !== 'timeline' && (
        <ScienceVisualCanvas
          kind={selectedKind}
          title={isShowingAiMatched ? visualLab?.title : activeCatalog?.label}
          xAxis={isShowingAiMatched ? visualLab?.xAxis : undefined}
          yAxis={isShowingAiMatched ? visualLab?.yAxis : undefined}
          initialParams={isShowingAiMatched ? visualLab?.initialParams : undefined}
        />
      )}

      {/* Passage Annotations (when showing the AI-matched visual) */}
      {visualLab && isShowingAiMatched && visualLab.annotations.length > 0 && (
        <div className="grid grid-cols-1 gap-3 border-t border-rule/80 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          {visualLab.annotations.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-rule bg-paper/55 px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[#641c32] dark:text-[#f4a4b8]">
                <span className="font-mono font-bold tabular-nums">0{idx + 1}</span>
                {item.stageOrDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-ink-muted">{item.stageOrDate}</span>
                  </>
                )}
              </div>
              <p className="mt-1 text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">{item.label}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#202b43]/75 dark:text-[#d5dbe7]">{item.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* Chronological / Process Interactive Timeline */}
      {visualLab?.timelineEvents && visualLab.timelineEvents.length >= 2 && (
        <div className="border-t border-rule/80 pt-5">
          <InteractiveTimeline
            title="Interactive Chronology & Stage Progression"
            events={visualLab.timelineEvents}
          />
        </div>
      )}
    </section>
  );
}

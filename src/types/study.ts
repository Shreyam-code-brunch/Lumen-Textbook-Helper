export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type OutputLanguage = 'en' | 'bn' | 'hi';

export interface LanguageOption {
  id: OutputLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  speechLang: string;
}

export const OUTPUT_LANGUAGES: readonly LanguageOption[] = [
  { id: 'en', label: 'English', nativeLabel: 'English', shortLabel: 'English', speechLang: 'en-US' },
  { id: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', shortLabel: 'বাংলা (Bengali)', speechLang: 'bn-IN' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी (Hindi)', speechLang: 'hi-IN' },
];

export const LANGUAGE_MAP: Record<OutputLanguage, LanguageOption> = {
  en: OUTPUT_LANGUAGES[0],
  bn: OUTPUT_LANGUAGES[1],
  hi: OUTPUT_LANGUAGES[2],
};

export const OPTION_KEYS: readonly OptionKey[] = ['A', 'B', 'C', 'D'];

export type DiagramKind = 'flow' | 'cycle' | 'curve' | 'compare' | 'timeline' | 'equation' | 'science';

export type CurveShape =
  | 'down'
  | 'up'
  | 'peak'
  | 's_curve'
  | 'parabola'
  | 'sine'
  | 'decay'
  | 'equilibrium';

export type ScienceSimulationKind =
  | 'projectile'
  | 'inclined_projectile'
  | 'wave'
  | 'optics'
  | 'circuit'
  | 'forces'
  | 'photosynthesis'
  | 'cell_division'
  | 'dna'
  | 'neuron'
  | 'heart'
  | 'tectonics'
  | 'water_cycle'
  | 'atmosphere'
  | 'reaction_energy'
  | 'bohr_atom'
  | 'supply_demand'
  | 'timeline';

export interface DiagramItem {
  label: string;
  detail?: string;
  year?: string;
}

export interface DiagramSpec {
  kind: DiagramKind;
  title: string;
  caption?: string;
  xAxis?: string;
  yAxis?: string;
  curveShape?: CurveShape;
  scienceKind?: ScienceSimulationKind;
  items: DiagramItem[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctOption: OptionKey;
  explanation: string;
  concept?: string;
}

/* 1. Lumen Story Mode */
export type StoryVisualTheme =
  | 'laboratory'
  | 'cosmos'
  | 'botany'
  | 'history'
  | 'commerce'
  | 'mechanics'
  | 'computing'
  | 'library';

export interface StoryScene {
  id: string;
  sceneNumber: number;
  title: string;
  narration: string;
  visualDescription: string;
  visualTheme: StoryVisualTheme;
  keyConcept: string;
  durationSeconds: number;
}

export interface StoryData {
  title: string;
  estimatedSeconds: number;
  scenes: StoryScene[];
  conceptExplanation: string;
  language: OutputLanguage;
  createdAt: string;
}

/* 2. Interactive Flashcards with SM-2 Spaced Repetition */
export type FlashcardRating = 'hard' | 'medium' | 'easy';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
  concept: string;
  ease: number;
  intervalDays: number;
  repetitions: number;
  reviews: number;
  dueAt: string;
  lastRating?: FlashcardRating;
  lastReviewedAt?: string;
}

/* 3. Interactive Mind Map */
export type MindMapCategory =
  | 'core'
  | 'burgundy'
  | 'navy'
  | 'gold'
  | 'emerald'
  | 'cobalt'
  | 'amber';

export interface MindMapNode {
  id: string;
  label: string;
  summary: string;
  category: MindMapCategory;
  children?: MindMapNode[];
}

export interface MindMapData {
  title: string;
  root: MindMapNode;
  language: OutputLanguage;
  createdAt: string;
}

/* 4. Real Quiz Attempts & Weakness Detector */
export interface QuizQuestionResult {
  questionId: string;
  concept: string;
  question: string;
  pickedOption: OptionKey;
  correctOption: OptionKey;
  isCorrect: boolean;
}

export interface QuizAttemptRecord {
  id: string;
  setId: string;
  subject: string;
  topic: string;
  score: number;
  total: number;
  createdAt: string;
  results: QuizQuestionResult[];
}

export interface WeaknessRecommendation {
  concept: string;
  advice: string;
  priority: 'high' | 'medium';
}

export interface WeaknessPracticeData {
  recommendations: WeaknessRecommendation[];
  practiceQuestions: QuizQuestion[];
  generatedAt: string;
}

/* Smart Scanner Extraction Payload */
export interface SmartScanResult {
  text: string;
  equations: string[];
  diagrams: string[];
  hasHandwriting: boolean;
  pageCount: number;
}

/* Core Study Set (all new properties optional for backwards compatibility) */
export interface StudySet {
  id: string;
  subject: string;
  topic?: string;
  chapter?: string;
  language?: OutputLanguage;
  summary?: string;
  sourceText: string;
  createdAt: string;
  lastStudiedAt?: string;
  isFavorite?: boolean;
  pageLabels?: string[];
  rapLines: [string, string, string, string];
  rapDiagram?: DiagramSpec | null;
  rapDiagrams?: (DiagramSpec | null)[];
  cheatSheet: [string, string, string];
  cheatSheetDiagrams?: (DiagramSpec | null)[];
  quiz: [QuizQuestion, QuizQuestion, QuizQuestion];
  story?: StoryData;
  flashcards?: FlashcardItem[];
  mindMap?: MindMapData;
  quizAttempts?: QuizAttemptRecord[];
  weaknessPractice?: WeaknessPracticeData;
  visualLab?: VisualLabData;
  literature?: LiteratureAnalysisData;
  grammar?: GrammarSolveData;
  writingLab?: WritingLabData;
}

export type LiteraryGenre = 'poem' | 'story' | 'prose' | 'drama';

export interface FigureOfSpeechItem {
  id: string;
  device: string;
  excerpt: string;
  explanation: string;
  lineOrStanza?: string;
}

export interface LineMeaningItem {
  id: string;
  excerpt: string;
  literalMeaning: string;
  deeperMeaning: string;
}

export interface LiterarySymbolItem {
  symbolOrTheme: string;
  meaning: string;
}

export interface LiteraryVocabularyItem {
  word: string;
  contextMeaning: string;
  toneEffect?: string;
}

export interface LiteratureAnalysisData {
  genre: LiteraryGenre;
  title: string;
  toneAndMood: string;
  rhymeAndMeter?: string;
  centralTheme: string;
  figuresOfSpeech: FigureOfSpeechItem[];
  meaningBreakdown: LineMeaningItem[];
  themesAndSymbols: LiterarySymbolItem[];
  vocabulary?: LiteraryVocabularyItem[];
  language: OutputLanguage;
  createdAt: string;
}

export type LiteratureSectionTab = 'literature' | 'grammar' | 'writing';

export interface GuardNotice {
  reason: 'vulgar' | 'wrong_subject';
  message: string;
  detectedSubject?: string;
  suggestedSection?: string;
}

export type GrammarTopic =
  | 'auto'
  | 'tenses'
  | 'voice'
  | 'narration'
  | 'error_spotting'
  | 'prepositions_articles'
  | 'clauses_synthesis'
  | 'transformation';

export interface GrammarSolvedItem {
  id: string;
  original: string;
  answer: string;
  topic: string;
  ruleName: string;
  explanation: string;
  steps?: string[];
  errorNote?: string;
}

export interface GrammarSolveData {
  title: string;
  summary: string;
  detectedTopic: string;
  items: GrammarSolvedItem[];
  quickTips: string[];
  language: OutputLanguage;
  createdAt: string;
}

export type WritingLabMode = 'comprehension' | 'writing_skills' | 'vocabulary_idioms';

export interface ComprehensionQAItem {
  id: string;
  question: string;
  answer: string;
  evidence?: string;
  questionType?: string;
}

export interface WritingSectionItem {
  heading: string;
  purpose: string;
  points: string[];
}

export interface VocabIdiomItem {
  id: string;
  expression: string;
  kind: string;
  meaning: string;
  usageExample: string;
  synonymsOrAntonyms?: string;
}

export interface WritingLabData {
  mode: WritingLabMode;
  title: string;
  overview: string;
  formatLabel?: string;
  modelDraft?: string;
  structureSteps?: WritingSectionItem[];
  checklist?: string[];
  comprehensionQA?: ComprehensionQAItem[];
  vocabIdioms?: VocabIdiomItem[];
  toneOrStyle?: string;
  language: OutputLanguage;
  createdAt: string;
}

export type VisualLabSubject =
  | 'physics'
  | 'biology'
  | 'geography'
  | 'chemistry'
  | 'economics'
  | 'history'
  | 'mathematics';

export interface VisualLabParams {
  angleDeg?: number;
  speedMs?: number;
  amplitude?: number;
  frequencyHz?: number;
  voltageV?: number;
  resistanceOhm?: number;
  focalLengthCm?: number;
  objectDistCm?: number;
  exothermic?: boolean;
  catalyst?: boolean;
}

export interface VisualLabAnnotation {
  label: string;
  detail: string;
  stageOrDate?: string;
}

export interface VisualLabTimelineEvent {
  dateOrStep: string;
  title: string;
  detail: string;
  eraOrPhase?: string;
}

export interface VisualLabData {
  title: string;
  subjectArea: VisualLabSubject;
  primaryVisual: ScienceSimulationKind;
  summary: string;
  formulaOrLaw?: string;
  xAxis?: string;
  yAxis?: string;
  initialParams?: VisualLabParams;
  annotations: VisualLabAnnotation[];
  timelineEvents?: VisualLabTimelineEvent[];
  language: OutputLanguage;
  createdAt: string;
}

export interface GeneratedMaterialResponse {
  subject: string;
  topic: string;
  language?: OutputLanguage;
  summary: string;
  rapLines: [string, string, string, string];
  rapDiagram: DiagramSpec | null;
  cheatSheet: [string, string, string];
  cheatSheetDiagrams: (DiagramSpec | null)[];
  quiz: [QuizQuestion, QuizQuestion, QuizQuestion];
}

export interface StudyTelemetry {
  activeDates: string[]; // YYYY-MM-DD real study activity dates
  dailyChallengeCompletedDates: string[];
  totalReviews: number;
}

/* 6. Lumen AI Assistant Chatbot */
export type AssistantMode = 'textbook' | 'general';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AssistantMode;
  language: OutputLanguage;
  pageReferences?: string[];
  groundedInDocument?: boolean;
  suggestedFollowUps?: string[];
  createdAt: string;
}

export interface AssistantSession {
  id: string;
  title: string;
  mode: AssistantMode;
  selectedDocId: string; // 'active' | 'all' | specific StudySet.id
  language: OutputLanguage;
  messages: AssistantMessage[];
  createdAt: string;
  updatedAt: string;
}

export type AppView = 'studio' | 'visuals' | 'literature' | 'humanities' | 'commerce' | 'dashboard' | 'library' | 'weakness' | 'assistant' | 'profile' | 'exam' | 'planner';
export type StudyToolTab = 'overview' | 'story' | 'visuals' | 'flashcards' | 'mindmap' | 'literature' | 'weakness';

/* 7. Actual Plotted Graphs, Scientific Schematics & Guided Question Solver */
export interface PlottedPoint {
  x: number;
  y: number;
  label?: string;
}

export interface GraphSeries {
  id: string;
  label: string;
  color?: string;
  dashed?: boolean;
  points: PlottedPoint[];
}

export interface ActualGraphSpec {
  title: string;
  xLabel: string;
  yLabel: string;
  xUnit?: string;
  yUnit?: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  referenceSlopeDeg?: number;
  series: GraphSeries[];
  keyPoints?: PlottedPoint[];
  caption?: string;
}

export type SchematicKind =
  | 'inclined_projectile'
  | 'kinematics_vectors'
  | 'forces_incline'
  | 'optics_ray'
  | 'circuit_loop'
  | 'reaction_profile'
  | 'bio_process'
  | 'custom_concept';

export interface SchematicPart {
  id: string;
  label: string;
  detail?: string;
  badge?: string;
}

export interface SchematicSpec {
  kind: SchematicKind;
  title: string;
  summary: string;
  formula?: string;
  parts: SchematicPart[];
  params?: Record<string, number | string | boolean>;
}

export interface DiagramGraphBundle {
  title: string;
  subject: string;
  summary: string;
  formula?: string;
  graph: ActualGraphSpec;
  schematic: SchematicSpec;
  createdAt: string;
}

export interface GivenConditionItem {
  id: string;
  symbol: string;
  value: string;
  unit?: string;
}

export interface MissingRequirementItem {
  key: string;
  label: string;
  unit?: string;
  reason: string;
  example?: string;
}

export interface SolvedResultItem {
  label: string;
  value: string;
  unit?: string;
  formula?: string;
}

export interface SolvedStepItem {
  stepNumber: number;
  title: string;
  expression?: string;
  explanation: string;
}

export interface SolvedQuestionResponse {
  title: string;
  detectedTopic: string;
  needsMoreInfo: boolean;
  clarifyingQuestion?: string;
  missingRequirements: MissingRequirementItem[];
  summaryAnswer: string;
  results: SolvedResultItem[];
  formulasUsed: string[];
  steps: SolvedStepItem[];
  graph?: ActualGraphSpec | null;
  schematic?: SchematicSpec | null;
  exactDiagram?: ExactDiagramSpec | null;
  suggestedScienceVisual?: ScienceSimulationKind | null;
  createdAt: string;
}

/* 8. History & Geography Desk */
export type HistoryGeoTab = 'history' | 'geography';

export interface HistoryTimelineItem {
  date: string;
  event: string;
  significance: string;
  phase?: string;
}

export interface CauseEffectItem {
  cause: string;
  eventOrProcess: string;
  impact: string;
}

export interface KeyFigureOrRegionItem {
  name: string;
  roleOrType: string;
  detail: string;
}

export interface ComparisonRow {
  aspect: string;
  columnA: string;
  columnB: string;
}

export interface QuickRecallQA {
  prompt: string;
  answer: string;
}

export interface HistoryGeoData {
  mode: HistoryGeoTab;
  title: string;
  eraOrRegion: string;
  overview: string;
  timeline?: HistoryTimelineItem[];
  causeEffects: CauseEffectItem[];
  keyEntities: KeyFigureOrRegionItem[];
  comparison?: {
    labelA: string;
    labelB: string;
    rows: ComparisonRow[];
  };
  graph?: ActualGraphSpec | null;
  recallCards: QuickRecallQA[];
  examTips: string[];
  language: OutputLanguage;
  createdAt: string;
}

/* 9. Commerce & Economics Desk */
export type CommerceTab = 'accountancy' | 'economics' | 'business_studies';

export interface JournalEntryRow {
  date: string;
  particulars: string;
  debit?: string;
  credit?: string;
  narration?: string;
}

export interface CommerceResultMetric {
  label: string;
  value: string;
  formula?: string;
  interpretation?: string;
}

export interface CommerceSolveData {
  mode: CommerceTab;
  title: string;
  topic: string;
  summary: string;
  journalEntries?: JournalEntryRow[];
  metrics?: CommerceResultMetric[];
  steps: string[];
  comparison?: {
    labelA: string;
    labelB: string;
    rows: ComparisonRow[];
  };
  graph?: ActualGraphSpec | null;
  examPoints: string[];
  language: OutputLanguage;
  createdAt: string;
}

/* 10. Chemical Reactions Lab */
export interface ChemicalSpecies {
  formula: string;
  name: string;
  coefficient: string;
  state: string;
  role?: string;
  appearance?: string;
}

export interface AtomBalanceRow {
  element: string;
  leftCount: number;
  rightCount: number;
  balanced: boolean;
}

export interface ChemicalReactionData {
  title: string;
  reactionType: string;
  feasible: boolean;
  feasibilityNote?: string;
  unbalancedEquation: string;
  balancedEquation: string;
  netIonicEquation?: string;
  reactants: ChemicalSpecies[];
  products: ChemicalSpecies[];
  conditions: {
    temperature?: string;
    pressure?: string;
    catalyst?: string;
    medium?: string;
    summary?: string;
  };
  enthalpySign: 'exothermic' | 'endothermic' | 'neutral';
  enthalpyNote?: string;
  observations: string[];
  balancingSteps: string[];
  atomCheck: AtomBalanceRow[];
  realWorldUse?: string;
  safetyNote?: string;
  examTips: string[];
  language: OutputLanguage;
  createdAt: string;
}

/* 11. Computer & Coding Lab */
export type CodingLanguage = 'python' | 'java' | 'html' | 'css';
export type CodeLabTab = 'error_check' | 'theory' | 'output';

export interface CodeErrorItem {
  lineHint: string;
  kind: string;
  explanation: string;
  fixHint: string;
}

export interface CodeErrorCheckData {
  codingLanguage: CodingLanguage;
  languageLabel: string;
  hasErrors: boolean;
  summary: string;
  errors: CodeErrorItem[];
  correctedCode: string;
  tip: string;
  language: OutputLanguage;
  createdAt: string;
}

export interface CodeTheoryConcept {
  heading: string;
  explanation: string;
  example?: string;
}

export interface CodeTheoryData {
  title: string;
  category: string;
  codingLanguage?: CodingLanguage | 'general';
  simpleDefinition: string;
  keyConcepts: CodeTheoryConcept[];
  comparison?: {
    labelA: string;
    labelB: string;
    rows: ComparisonRow[];
  };
  realWorldExamples: string[];
  examTips: string[];
  language: OutputLanguage;
  createdAt: string;
}

export interface CodeTraceStep {
  step: string;
  explanation: string;
  variableState?: string;
}

export interface CodeOutputData {
  codingLanguage: CodingLanguage;
  languageLabel: string;
  hasError: boolean;
  stdout: string;
  errorMessage?: string;
  explanation: string;
  traceSteps: CodeTraceStep[];
  language: OutputLanguage;
  createdAt: string;
}

/* 12. Exact Question Diagrams (Physics FBD, Calculus, Complex Plane) & Maths Lab */
export interface ExactDiagramAxis {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xLabel: string;
  yLabel: string;
  showGrid?: boolean;
  isComplexPlane?: boolean;
}

export interface ExactDiagramCurve {
  id?: string;
  label: string;
  color?: string;
  dashed?: boolean;
  showArrow?: boolean;
  fillUnder?: {
    xStart: number;
    xEnd: number;
    color?: string;
  };
  points: PlottedPoint[];
}

export type ExactDiagramShapeType =
  | 'arrow'
  | 'line'
  | 'dashed_line'
  | 'box'
  | 'circle'
  | 'polygon'
  | 'dot'
  | 'open_dot'
  | 'pole';

export interface ExactDiagramShape {
  type: ExactDiagramShapeType;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  w?: number;
  h?: number;
  r?: number;
  points?: PlottedPoint[];
  rotationDeg?: number;
  color?: string;
  fill?: string;
  dashed?: boolean;
  label?: string;
}

export interface ExactDiagramAnnotation {
  x: number;
  y: number;
  text: string;
  color?: string;
  align?: 'start' | 'middle' | 'end';
}

export interface ExactDiagramSpec {
  title: string;
  subtitle?: string;
  kind:
    | 'fbd'
    | 'complex_plane'
    | 'calculus_integral'
    | 'calculus_tangent'
    | 'limits_continuity'
    | 'differential_eq'
    | 'physics_setup'
    | 'geometry';
  axis: ExactDiagramAxis;
  curves?: ExactDiagramCurve[];
  shapes?: ExactDiagramShape[];
  annotations?: ExactDiagramAnnotation[];
  legend?: { label: string; color: string; detail?: string }[];
  caption?: string;
}

export type MathsChapter =
  | 'auto'
  | 'complex_integration'
  | 'differentiation'
  | 'integration'
  | 'differential_eq'
  | 'vectors_matrices'
  | 'limits_series';

export interface MathsSolveData {
  title: string;
  chapter: string;
  finalAnswer: string;
  results: SolvedResultItem[];
  formulasUsed: string[];
  steps: SolvedStepItem[];
  exactDiagram: ExactDiagramSpec;
  examTips: string[];
  language: OutputLanguage;
  createdAt: string;
}

/* 8. Labeled Textbook Diagrams (All Study Subjects) */
export type TextbookDiagramCategory =
  | 'biology'
  | 'geography'
  | 'physics'
  | 'chemistry'
  | 'mathematics'
  | 'economics_commerce'
  | 'history_civics'
  | 'computer_science'
  | 'literature'
  | 'other';

export interface TextbookDiagramShape {
  id?: string;
  kind: 'rect' | 'circle' | 'ellipse' | 'line' | 'path' | 'polygon' | 'polyline' | 'text';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rx?: number;
  cx?: number;
  cy?: number;
  r?: number;
  ry?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  d?: string;
  points?: string;
  text?: string;
  fontSize?: number;
  align?: 'start' | 'middle' | 'end';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  dashed?: boolean;
  arrowEnd?: boolean;
  arrowStart?: boolean;
}

export interface TextbookDiagramLabel {
  id: string;
  partId?: string;
  label: string;
  description: string;
  targetX: number;
  targetY: number;
  labelX: number;
  labelY: number;
  side: 'left' | 'right';
}

export interface TextbookDiagramLegendItem {
  color: string;
  label: string;
}

export interface TextbookDiagramData {
  id: string;
  title: string;
  subject: TextbookDiagramCategory;
  subtitle: string;
  bgColor?: string;
  shapes: TextbookDiagramShape[];
  labels: TextbookDiagramLabel[];
  legend?: TextbookDiagramLegendItem[];
  keyPoints: string[];
  language: OutputLanguage;
  createdAt: string;
}


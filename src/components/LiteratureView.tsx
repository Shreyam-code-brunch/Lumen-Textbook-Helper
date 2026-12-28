import { useMemo, useState } from 'react';
import {
  Feather,
  Sparkles,
  BookOpen,
  Quote,
  Layers,
  Loader2,
  RefreshCw,
  MessageSquare,
  Compass,
  Copy,
  Check,
  BookMarked,
  FileText,
} from 'lucide-react';
import {
  AppView,
  GrammarSolveData,
  GrammarTopic,
  GuardNotice,
  LiteraryGenre,
  LiteratureAnalysisData,
  LiteratureSectionTab,
  OutputLanguage,
  WritingLabData,
  WritingLabMode,
  LANGUAGE_MAP,
} from '../types/study';
import { GrammarSolverPanel } from './GrammarSolverPanel';
import { WritingLabPanel } from './WritingLabPanel';
import { MediaInputToolbar } from './MediaInputToolbar';
import { GuardNoticeBanner } from './GuardNoticeBanner';

interface LiteratureViewProps {
  analysis?: LiteratureAnalysisData;
  grammarData?: GrammarSolveData;
  writingData?: WritingLabData;
  sourceText: string;
  language: OutputLanguage;
  isGenerating: boolean;
  isSolvingGrammar: boolean;
  isGeneratingWriting: boolean;
  literatureGuardNotice?: GuardNotice | null;
  grammarGuardNotice?: GuardNotice | null;
  writingGuardNotice?: GuardNotice | null;
  onDismissGuardNotice?: (tab: LiteratureSectionTab) => void;
  onNavigateView?: (view: AppView) => void;
  onGenerate: (customPassage?: string, genreHint?: LiteraryGenre) => void;
  onSolveGrammar: (input: string, topicHint: GrammarTopic) => void;
  onGenerateWriting: (input: string, mode: WritingLabMode) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

interface LiteraturePreset {
  id: string;
  label: string;
  genre: LiteraryGenre;
  text: string;
}

const LITERATURE_PRESETS: LiteraturePreset[] = [
  {
    id: 'daffodils',
    label: 'Daffodils (Poem)',
    genre: 'poem',
    text:
      'I wandered lonely as a cloud\nThat floats on high o’er vales and hills,\nWhen all at once I saw a crowd,\nA host, of golden daffodils;\nBeside the lake, beneath the trees,\nFluttering and dancing in the breeze.\nContinuous as the stars that shine\nAnd twinkle on the milky way,\nThey stretched in never-ending line\nAlong the margin of a bay:\nTen thousand saw I at a glance,\nTossing their heads in sprightly dance.',
  },
  {
    id: 'hope',
    label: 'Hope Is the Thing With Feathers (Metaphor)',
    genre: 'poem',
    text:
      '“Hope” is the thing with feathers -\nThat perches in the soul -\nAnd sings the tune without the words -\nAnd never stops - at all -\n\nAnd sweetest - in the Gale - is heard -\nAnd sore must be the storm -\nThat could abash the little Bird\nThat kept so many warm -',
  },
  {
    id: 'story',
    label: 'The Clockmaker’s Lantern (Short Story)',
    genre: 'story',
    text:
      'Every evening at six, old Julian lit the brass lantern above his silent workshop, though no customer had crossed the threshold in twelve winters. The town assumed he was waiting for a buyer; only his granddaughter knew the clock gears inside had stopped the very night her grandfather promised to wait until the last train returned from the coast.',
  },
  {
    id: 'prose',
    label: 'The River & The Stone (Literary Prose)',
    genre: 'prose',
    text:
      'Time does not strike us like a hammer; it wears us smooth like a mountain stream rolling over stubborn granite. Every winter carves another quiet valley into memory, until what once felt sharp enough to wound becomes the very riverbed that carries our wisdom forward.',
  },
];

const GENRE_LABELS: Record<LiteraryGenre, string> = {
  poem: 'Poetry',
  story: 'Short Story',
  prose: 'Literary Prose',
  drama: 'Drama / Dialogue',
};

type MeaningViewMode = 'both' | 'literal' | 'deeper';

export function LiteratureView({
  analysis,
  grammarData,
  writingData,
  sourceText,
  language,
  isGenerating,
  isSolvingGrammar,
  isGeneratingWriting,
  literatureGuardNotice,
  grammarGuardNotice,
  writingGuardNotice,
  onDismissGuardNotice,
  onNavigateView,
  onGenerate,
  onSolveGrammar,
  onGenerateWriting,
  onAskAssistant,
  onNotify,
}: LiteratureViewProps) {
  const hasChapterText = sourceText.trim().length >= 20;
  const [sectionTab, setSectionTab] = useState<LiteratureSectionTab>('literature');
  const [selectedDevice, setSelectedDevice] = useState<string>('ALL');
  const [meaningMode, setMeaningMode] = useState<MeaningViewMode>('both');
  const [useCustomPassage, setUseCustomPassage] = useState(!hasChapterText);
  const [customText, setCustomText] = useState('');
  const [genreHint, setGenreHint] = useState<LiteraryGenre>('poem');
  const [copiedNotes, setCopiedNotes] = useState(false);

  const deviceOptions = useMemo(() => {
    if (!analysis?.figuresOfSpeech) return [];
    const unique = new Set<string>();
    for (const item of analysis.figuresOfSpeech) {
      if (item.device.trim()) unique.add(item.device.trim());
    }
    return Array.from(unique);
  }, [analysis]);

  const activeDeviceFilter =
    selectedDevice !== 'ALL' && !deviceOptions.includes(selectedDevice)
      ? 'ALL'
      : selectedDevice;

  const filteredFigures = useMemo(() => {
    if (!analysis?.figuresOfSpeech) return [];
    if (activeDeviceFilter === 'ALL') return analysis.figuresOfSpeech;
    return analysis.figuresOfSpeech.filter((f) => f.device.trim() === activeDeviceFilter);
  }, [analysis, activeDeviceFilter]);

  const handleLoadPreset = (preset: LiteraturePreset) => {
    setUseCustomPassage(true);
    setCustomText(preset.text);
    setGenreHint(preset.genre);
    onGenerate(preset.text, preset.genre);
  };

  const handleAnalyzeCustom = () => {
    const trimmed = customText.trim();
    if (trimmed.length < 20) return;
    onGenerate(trimmed, genreHint);
  };

  const handleCopyLiteraryNotes = async () => {
    if (!analysis) return;
    const lines: string[] = [
      `${analysis.title} (${GENRE_LABELS[analysis.genre]})`,
      analysis.rhymeAndMeter ? `Form: ${analysis.rhymeAndMeter}` : '',
      `Tone & Mood: ${analysis.toneAndMood}`,
      `Central Theme: ${analysis.centralTheme}`,
      '',
      'FIGURES OF SPEECH:',
      ...analysis.figuresOfSpeech.map(
        (f) => `- ${f.device}${f.lineOrStanza ? ` (${f.lineOrStanza})` : ''}: "${f.excerpt}" -> ${f.explanation}`
      ),
      '',
      'LITERAL VS. DEEPER MEANING:',
      ...analysis.meaningBreakdown.map(
        (m, idx) =>
          `${idx + 1}. "${m.excerpt}"\n   Literal: ${m.literalMeaning}\n   Deeper: ${m.deeperMeaning}`
      ),
    ].filter((l) => l !== '');

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedNotes(true);
      onNotify?.('ok', 'Copied complete literary analysis notes.');
      window.setTimeout(() => setCopiedNotes(false), 1800);
    } catch {
      onNotify?.('error', 'Could not copy notes to clipboard.');
    }
  };

  return (
    <section className="stagger-rise space-y-6">
      {/* Header & Literary Mode Switcher */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[#641c32] dark:text-[#f4a4b8] uppercase">
              <Feather className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Literature, Grammar &amp; Language Desk</span>
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {sectionTab === 'literature'
                ? 'Figures of Speech & Deeper Meaning'
                : sectionTab === 'grammar'
                  ? 'Dedicated Grammar Question Solver'
                  : 'Comprehension, Writing & Vocabulary'}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {sectionTab === 'literature'
                ? 'Detect literary devices (metaphor, simile, personification, imagery, irony) and unpack literal vs. deeper thematic meaning in poems, stories, and prose.'
                : sectionTab === 'grammar'
                  ? 'Solve error spotting, voice change, narration, tenses, prepositions, clauses, and sentence transformations with exact rules.'
                  : 'Work through unseen reading comprehension, exam letters/essays/notices, and high-value idioms and vocabulary.'}
            </p>
          </div>

          {sectionTab === 'literature' && (
            <div className="flex flex-wrap items-center gap-2">
              {hasChapterText && (
                <button
                  type="button"
                  onClick={() => {
                    setUseCustomPassage(false);
                    onGenerate();
                  }}
                  disabled={isGenerating}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] transition-colors hover:bg-[#511528] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isGenerating && !useCustomPassage ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : analysis ? (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                  )}
                  <span>{analysis ? 'Re-Analyze Chapter' : 'Analyze Chapter Literature'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setUseCustomPassage((prev) => !prev)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  useCustomPassage
                    ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6]/75 dark:bg-[#272013]/75 text-[#641c32] dark:text-[#f4a4b8]'
                    : 'border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{useCustomPassage ? 'Hide Poem / Story Box' : 'Analyze Custom Poem or Story'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Section Tabs */}
        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-rule bg-paper p-1">
          {(
            [
              { id: 'literature', label: 'Poetry & Stories', icon: Feather },
              { id: 'grammar', label: 'Grammar Solver', icon: BookMarked },
              { id: 'writing', label: 'Comprehension & Writing', icon: FileText },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = sectionTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#641c32] text-[#f5ebd7]'
                    : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Classic Sample Presets (Literature tab only) */}
        {sectionTab === 'literature' && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule/70 pt-3.5">
            <span className="text-xs font-medium text-ink-muted">Instant Literary Samples:</span>
            {LITERATURE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isGenerating}
                onClick={() => handleLoadPreset(preset)}
                className="rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/65 dark:hover:bg-[#2d2415]/65 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* Custom Poem / Story Extractor Box */}
        {sectionTab === 'literature' && useCustomPassage && (
          <div className="mt-4 rounded-xl border border-rule bg-paper/75 p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                Paste any poem stanza, short story excerpt, or dialogue
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['poem', 'story', 'prose', 'drama'] as LiteraryGenre[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenreHint(g)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      genreHint === g
                        ? 'bg-[#202b43] text-[#f5ebd7]'
                        : 'border border-rule bg-sheet text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                    }`}
                  >
                    {GENRE_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-3">
              <span className="text-xs font-medium text-ink-muted">Import poem or story from:</span>
              <MediaInputToolbar
                language={language}
                disabled={isGenerating}
                maxChars={4500}
                onTextExtracted={(extracted) => {
                  setCustomText(extracted);
                  onDismissGuardNotice?.('literature');
                }}
                onNotify={onNotify}
              />
            </div>

            {literatureGuardNotice && onDismissGuardNotice && (
              <div className="mb-3">
                <GuardNoticeBanner
                  notice={literatureGuardNotice}
                  onDismiss={() => onDismissGuardNotice('literature')}
                  onNavigateView={onNavigateView}
                />
              </div>
            )}

            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              rows={5}
              placeholder="Paste verses, story paragraphs, or dialogue here (minimum 20 characters)..."
              className="w-full rounded-xl border border-rule bg-sheet p-3 text-sm leading-relaxed text-ink focus:border-[#641c32] focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {customText.trim().length} / 4500 chars · Output: {LANGUAGE_MAP[language].shortLabel}
              </span>
              <button
                type="button"
                onClick={handleAnalyzeCustom}
                disabled={isGenerating || customText.trim().length < 20}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#202b43] px-4 py-1.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#172033] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Feather className="h-3.5 w-3.5 text-[#d4af61]" aria-hidden="true" />
                )}
                <span>Analyze Custom Text</span>
              </button>
            </div>
          </div>
        )}
        {sectionTab === 'literature' && !useCustomPassage && literatureGuardNotice && onDismissGuardNotice && (
          <div className="mt-4">
            <GuardNoticeBanner
              notice={literatureGuardNotice}
              onDismiss={() => onDismissGuardNotice('literature')}
              onNavigateView={onNavigateView}
            />
          </div>
        )}
      </div>

      {/* Dedicated Grammar Solver Tab */}
      {sectionTab === 'grammar' && (
        <GrammarSolverPanel
          data={grammarData}
          sourceText={sourceText}
          language={language}
          isGenerating={isSolvingGrammar}
          guardNotice={grammarGuardNotice}
          onDismissGuardNotice={() => onDismissGuardNotice?.('grammar')}
          onNavigateView={onNavigateView}
          onSolve={onSolveGrammar}
          onAskAssistant={onAskAssistant}
          onNotify={onNotify}
        />
      )}

      {/* Comprehension, Writing & Vocabulary Lab Tab */}
      {sectionTab === 'writing' && (
        <WritingLabPanel
          data={writingData}
          sourceText={sourceText}
          language={language}
          isGenerating={isGeneratingWriting}
          guardNotice={writingGuardNotice}
          onDismissGuardNotice={() => onDismissGuardNotice?.('writing')}
          onNavigateView={onNavigateView}
          onGenerate={onGenerateWriting}
          onAskAssistant={onAskAssistant}
          onNotify={onNotify}
        />
      )}

      {/* Empty State Prompt (Literature tab) */}
      {sectionTab === 'literature' && !analysis && !isGenerating && (
        <div className="rounded-2xl border border-dashed border-rule bg-sheet/75 p-8 text-center">
          <Feather className="mx-auto h-8 w-8 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <h3 className="font-display mt-3 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Ready to Decode Poetry &amp; Stories
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-ink-muted">
            Click <strong>Analyze Chapter Literature</strong> above to unpack figures of speech and
            hidden meanings in your active text, or pick one of the classic literary samples.
          </p>
        </div>
      )}

      {/* Loading State */}
      {sectionTab === 'literature' && isGenerating && (
        <div className="rounded-2xl border border-rule bg-sheet p-8 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            Identifying figures of speech, tone, symbols, and deeper meanings…
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Cross-referencing exact lines with literary devices in {LANGUAGE_MAP[language].label}.
          </p>
        </div>
      )}

      {/* Full Literary Analysis Workspace */}
      {sectionTab === 'literature' && analysis && !isGenerating && (
        <div className="space-y-6">
          {/* Literary Overview Card */}
          <div className="rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#fffdf9] dark:from-[#161c2a] via-[#fbf6ec] dark:via-[#121722] to-[#f7efdf] dark:to-[#0f141e] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#641c32] dark:text-[#f4a4b8]">
                  {GENRE_LABELS[analysis.genre]}
                  {analysis.rhymeAndMeter ? ` · ${analysis.rhymeAndMeter}` : ''}
                </p>
                <h3 className="font-display mt-1 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  {analysis.title}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLiteraryNotes()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rule bg-sheet px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedNotes ? (
                    <Check className="h-3.5 w-3.5 text-emerald-ok" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                  )}
                  <span>{copiedNotes ? 'Copied' : 'Copy Notes'}</span>
                </button>
                {onAskAssistant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Explain the major figures of speech, tone, and deeper meaning in "${analysis.title}" with exam-ready points.`
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#641c32]/30 dark:border-[#d9708e]/30 bg-sheet px-3.5 py-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#641c32] hover:text-[#f5ebd7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ask Lumen About This Text</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-rule bg-sheet p-4 md:col-span-2">
                <p className="text-xs font-semibold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
                  Central Theme &amp; Idea
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                  {analysis.centralTheme}
                </p>
              </div>
              <div className="rounded-xl border border-rule bg-sheet p-4">
                <p className="text-xs font-semibold tracking-wide text-[#202b43] dark:text-[#f3f0e8] uppercase">
                  Tone &amp; Mood
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  {analysis.toneAndMood}
                </p>
              </div>
            </div>
          </div>

          {/* Section 1: Figures of Speech Detector */}
          <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Quote className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  Figures of Speech ({filteredFigures.length})
                </h3>
              </div>

              {deviceOptions.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDevice('ALL')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeDeviceFilter === 'ALL'
                        ? 'bg-[#641c32] text-[#f5ebd7]'
                        : 'border border-rule bg-paper text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                    }`}
                  >
                    All Devices ({analysis.figuresOfSpeech.length})
                  </button>
                  {deviceOptions.map((dev) => (
                    <button
                      key={dev}
                      type="button"
                      onClick={() => setSelectedDevice(dev)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeDeviceFilter === dev
                          ? 'bg-[#641c32] text-[#f5ebd7]'
                          : 'border border-rule bg-paper text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                      }`}
                    >
                      {dev}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredFigures.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-rule bg-paper/75 p-4 transition-colors hover:border-[#d4af61]"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-bold text-[#641c32] dark:text-[#f4a4b8]">{item.device}</span>
                      {item.lineOrStanza && (
                        <span className="font-mono text-[11px] text-ink-muted">
                          {item.lineOrStanza}
                        </span>
                      )}
                    </div>
                    <blockquote className="font-display mt-2 rounded-lg border border-rule/80 bg-sheet px-3 py-2 text-sm italic text-[#202b43] dark:text-[#f3f0e8]">
                      &ldquo;{item.excerpt}&rdquo;
                    </blockquote>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink">
                      {item.explanation}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Section 2: Literal vs. Deeper Meaning in Stories & Poems */}
          {analysis.meaningBreakdown.length > 0 && (
            <div className="rounded-2xl border border-rule bg-sheet p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                    Literal vs. Deeper Meaning
                  </h3>
                </div>

                <div className="inline-flex rounded-xl border border-rule bg-paper p-1">
                  {(
                    [
                      { id: 'both', label: 'Side-by-Side' },
                      { id: 'literal', label: 'Literal Meaning' },
                      { id: 'deeper', label: 'Deeper Meaning' },
                    ] as { id: MeaningViewMode; label: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setMeaningMode(mode.id)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        meaningMode === mode.id
                          ? 'bg-[#202b43] text-[#f5ebd7]'
                          : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-3.5">
                {analysis.meaningBreakdown.map((row, idx) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-rule bg-paper/60 p-4"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-ink-muted tabular-nums">
                        Section {idx + 1}
                      </span>
                    </div>
                    <p className="font-display mt-1 text-sm font-semibold italic text-[#202b43] dark:text-[#f3f0e8]">
                      &ldquo;{row.excerpt}&rdquo;
                    </p>

                    <div
                      className={`mt-3 grid grid-cols-1 gap-3 ${
                        meaningMode === 'both' ? 'md:grid-cols-2' : ''
                      }`}
                    >
                      {meaningMode !== 'deeper' && (
                        <div className="rounded-lg border border-rule bg-sheet p-3">
                          <p className="text-[11px] font-semibold tracking-wide text-[#202b43] dark:text-[#f3f0e8] uppercase">
                            Literal Surface Meaning
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-ink">
                            {row.literalMeaning}
                          </p>
                        </div>
                      )}
                      {meaningMode !== 'literal' && (
                        <div className="rounded-lg border border-[#d4af61]/55 bg-[#fbf6ea] p-3">
                          <p className="text-[11px] font-semibold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
                            Deeper Symbolic &amp; Emotional Meaning
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
                            {row.deeperMeaning}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 3: Themes, Symbols & Literary Vocabulary */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {analysis.themesAndSymbols.length > 0 && (
              <div className="rounded-2xl border border-rule bg-sheet p-5">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                    Themes, Symbols &amp; Motifs
                  </h3>
                </div>
                <dl className="mt-3.5 space-y-3">
                  {analysis.themesAndSymbols.map((sym, i) => (
                    <div key={`${sym.symbolOrTheme}-${i}`} className="rounded-xl border border-rule bg-paper/70 p-3.5">
                      <dt className="text-xs font-bold text-[#641c32] dark:text-[#f4a4b8]">{sym.symbolOrTheme}</dt>
                      <dd className="mt-1 text-sm leading-relaxed text-ink">{sym.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {analysis.vocabulary && analysis.vocabulary.length > 0 && (
              <div className="rounded-2xl border border-rule bg-sheet p-5">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#202b43] dark:text-[#f3f0e8]" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold text-[#202b43] dark:text-[#f3f0e8]">
                    Poetic &amp; Story Vocabulary
                  </h3>
                </div>
                <dl className="mt-3.5 space-y-3">
                  {analysis.vocabulary.map((vocab, i) => (
                    <div key={`${vocab.word}-${i}`} className="rounded-xl border border-rule bg-paper/70 p-3.5">
                      <dt className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                        {vocab.word}
                      </dt>
                      <dd className="mt-1 text-sm leading-relaxed text-ink">
                        {vocab.contextMeaning}
                      </dd>
                      {vocab.toneEffect && (
                        <dd className="mt-1 text-xs text-[#641c32] dark:text-[#f4a4b8]">
                          Effect: {vocab.toneEffect}
                        </dd>
                      )}
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

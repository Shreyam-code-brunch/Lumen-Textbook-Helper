import { useRef, type RefObject } from 'react';
import {
  AlertCircle,
  Eraser,
  Loader2,
  WandSparkles,
  BookMarked,
  Languages,
  FileUp,
  Camera,
  Mic,
  Square,
  X,
} from 'lucide-react';
import { MAX_PARAGRAPH_CHARS } from '../lib/validation';
import { LANGUAGE_MAP, OUTPUT_LANGUAGES, OutputLanguage } from '../types/study';

interface InputWorkbenchProps {
  paragraph: string;
  language: OutputLanguage;
  validationError: string | null;
  apiError: string | null;
  isGenerating: boolean;
  isExtracting: 'pdf' | 'image' | 'audio' | null;
  isRecording: boolean;
  recordingSeconds: number;
  micLevels?: number[];
  canRetryVoice?: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onLanguageChange: (lang: OutputLanguage) => void;
  onParagraphChange: (text: string) => void;
  onLoadSample: () => void;
  onSelectDemoSample?: (sampleIndex: number) => void;
  onUploadPdf: (file: File) => void;
  onOpenCamera: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onRetryVoice?: () => void;
  onClear: () => void;
  onGenerate: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function InputWorkbench({
  paragraph,
  language,
  validationError,
  apiError,
  isGenerating,
  isExtracting,
  isRecording,
  recordingSeconds,
  micLevels,
  canRetryVoice = false,
  textareaRef,
  onLanguageChange,
  onParagraphChange,
  onLoadSample,
  onSelectDemoSample,
  onUploadPdf,
  onOpenCamera,
  onStartRecording,
  onStopRecording,
  onCancelRecording,
  onRetryVoice,
  onClear,
  onGenerate,
}: InputWorkbenchProps) {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const charCount = paragraph.length;
  const isOverLimit = charCount > MAX_PARAGRAPH_CHARS;
  const wordCount = paragraph.trim() ? paragraph.trim().split(/\s+/).length : 0;
  const isBusy = isGenerating || isExtracting !== null;
  const targetLangLabel = LANGUAGE_MAP[language].label;

  return (
    <section
      id="input-section"
      className="no-print mx-auto max-w-6xl scroll-mt-20 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_8px_28px_-16px_rgba(24,34,48,0.12)] sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
              Paste, Speak, Upload a PDF, or Snap a Photo
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Speak or paste in English, Hindi, or Bengali — we&apos;ll translate to your chosen
              output language and build a summary, rap, notes, and quiz.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadPdf(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={isRecording ? onStopRecording : onStartRecording}
              disabled={isBusy}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer ${
                isRecording
                  ? 'border-coral-err bg-coral-soft text-coral-err'
                  : 'border-rule bg-paper text-ink hover:border-cobalt/40 hover:bg-cobalt-soft/60 hover:text-cobalt'
              }`}
            >
              {isExtracting === 'audio' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Translating Voice...</span>
                </>
              ) : isRecording ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
                  <span>Stop ({formatDuration(recordingSeconds)})</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Voice Input</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              disabled={isBusy || isRecording}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-cobalt/40 hover:bg-cobalt-soft/60 hover:text-cobalt disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExtracting === 'pdf' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Reading PDF...</span>
                </>
              ) : (
                <>
                  <FileUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Upload PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCamera}
              disabled={isBusy || isRecording}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-cobalt/40 hover:bg-cobalt-soft/60 hover:text-cobalt disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExtracting === 'image' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Scanning Photo...</span>
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Camera</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onLoadSample}
              disabled={isBusy || isRecording}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-cobalt/40 hover:bg-cobalt-soft/60 hover:text-cobalt disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Load Sample</span>
            </button>
          </div>
        </div>

        {/* Live voice recording status bar with real-time waveform */}
        {isRecording && (
          <div
            role="status"
            aria-live="polite"
            className="animate-rise mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-coral-err/30 bg-coral-soft px-4 py-3 text-sm text-coral-err"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="flex h-7 items-center gap-[3px] rounded-lg bg-sheet/80 px-2 border border-coral-err/20 shrink-0"
              >
                {(micLevels && micLevels.length > 0
                  ? micLevels
                  : [0.35, 0.55, 0.85, 0.6, 0.9, 0.5, 0.35]
                ).map((lvl, idx) => (
                  <span
                    key={idx}
                    className="block w-[3px] rounded-full bg-coral-err transition-transform duration-100 ease-out"
                    style={{
                      height: '18px',
                      transform: `scaleY(${Math.max(0.2, Math.min(1, lvl)).toFixed(2)})`,
                      transformOrigin: 'center',
                    }}
                  />
                ))}
              </div>
              <span className="leading-snug">
                <strong>Recording</strong>{' '}
                <span className="font-mono text-xs tabular-nums">
                  ({formatDuration(recordingSeconds)})
                </span>{' '}
                — Speak in English, Hindi, or Bengali. Will fill the box in {targetLangLabel}.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onCancelRecording}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-coral-err/30 bg-sheet px-3 py-1 text-xs font-medium text-coral-err transition-colors hover:bg-red-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={onStopRecording}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-coral-err px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-red-700 cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Stop &amp; Translate</span>
              </button>
            </div>
          </div>
        )}

        {/* Output language selector */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule/80 pt-4">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
            <Languages className="h-4 w-4 text-cobalt shrink-0" aria-hidden="true" />
            <span>Output language</span>
          </div>

          <div
            role="group"
            aria-label="Output language"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-rule bg-paper p-1"
          >
            {OUTPUT_LANGUAGES.map((opt) => {
              const isSelected = opt.id === language;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onLanguageChange(opt.id)}
                  disabled={isBusy || isRecording}
                  aria-pressed={isSelected}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-sheet text-ink shadow-[0_1px_3px_rgba(24,34,48,0.12)]'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.id === 'en' ? opt.label : `${opt.nativeLabel} (${opt.label})`}
                </button>
              );
            })}
          </div>
        </div>

        {onSelectDemoSample && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-ink-muted whitespace-nowrap">
              Quick demo:
            </span>
            {[
              { index: 0, label: 'Biology · Photosynthesis' },
              { index: 2, label: 'Economics · Law of Demand' },
              { index: 3, label: 'History · 1857 Uprising' },
            ].map((demo) => (
              <button
                key={demo.index}
                type="button"
                onClick={() => onSelectDemoSample(demo.index)}
                disabled={isBusy || isRecording}
                className="inline-flex min-h-[28px] items-center rounded-lg border border-rule bg-paper px-2.5 py-1 text-[11px] font-medium text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:bg-[#f5ebd7]/70 dark:hover:bg-[#2b251b]/70 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {demo.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 relative">
          <label htmlFor="textbook-paragraph" className="sr-only">
            Textbook paragraph or study context input
          </label>
          <textarea
            ref={textareaRef}
            id="textbook-paragraph"
            rows={7}
            value={paragraph}
            onChange={(e) => onParagraphChange(e.target.value)}
            disabled={isBusy || isRecording}
            maxLength={MAX_PARAGRAPH_CHARS + 200}
            placeholder="Paste any textbook paragraph in English, Bengali, or Hindi — or click Voice Input, Upload PDF, or Camera above to fill this box automatically."
            className={`w-full resize-y rounded-xl border bg-paper px-4 py-3.5 text-[15px] leading-relaxed text-ink placeholder:text-slate-400 transition-colors focus:bg-sheet disabled:opacity-60 ${
              validationError || isOverLimit
                ? 'border-coral-err/60'
                : 'border-rule focus:border-cobalt'
            }`}
          />
          {isExtracting && (
            <div className="mt-2 flex items-center gap-2 text-xs font-medium text-cobalt">
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>
                {isExtracting === 'pdf'
                  ? 'Extracting textbook text from your PDF...'
                  : isExtracting === 'image'
                    ? 'Reading text from your photo...'
                    : `Transcribing and translating voice input into ${targetLangLabel}...`}
              </span>
            </div>
          )}
        </div>

        {(validationError || apiError) && (
          <div
            role="alert"
            className="animate-rise mt-3 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-coral-err/25 bg-coral-soft px-4 py-3 text-sm text-coral-err"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-semibold">
                  {validationError ? 'Check your paragraph: ' : 'Action failed: '}
                </span>
                <span>{validationError || apiError}</span>
              </div>
            </div>
            {canRetryVoice && onRetryVoice && !validationError && !isBusy && !isRecording && (
              <button
                type="button"
                onClick={onRetryVoice}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-coral-err/35 bg-sheet px-3 py-1 text-xs font-semibold text-coral-err transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry Transcription</span>
              </button>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-ink-muted tabular-nums">
            <span className={isOverLimit ? 'font-semibold text-coral-err' : ''}>
              {charCount.toLocaleString()} / {MAX_PARAGRAPH_CHARS.toLocaleString()} chars
            </span>
            <span aria-hidden="true">·</span>
            <span>{wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span className="font-sans">Subject auto-detected</span>
            {paragraph.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onClear}
                  disabled={isBusy || isRecording}
                  className="inline-flex items-center gap-1 font-sans text-xs font-medium text-ink-muted hover:text-coral-err disabled:opacity-50 cursor-pointer"
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear text</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onGenerate}
            disabled={isBusy || isRecording}
            className="btn-glow inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-cobalt px-6 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-cobalt-hover hover:-translate-y-[1px] active:scale-[0.985] disabled:opacity-70 disabled:hover:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Classifying &amp; Creating...</span>
              </>
            ) : (
              <>
                <WandSparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Generate Learning Materials</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

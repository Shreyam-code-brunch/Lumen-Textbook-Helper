import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  X,
  Upload,
  AlertCircle,
  RefreshCw,
  Trash2,
  Loader2,
  Crop,
  SlidersHorizontal,
  CheckCircle2,
  ScanText,
} from 'lucide-react';
import { SmartScanResult } from '../types/study';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string, mimeType: string) => void;
  onSmartExtracted?: (result: SmartScanResult) => void;
}

interface QueuedPage {
  id: string;
  dataUrl: string;
  mimeType: string;
  enhanced: boolean;
  cropped: boolean;
}

type ModalStep = 'capture' | 'review';

function enhanceImageDataUrl(
  rawUrl: string,
  enhanceContrast: boolean,
  centerCrop: boolean
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sx = centerCrop ? Math.round(img.width * 0.08) : 0;
      const sy = centerCrop ? Math.round(img.height * 0.08) : 0;
      const sw = centerCrop ? Math.round(img.width * 0.84) : img.width;
      const sh = centerCrop ? Math.round(img.height * 0.84) : img.height;

      const maxEdge = 1500;
      const scale = Math.max(sw, sh) > maxEdge ? maxEdge / Math.max(sw, sh) : 1;
      const dw = Math.max(1, Math.round(sw * scale));
      const dh = Math.max(1, Math.round(sh * scale));

      const canvas = document.createElement('canvas');
      canvas.width = dw;
      canvas.height = dh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUrl);
        return;
      }

      if (enhanceContrast) {
        ctx.filter = 'contrast(1.22) brightness(1.06) saturate(0.85)';
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

export function CameraModal({
  isOpen,
  onClose,
  onCapture,
  onSmartExtracted,
}: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);
  const cancelledRef = useRef(false);

  const [step, setStep] = useState<ModalStep>('capture');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [pages, setPages] = useState<QueuedPage[]>([]);
  const [enhanceOn, setEnhanceOn] = useState(true);
  const [cropOn, setCropOn] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<SmartScanResult | null>(null);
  const [editedText, setEditedText] = useState('');

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async () => {
    stopStream();
    setCameraError(null);
    setIsStarting(true);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera is unavailable in this browser. Upload one or more photos instead.');
      setIsStarting(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (cancelledRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      if (cancelledRef.current) return;
      const errName = err instanceof Error ? err.name : '';
      let msg =
        'Camera permission was denied or no camera was detected. Allow camera access or upload photos from your device.';
      if (errName === 'SecurityError') {
        msg = 'Camera access is blocked in this embedded browser. Upload photos from your device or open in Chrome/Safari.';
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        msg = 'Camera is currently in use by another app. Close it and retry, or upload a photo instead.';
      }
      setCameraError(msg);
    } finally {
      if (!cancelledRef.current) setIsStarting(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      cancelledRef.current = true;
      stopStream();
      setCameraError(null);
      setIsStarting(false);
      setStep('capture');
      setPages([]);
      setScanError(null);
      setReviewResult(null);
      setEditedText('');
      return;
    }

    cancelledRef.current = false;
    void startCamera();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelledRef.current = true;
      window.removeEventListener('keydown', onKeyDown);
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCapturePage = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    if (pages.length >= 5) {
      setScanError('You can scan up to 5 pages per batch.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
    const rawUrl = canvas.toDataURL('image/jpeg', 0.88);
    const processed = await enhanceImageDataUrl(rawUrl, enhanceOn, cropOn);
    setPages((prev) => [
      ...prev,
      {
        id: `pg-${Date.now()}-${prev.length + 1}`,
        dataUrl: processed,
        mimeType: 'image/jpeg',
        enhanced: enhanceOn,
        cropped: cropOn,
      },
    ]);
    setScanError(null);
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = Math.max(0, 5 - pages.length);
    const selected = Array.from(fileList).slice(0, remaining);
    if (selected.length === 0) {
      setScanError('Maximum 5 pages per scan batch.');
      return;
    }

    for (const file of selected) {
      try {
        const rawUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string' ? resolve(reader.result) : reject();
          reader.onerror = () => reject();
          reader.readAsDataURL(file);
        });
        const processed = await enhanceImageDataUrl(rawUrl, enhanceOn, cropOn);
        setPages((prev) => [
          ...prev,
          {
            id: `pg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            dataUrl: processed,
            mimeType: 'image/jpeg',
            enhanced: enhanceOn,
            cropped: cropOn,
          },
        ]);
      } catch {
        setCameraError('Could not read one of the selected image files.');
      }
    }
    setScanError(null);
  };

  const handleRunSmartScan = async () => {
    if (pages.length === 0) return;
    if (!onSmartExtracted) {
      const first = pages[0];
      stopStream();
      onCapture(first.dataUrl, first.mimeType);
      return;
    }

    setIsScanning(true);
    setScanError(null);

    try {
      const response = await fetchWithBackoff('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'smart',
          pages: pages.map((p) => ({ mimeType: p.mimeType, dataBase64: p.dataUrl })),
        }),
      });
      const payload = await parseJsonSafe<SmartScanResult>(response);
      if (!response.ok || !payload.text) {
        throw new Error(payload?.error || 'Could not extract readable text from scanned page(s).');
      }

      const result: SmartScanResult = {
        text: payload.text,
        equations: payload.equations || [],
        diagrams: payload.diagrams || [],
        hasHandwriting: Boolean(payload.hasHandwriting),
        pageCount: payload.pageCount || pages.length,
      };
      stopStream();
      setReviewResult(result);
      setEditedText(result.text);
      setStep('review');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Smart scan failed. Please retry.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirmReview = () => {
    if (!reviewResult || !editedText.trim()) return;
    onSmartExtracted?.({
      ...reviewResult,
      text: editedText.trim(),
    });
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Smart textbook camera scanner"
    >
      <div
        className="backdrop-fade fixed inset-0 bg-[#202b43]/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="modal-pop relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#d4af61]/45 bg-sheet shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rule bg-[#202b43] px-5 py-3.5 text-[#f5ebd7]">
          <div>
            <h3 className="font-display text-lg font-bold text-[#f5ebd7]">
              {step === 'capture' ? 'Smart Camera Scanner' : 'Review & Edit Extracted Text'}
            </h3>
            <p className="text-xs text-[#f5ebd7]/75">
              {step === 'capture'
                ? 'Printed & handwritten OCR, math equations, diagrams & multi-page capture'
                : `Scanned ${reviewResult?.pageCount || pages.length} page(s) — verify before sending to workspace`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#f5ebd7]/25 text-[#f5ebd7] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {step === 'capture' ? (
          <div className="flex-1 overflow-y-auto">
            <div className="relative aspect-[16/10] w-full bg-slate-950">
              {cameraError ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                  <AlertCircle className="h-8 w-8 text-[#d4af61]" aria-hidden="true" />
                  <p className="max-w-sm text-sm leading-relaxed text-slate-200">{cameraError}</p>
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/25 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry Camera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fallbackInputRef.current?.click()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#d4af61] px-3.5 py-1.5 text-xs font-bold text-[#202b43] hover:bg-[#e1c074] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload Photos</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`h-full w-full object-cover transition-[filter] duration-200 ${
                      enhanceOn ? 'contrast-[1.18] brightness-[1.04]' : ''
                    }`}
                  />
                  {isStarting && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 text-xs font-medium text-white">
                      Starting camera...
                    </div>
                  )}
                  <div
                    className={`pointer-events-none absolute rounded-xl border border-[#d4af61]/65 transition-all duration-200 ${
                      cropOn ? 'inset-10 sm:inset-14' : 'inset-4 sm:inset-6'
                    }`}
                  />
                </>
              )}
            </div>

            {/* Enhancement & Crop toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-[#f5ebd7]/45 dark:bg-[#231f17]/45 px-5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEnhanceOn((prev) => !prev)}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    enhanceOn
                      ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                      : 'border-rule bg-sheet text-ink-muted hover:text-ink'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clarity Boost</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCropOn((prev) => !prev)}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    cropOn
                      ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                      : 'border-rule bg-sheet text-ink-muted hover:text-ink'
                  }`}
                >
                  <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Center Crop</span>
                </button>
              </div>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {pages.length} / 5 pages queued
              </span>
            </div>

            {/* Multi-page thumbnail queue */}
            {pages.length > 0 && (
              <div className="px-5 py-3 bg-paper border-b border-rule">
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {pages.map((pg, idx) => (
                    <div
                      key={pg.id}
                      className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-rule bg-sheet"
                    >
                      <img
                        src={pg.dataUrl}
                        alt={`Scanned page ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-1 bottom-1 rounded bg-[#202b43]/85 px-1 text-[10px] font-mono text-[#f5ebd7]">
                        P{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPages((prev) => prev.filter((item) => item.id !== pg.id))}
                        aria-label={`Remove page ${idx + 1}`}
                        className="absolute right-0.5 top-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-coral-err text-white cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {scanError && (
              <div className="mx-5 mt-3 rounded-lg border border-coral-err/30 bg-coral-soft px-3 py-2 text-xs text-coral-err">
                {scanError}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {reviewResult?.hasHandwriting && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                <CheckCircle2 className="h-4 w-4 text-emerald-ok" aria-hidden="true" />
                Handwritten notes detected &amp; transcribed — please proofread any names or symbols.
              </p>
            )}

            <div>
              <label htmlFor="scanner-review-text" className="text-xs font-semibold text-ink-muted">
                Extracted Text (editable)
              </label>
              <textarea
                id="scanner-review-text"
                rows={7}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-rule bg-paper p-3.5 text-sm leading-relaxed text-ink focus:border-[#641c32] focus:bg-sheet focus:outline-none"
              />
            </div>

            {reviewResult && reviewResult.equations.length > 0 && (
              <div className="rounded-xl border border-[#d4af61]/45 bg-[#f8efd6]/55 dark:bg-[#272013]/55 p-3.5">
                <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Detected Equations</p>
                <ul className="mt-1.5 flex flex-wrap gap-2 font-mono text-xs text-[#202b43] dark:text-[#f3f0e8]">
                  {reviewResult.equations.map((eq, idx) => (
                    <li key={idx} className="rounded border border-rule bg-sheet px-2 py-1">
                      {eq}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {reviewResult && reviewResult.diagrams.length > 0 && (
              <div className="rounded-xl border border-rule bg-[#eef1f7]/70 dark:bg-[#1a2232]/70 p-3.5">
                <p className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">Detected Diagrams</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#202b43]/85 dark:text-[#eef0f6]">
                  {reviewResult.diagrams.map((d, idx) => (
                    <li key={idx}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <input
          ref={fallbackInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleUploadFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule bg-paper px-5 py-3.5">
          {step === 'capture' ? (
            <>
              <button
                type="button"
                onClick={() => fallbackInputRef.current?.click()}
                disabled={isScanning || pages.length >= 5}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3.5 py-2 text-xs font-medium text-ink hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Photo(s)</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {!cameraError && (
                  <button
                    type="button"
                    onClick={() => void handleCapturePage()}
                    disabled={isStarting || isScanning || pages.length >= 5}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#202b43]/25 bg-sheet px-3.5 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:bg-[#eef1f7] disabled:opacity-50 cursor-pointer"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Capture Page</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleRunSmartScan()}
                  disabled={pages.length === 0 || isScanning}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-50 cursor-pointer"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Extracting {pages.length} Page(s)...</span>
                    </>
                  ) : (
                    <>
                      <ScanText className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                      <span>Extract Text ({pages.length})</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep('capture');
                  void startCamera();
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-rule bg-sheet px-3.5 py-2 text-xs font-medium text-ink hover:bg-slate-50 cursor-pointer"
              >
                Back to Camera
              </button>
              <button
                type="button"
                onClick={handleConfirmReview}
                disabled={!editedText.trim()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#641c32] px-5 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4 text-[#d4af61]" aria-hidden="true" />
                <span>Use Extracted Text</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

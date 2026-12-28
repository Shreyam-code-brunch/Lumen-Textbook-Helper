import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FileUp,
  ImagePlus,
  Loader2,
  Mic,
  Square,
} from 'lucide-react';
import { OutputLanguage } from '../types/study';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import { CameraModal } from './CameraModal';

interface MediaInputToolbarProps {
  language: OutputLanguage;
  disabled?: boolean;
  maxChars?: number;
  onTextExtracted: (text: string, source: 'voice' | 'pdf' | 'image') => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

export function MediaInputToolbar({
  language,
  disabled = false,
  maxChars = 4500,
  onTextExtracted,
  onNotify,
}: MediaInputToolbarProps) {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isExtracting, setIsExtracting] = useState<'voice' | 'pdf' | 'image' | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const cleanupStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupStream();
    };
  }, [cleanupStream]);

  const extractMedia = useCallback(
    async (kind: 'pdf' | 'image', mimeType: string, dataUrl: string) => {
      setIsExtracting(kind);
      try {
        const response = await fetchWithBackoff('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind,
            mimeType,
            dataBase64: dataUrl,
            maxChars,
            focus: 'literature',
          }),
        });
        const payload = await parseJsonSafe<{ text?: string; error?: string }>(response);
        if (!response.ok || !payload.text) {
          throw new Error(
            payload.error ||
              (kind === 'pdf'
                ? 'Could not extract readable text from that PDF.'
                : 'Could not read clear text from that photo.')
          );
        }
        onTextExtracted(payload.text, kind);
        onNotify?.(
          'ok',
          kind === 'pdf'
            ? 'PDF text extracted into the box.'
            : 'Photo text extracted into the box.'
        );
      } catch (err) {
        onNotify?.('error', err instanceof Error ? err.message : 'Extraction failed.');
      } finally {
        setIsExtracting(null);
      }
    },
    [maxChars, onNotify, onTextExtracted]
  );

  const handlePdfSelected = (file: File | null) => {
    if (!file) return;
    if (file.size > 9.5 * 1024 * 1024) {
      onNotify?.('error', 'Please choose a PDF smaller than 9.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void extractMedia('pdf', 'application/pdf', reader.result);
      }
    };
    reader.onerror = () => onNotify?.('error', 'Could not read the selected PDF file.');
    reader.readAsDataURL(file);
  };

  const handlePhotoSelected = (file: File | null) => {
    if (!file) return;
    if (file.size > 9.5 * 1024 * 1024) {
      onNotify?.('error', 'Please choose an image smaller than 9.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void extractMedia('image', file.type || 'image/jpeg', reader.result);
      }
    };
    reader.onerror = () => onNotify?.('error', 'Could not read the selected photo.');
    reader.readAsDataURL(file);
  };

  const transcribeBlob = useCallback(
    async (blob: Blob, mimeType: string) => {
      setIsExtracting('voice');
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Could not encode audio recording.'));
          reader.onerror = () => reject(new Error('Could not read audio recording.'));
          reader.readAsDataURL(blob);
        });
        const response = await fetchWithBackoff('/api/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mimeType,
            dataBase64: dataUrl,
            targetLanguage: language,
            preserveOriginal: true,
            maxChars,
          }),
        });
        const payload = await parseJsonSafe<{
          text?: string;
          originalText?: string;
          error?: string;
        }>(response);
        const text = (payload.originalText || payload.text || '').trim();
        if (!response.ok || !text) {
          throw new Error(payload.error || 'Could not transcribe voice input.');
        }
        onTextExtracted(text, 'voice');
        onNotify?.('ok', 'Voice transcribed into the box.');
      } catch (err) {
        onNotify?.('error', err instanceof Error ? err.message : 'Voice transcription failed.');
      } finally {
        setIsExtracting(null);
      }
    },
    [language, maxChars, onNotify, onTextExtracted]
  );

  const handleToggleVoice = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onNotify?.('error', 'Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(
        (m) => MediaRecorder.isTypeSupported(m)
      );
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        cleanupStream();
        if (blob.size < 400) {
          onNotify?.('error', 'Recording was too short. Please speak for at least a second.');
          return;
        }
        void transcribeBlob(blob, mime);
      };

      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      cleanupStream();
      onNotify?.('error', 'Microphone permission denied. Please allow mic access to use voice.');
    }
  };

  const busy = disabled || isExtracting !== null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            handlePdfSelected(e.target.files?.[0] || null);
            e.target.value = '';
          }}
        />
        <input
          ref={photoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            handlePhotoSelected(e.target.files?.[0] || null);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={() => void handleToggleVoice()}
          disabled={disabled || (isExtracting !== null && !isRecording)}
          aria-label={isRecording ? 'Stop voice recording' : 'Record voice input'}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
            isRecording
              ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
              : 'border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8]'
          }`}
        >
          {isExtracting === 'voice' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : isRecording ? (
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
          ) : (
            <Mic className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          )}
          <span className="tabular-nums">
            {isExtracting === 'voice'
              ? 'Transcribing…'
              : isRecording
                ? `Stop (${recordSeconds}s)`
                : 'Voice'}
          </span>
        </button>

        <button
          type="button"
          disabled={busy || isRecording}
          onClick={() => setCameraOpen(true)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {isExtracting === 'image' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Camera className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          )}
          <span>{isExtracting === 'image' ? 'Reading…' : 'Camera'}</span>
        </button>

        <button
          type="button"
          disabled={busy || isRecording}
          onClick={() => photoInputRef.current?.click()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <ImagePlus className="h-3.5 w-3.5 text-[#202b43] dark:text-[#f3f0e8]" aria-hidden="true" />
          <span>Photo</span>
        </button>

        <button
          type="button"
          disabled={busy || isRecording}
          onClick={() => pdfInputRef.current?.click()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] transition-colors hover:border-[#d4af61] hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {isExtracting === 'pdf' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileUp className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          )}
          <span>{isExtracting === 'pdf' ? 'Extracting PDF…' : 'Upload PDF'}</span>
        </button>
      </div>

      <CameraModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl, mimeType) => {
          setCameraOpen(false);
          void extractMedia('image', mimeType, dataUrl);
        }}
        onSmartExtracted={(res) => {
          setCameraOpen(false);
          if (res.text) {
            onTextExtracted(res.text.slice(0, maxChars), 'image');
            onNotify?.('ok', `Extracted ${res.pageCount} scanned page(s).`);
          }
        }}
      />
    </>
  );
}

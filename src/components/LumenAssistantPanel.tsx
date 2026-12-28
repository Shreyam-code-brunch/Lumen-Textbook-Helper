import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ClipboardCheck,
  Compass,
  Copy,
  Eraser,
  FileText,
  Globe,
  HelpCircle,
  History,
  Layers,
  Lightbulb,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Mic,
  RefreshCw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AssistantMessage,
  AssistantMode,
  AssistantSession,
  LANGUAGE_MAP,
  OUTPUT_LANGUAGES,
  OutputLanguage,
  StudySet,
} from '../types/study';
import { formatSubjectLabel } from '../data/samples';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import { MarkdownMath } from './MarkdownMath';

export interface PendingAssistantLaunch {
  id: number;
  text?: string;
  docId?: string;
  mode?: AssistantMode;
  autoSend?: boolean;
}

interface LumenAssistantPanelProps {
  variant: 'page' | 'drawer';
  session: AssistantSession;
  sessions: AssistantSession[];
  savedSets: StudySet[];
  activeSet: StudySet | null;
  draftParagraph?: string;
  pendingLaunch?: PendingAssistantLaunch | null;
  onConsumePendingLaunch?: () => void;
  onUpdateSession: (updater: (prev: AssistantSession) => AssistantSession) => void;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onClearChat: () => void;
  onOpenFlashcards: (set: StudySet) => void;
  onOpenLibrary: () => void;
  onGoToStudio: () => void;
  onNotify: (kind: 'ok' | 'error', message: string) => void;
  onClose?: () => void;
  onExpand?: () => void;
}

/**
 * Distinctive chat bubble with a golden sparkle icon for navigation bars.
 */
export function AskLumenChatIcon({
  className = 'h-4 w-4',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12.2" cy="10.8" r="5.2" fill="#e8bf5a" fillOpacity="0.22" />
      <path
        d="M19.5 11.4C19.5 15.1 16.14 18.1 12 18.1C10.92 18.1 9.9 17.9 8.97 17.54L4.75 19.25L5.85 15.55C4.99 14.37 4.5 12.94 4.5 11.4C4.5 7.7 7.86 4.7 12 4.7C16.14 4.7 19.5 7.7 19.5 11.4Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.15 7.45L12.95 10.05L15.55 10.85L12.95 11.65L12.15 14.25L11.35 11.65L8.75 10.85L11.35 10.05L12.15 7.45Z"
        fill="#f0c85b"
        stroke="#c99b32"
        strokeWidth="0.35"
        strokeLinejoin="round"
        className="lumen-nav-sparkle-glow"
      />
      <circle cx="15.8" cy="8.1" r="0.95" fill="#fae596" className="lumen-sparkle-twinkle" />
    </svg>
  );
}

/**
 * Custom geometric emblem for Ask Lumen:
 * an open textbook cradling a warm rising lumen beam inside a speech silhouette.
 */
export function AskLumenMark({
  className = 'h-5 w-5',
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle rising beam / lumen star */}
      <path
        d="M14 3.5L15.45 7.45L19.4 8.9L15.45 10.35L14 14.3L12.55 10.35L8.6 8.9L12.55 7.45L14 3.5Z"
        fill="currentColor"
        className={animated ? 'lumen-sparkle-twinkle' : undefined}
      />
      {animated && (
        <>
          <path
            d="M21.4 3.2L22 4.8L23.6 5.4L22 6L21.4 7.6L20.8 6L19.2 5.4L20.8 4.8L21.4 3.2Z"
            fill="#f2dc9b"
            className="lumen-sparkle-twinkle"
            style={{ animationDelay: '700ms' }}
          />
          <circle
            cx="6.8"
            cy="6.2"
            r="1.1"
            fill="#e8cd8b"
            className="lumen-sparkle-twinkle"
            style={{ animationDelay: '1350ms' }}
          />
        </>
      )}
      {/* Open book wings forming a welcoming chat base */}
      <path
        d="M4.25 14.5C4.25 13.4 5.15 12.65 6.2 12.88C8.9 13.46 11.45 14.72 13.25 16.55C13.66 16.97 14.34 16.97 14.75 16.55C16.55 14.72 19.1 13.46 21.8 12.88C22.85 12.65 23.75 13.4 23.75 14.5V19.65C23.75 20.5 23.16 21.22 22.33 21.4C19.52 22 16.76 23.08 14.66 24.48C14.26 24.75 13.74 24.75 13.34 24.48C11.24 23.08 8.48 22 5.67 21.4C4.84 21.22 4.25 20.5 4.25 19.65V14.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path
        d="M14 17V24.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const WELCOME_CARD_ICONS = {
  explain: Lightbulb,
  doubt: HelpCircle,
  example: Compass,
  test: ClipboardCheck,
};

type WelcomeCard = {
  title: string;
  subtitle: string;
  prompt: string;
  icon: keyof typeof WELCOME_CARD_ICONS;
};

const WELCOME_CARDS: Record<OutputLanguage, WelcomeCard[]> = {
  en: [
    {
      title: 'Explain a concept',
      subtitle: 'Break down a chapter or idea simply',
      prompt: 'Explain a concept from this topic simply, step by step.',
      icon: 'explain',
    },
    {
      title: 'Clear a doubt',
      subtitle: 'Sort out confusing terms or formulas',
      prompt: 'Help me clear a doubt and point out common mistakes on this topic.',
      icon: 'doubt',
    },
    {
      title: 'Give an example',
      subtitle: 'See a worked real-world application',
      prompt: 'Give a clear worked example to help me understand this topic.',
      icon: 'example',
    },
    {
      title: 'Test my understanding',
      subtitle: 'Try quick questions with feedback',
      prompt: 'Test my understanding with a short set of practice questions.',
      icon: 'test',
    },
  ],
  bn: [
    {
      title: 'একটি ধারণা বোঝাও',
      subtitle: 'অধ্যায় বা বিষয়টি ধাপে ধাপে সহজ করো',
      prompt: 'এই বিষয়ের একটি মূল ধারণা ধাপে ধাপে সহজভাবে বোঝাও।',
      icon: 'explain',
    },
    {
      title: 'সন্দেহ দূর করো',
      subtitle: 'কঠিন পরিভাষা বা সূত্র পরিষ্কার করো',
      prompt: 'এই বিষয়ে আমার সন্দেহ দূর করো এবং সাধারণ ভুলগুলো দেখাও।',
      icon: 'doubt',
    },
    {
      title: 'একটি উদাহরণ দাও',
      subtitle: 'বাস্তব জীবনের সমাধানসহ উদাহরণ দেখো',
      prompt: 'এই বিষয়টি বোঝার জন্য একটি স্পষ্ট সমাধানসহ উদাহরণ দাও।',
      icon: 'example',
    },
    {
      title: 'আমার বোঝাপড়া যাচাই করো',
      subtitle: 'সংক্ষিপ্ত প্রশ্ন দিয়ে নিজেকে পরীক্ষা করো',
      prompt: 'কয়েকটি অনুশীলন প্রশ্ন দিয়ে আমার বোঝাপড়া যাচাই করো।',
      icon: 'test',
    },
  ],
  hi: [
    {
      title: 'अवधारणा समझाएँ',
      subtitle: 'किसी अध्याय या विषय को सरल बनाएँ',
      prompt: 'इस विषय की एक मुख्य अवधारणा को चरण-दर-चरण सरल भाषा में समझाएँ।',
      icon: 'explain',
    },
    {
      title: 'शंका दूर करें',
      subtitle: 'कठिन शब्दों या सूत्रों को स्पष्ट करें',
      prompt: 'इस विषय से जुड़ी मेरी शंका दूर करें और सामान्य गलतियाँ बताएँ।',
      icon: 'doubt',
    },
    {
      title: 'एक उदाहरण दें',
      subtitle: 'हल किया हुआ व्यावहारिक उदाहरण देखें',
      prompt: 'इस विषय को समझने के लिए एक स्पष्ट हल किया हुआ उदाहरण दें।',
      icon: 'example',
    },
    {
      title: 'मेरी समझ जाँचें',
      subtitle: 'छोटे प्रश्नों से अभ्यास करें',
      prompt: 'कुछ अभ्यास प्रश्नों के माध्यम से मेरी समझ की जाँच करें।',
      icon: 'test',
    },
  ],
};

const SUGGESTED_QUESTIONS: Record<OutputLanguage, string[]> = {
  en: [
    'Explain this chapter simply.',
    'Summarize this topic.',
    'Give me a practice quiz.',
    'Explain this formula.',
    'Test my understanding.',
  ],
  bn: [
    'এই অধ্যায়টি সহজভাবে বোঝাও।',
    'এই বিষয়টি সংক্ষেপে সারাংশ করো।',
    'আমাকে একটি অনুশীলন কুইজ দাও।',
    'এই সূত্রটি ব্যাখ্যা করো।',
    'আমার বোঝাপড়া যাচাই করো।',
  ],
  hi: [
    'इस अध्याय को सरल भाषा में समझाएँ।',
    'इस विषय का सारांश दें।',
    'मुझे एक अभ्यास क्विज़ दें।',
    'इस सूत्र को समझाएँ।',
    'मेरी समझ की परीक्षा लें।',
  ],
};

function buildSessionTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New Study Chat';
  return clean.length > 42 ? `${clean.slice(0, 42).trim()}...` : clean;
}

export function LumenAssistantPanel({
  variant,
  session,
  sessions,
  savedSets,
  activeSet,
  draftParagraph = '',
  pendingLaunch,
  onConsumePendingLaunch,
  onUpdateSession,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onClearChat,
  onOpenFlashcards,
  onOpenLibrary,
  onGoToStudio,
  onNotify,
  onClose,
  onExpand,
}: LumenAssistantPanelProps) {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const sendBusyRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Resolve documents available to send to /api/assistant
  const primarySet = useMemo(() => {
    if (session.selectedDocId === 'active') {
      return activeSet || savedSets[0] || null;
    }
    if (session.selectedDocId === 'all') {
      return activeSet || savedSets[0] || null;
    }
    return savedSets.find((s) => s.id === session.selectedDocId) || activeSet || savedSets[0] || null;
  }, [session.selectedDocId, activeSet, savedSets]);

  const resolvedDocuments = useMemo(() => {
    if (session.selectedDocId === 'all' && savedSets.length > 0) {
      return savedSets.slice(0, 5).map((s) => ({
        id: s.id,
        subject: s.subject,
        topic: s.topic,
        chapter: s.chapter,
        pageLabels: s.pageLabels,
        sourceText: s.sourceText,
        summary: s.summary,
        flashcardCount: s.flashcards?.length || 0,
      }));
    }
    if (primarySet) {
      return [
        {
          id: primarySet.id,
          subject: primarySet.subject,
          topic: primarySet.topic,
          chapter: primarySet.chapter,
          pageLabels: primarySet.pageLabels,
          sourceText: primarySet.sourceText,
          summary: primarySet.summary,
          flashcardCount: primarySet.flashcards?.length || 0,
        },
      ];
    }
    if (draftParagraph.trim().length >= 20) {
      return [
        {
          id: 'studio-draft',
          subject: 'Studio Draft',
          topic: 'Current Pasted Excerpt',
          sourceText: draftParagraph.trim(),
        },
      ];
    }
    return [];
  }, [session.selectedDocId, savedSets, primarySet, draftParagraph]);

  const hasDocuments = resolvedDocuments.length > 0;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [session.messages.length, isSending, chatError]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      recorderRef.current = null;
    };
  }, []);

  const sendMessage = useCallback(
    async (rawText: string, override?: { mode?: AssistantMode; docId?: string; retryExisting?: boolean }) => {
      const text = rawText.trim();
      if (!text || sendBusyRef.current) return;

      const activeMode = override?.mode ?? session.mode;
      const activeDocId = override?.docId ?? session.selectedDocId;
      const targetLang = session.language;

      const docsForRequest =
        activeDocId === 'all' && savedSets.length > 0
          ? savedSets.slice(0, 5).map((s) => ({
              id: s.id,
              subject: s.subject,
              topic: s.topic,
              chapter: s.chapter,
              pageLabels: s.pageLabels,
              sourceText: s.sourceText,
              summary: s.summary,
            }))
          : (() => {
              const targetSet =
                activeDocId === 'active'
                  ? activeSet || savedSets[0] || null
                  : savedSets.find((s) => s.id === activeDocId) || activeSet || savedSets[0] || null;
              if (targetSet) {
                return [
                  {
                    id: targetSet.id,
                    subject: targetSet.subject,
                    topic: targetSet.topic,
                    chapter: targetSet.chapter,
                    pageLabels: targetSet.pageLabels,
                    sourceText: targetSet.sourceText,
                    summary: targetSet.summary,
                  },
                ];
              }
              if (draftParagraph.trim().length >= 20) {
                return [
                  {
                    id: 'studio-draft',
                    subject: 'Studio Draft',
                    topic: 'Current Pasted Excerpt',
                    sourceText: draftParagraph.trim(),
                  },
                ];
              }
              return [];
            })();

      if (activeMode === 'textbook' && docsForRequest.length === 0) {
        const msg =
          'No textbook document is loaded yet. Upload a PDF or scan a page first, or switch to General Mode.';
        setChatError(msg);
        onNotify('error', msg);
        return;
      }

      sendBusyRef.current = true;
      setIsSending(true);
      setChatError(null);
      setLastFailedMessage(null);
      if (!override?.retryExisting) {
        setInput('');
      }

      const historySnapshot = session.messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      if (!override?.retryExisting) {
        const userMsg: AssistantMessage = {
          id: `au-${Date.now()}`,
          role: 'user',
          content: text,
          mode: activeMode,
          language: targetLang,
          createdAt: new Date().toISOString(),
        };
        onUpdateSession((prev) => ({
          ...prev,
          title: prev.messages.length === 0 ? buildSessionTitle(text) : prev.title,
          messages: [...prev.messages, userMsg],
          updatedAt: new Date().toISOString(),
        }));
      }

      try {
        const response = await fetchWithBackoff('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            mode: activeMode,
            language: targetLang,
            documents: docsForRequest,
            history: historySnapshot,
          }),
        });

        const payload = await parseJsonSafe<{
          answerMarkdown?: string;
          pageReferences?: string[];
          groundedInDocument?: boolean;
          suggestedFollowUps?: string[];
        }>(response);

        if (!response.ok || !payload.answerMarkdown) {
          throw new Error(payload?.error || 'Ask Lumen could not reply right now.');
        }

        const assistantMsg: AssistantMessage = {
          id: `aa-${Date.now()}`,
          role: 'assistant',
          content: payload.answerMarkdown,
          mode: activeMode,
          language: targetLang,
          pageReferences: payload.pageReferences || [],
          groundedInDocument: payload.groundedInDocument ?? activeMode === 'textbook',
          suggestedFollowUps: payload.suggestedFollowUps || [],
          createdAt: new Date().toISOString(),
        };

        onUpdateSession((prev) => ({
          ...prev,
          messages: [...prev.messages, assistantMsg],
          updatedAt: new Date().toISOString(),
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Ask Lumen.';
        setChatError(msg);
        setLastFailedMessage(text);
      } finally {
        sendBusyRef.current = false;
        setIsSending(false);
      }
    },
    [session, savedSets, activeSet, draftParagraph, onUpdateSession, onNotify]
  );

  // Consume external launches from Flashcards, Library, or quick prompts
  useEffect(() => {
    if (!pendingLaunch) return;
    if (pendingLaunch.mode || pendingLaunch.docId) {
      onUpdateSession((prev) => ({
        ...prev,
        mode: pendingLaunch.mode ?? prev.mode,
        selectedDocId: pendingLaunch.docId ?? prev.selectedDocId,
      }));
    }
    if (pendingLaunch.text) {
      if (pendingLaunch.autoSend) {
        void sendMessage(pendingLaunch.text, {
          mode: pendingLaunch.mode,
          docId: pendingLaunch.docId,
        });
      } else {
        setInput(pendingLaunch.text);
        window.setTimeout(() => inputRef.current?.focus(), 80);
      }
    }
    onConsumePendingLaunch?.();
  }, [pendingLaunch, onConsumePendingLaunch, onUpdateSession, sendMessage]);

  const handleCopyAnswer = useCallback(
    async (msgId: string, content: string) => {
      try {
        await navigator.clipboard.writeText(content);
        setCopiedMsgId(msgId);
        onNotify('ok', 'Copied answer to clipboard.');
        window.setTimeout(() => {
          setCopiedMsgId((prev) => (prev === msgId ? null : prev));
        }, 1800);
      } catch {
        onNotify('error', 'Could not copy answer.');
      }
    },
    [onNotify]
  );

  const handleToggleVoice = useCallback(async () => {
    if (isRecording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('error', 'Microphone voice input is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const candidate = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) =>
        MediaRecorder.isTypeSupported?.(t)
      );
      const rec = candidate ? new MediaRecorder(stream, { mimeType: candidate }) : new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        const baseMime = (rec.mimeType || candidate || 'audio/webm').split(';')[0].trim().toLowerCase();
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setIsRecording(false);

        const blob = new Blob(chunksRef.current, { type: baseMime });
        if (blob.size < 400) return;
        setIsTranscribing(true);
        try {
          const dataBase64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject());
            reader.onerror = () => reject();
            reader.readAsDataURL(blob);
          });
          const res = await fetchWithBackoff('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mimeType: baseMime,
              dataBase64,
              targetLanguage: session.language,
            }),
          });
          const payload = await parseJsonSafe<{ text?: string }>(res);
          if (!res.ok || !payload.text) {
            throw new Error(payload?.error || 'Could not transcribe voice message.');
          }
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${payload.text}` : payload.text!));
        } catch (err) {
          onNotify('error', err instanceof Error ? err.message : 'Voice transcription failed.');
        } finally {
          setIsTranscribing(false);
        }
      };
      rec.start();
      setIsRecording(true);
    } catch {
      onNotify('error', 'Microphone permission denied. Check browser settings to use voice.');
    }
  }, [isRecording, session.language, onNotify]);

  const activeLang = LANGUAGE_MAP[session.language];
  const suggestions = SUGGESTED_QUESTIONS[session.language] || SUGGESTED_QUESTIONS.en;
  const welcomeCards = WELCOME_CARDS[session.language] || WELCOME_CARDS.en;
  const isMissingDocsInTextbookMode = session.mode === 'textbook' && !hasDocuments;
  const modeContextSubtitle =
    session.mode === 'textbook'
      ? hasDocuments
        ? `Textbook Mode · ${
            session.selectedDocId === 'all'
              ? `All Library Books (${Math.min(savedSets.length, 5)})`
              : primarySet?.topic || primarySet?.subject || 'Current Excerpt'
          }`
        : 'Textbook Mode · No document loaded'
      : 'General Mode · All academic subjects';

  return (
    <section
      aria-label="Ask Lumen"
      className={`flex flex-col overflow-hidden border border-[#d4af61]/50 bg-[#fffdfa] dark:bg-[#131823] shadow-[0_24px_56px_-22px_rgba(72,18,36,0.3)] transition-shadow duration-200 ${
        variant === 'drawer'
          ? 'h-full rounded-2xl'
          : 'min-h-[460px] h-[calc(100dvh-9.75rem)] sm:min-h-[540px] sm:h-[calc(100dvh-10.5rem)] max-h-[820px] rounded-2xl sm:rounded-3xl'
      }`}
    >
      {/* Header: Rich burgundy, cream & gold */}
      <header className="relative shrink-0 overflow-hidden border-b border-[#d4af61]/40 bg-gradient-to-br from-[#641c32] via-[#531629] to-[#3a0f1d] px-3 py-3 text-[#f7f0e2] sm:px-5 sm:py-4">
        {/* Subtle warm gold corner sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-[#d4af61]/15 blur-2xl"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4af61]/60 bg-[#3e1120]/85 text-[#e8cd8b] shadow-[inset_0_1px_0_rgba(248,239,214,0.2)]">
              <AskLumenMark className="h-5 w-5" animated />
            </div>
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-bold tracking-tight text-[#fbf5ea] sm:text-lg">
                Ask Lumen
              </h2>
              <p className="truncate text-[11px] font-medium text-[#f5ebd7]/78">
                {modeContextSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onNewChat}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#d4af61]/50 bg-[#f5ebd7]/10 px-2.5 text-xs font-semibold text-[#fbf5ea] whitespace-nowrap transition-colors duration-150 hover:bg-[#f5ebd7]/20 dark:hover:bg-[#2b251b]/20 cursor-pointer"
              title="Start a new chat thread"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-[#e8cd8b]" aria-hidden="true" />
              <span>New Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              aria-expanded={showHistory}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                showHistory
                  ? 'border-[#e8cd8b] bg-[#d4af61] text-[#3a0f1d]'
                  : 'border-[#f5ebd7]/25 bg-transparent text-[#f7f0e2]/92 hover:border-[#d4af61]/55 hover:bg-[#f5ebd7]/12 dark:hover:bg-[#2b251b]/12'
              }`}
              title="Toggle chat history"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">History ({sessions.length})</span>
            </button>

            {session.messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#f5ebd7]/22 bg-transparent px-2.5 text-xs font-medium text-[#f5ebd7]/88 whitespace-nowrap transition-colors duration-150 hover:border-[#e8cd8b]/60 hover:bg-[#3a0f1d] cursor-pointer"
                title="Clear messages in this chat"
                aria-label="Clear messages in this chat"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Clear Chat</span>
              </button>
            )}

            {variant === 'drawer' && onExpand && (
              <button
                type="button"
                onClick={onExpand}
                aria-label="Open full Ask Lumen page"
                title="Expand to full view"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#f5ebd7]/22 text-[#f5ebd7]/88 transition-colors duration-150 hover:border-[#d4af61]/60 hover:bg-[#f5ebd7]/15 dark:hover:bg-[#2b251b]/15 cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {variant === 'drawer' && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Ask Lumen"
                title="Close"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#f5ebd7]/22 text-[#f5ebd7]/88 transition-colors duration-150 hover:border-[#d4af61]/60 hover:bg-[#f5ebd7]/15 dark:hover:bg-[#2b251b]/15 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Controls Bar: Mode Toggle + Document Selector + Language + Flashcards */}
        <div className="relative mt-3 flex flex-wrap items-center gap-2 border-t border-[#f5ebd7]/15 pt-3">
          <div
            role="group"
            aria-label="Knowledge mode"
            className="inline-flex items-center rounded-lg border border-[#d4af61]/25 bg-[#330d19]/65 p-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setChatError(null);
                onUpdateSession((prev) => ({ ...prev, mode: 'textbook' }));
              }}
              aria-pressed={session.mode === 'textbook'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                session.mode === 'textbook'
                  ? 'bg-[#d4af61] text-[#3a0f1d] shadow-xs'
                  : 'text-[#f5ebd7]/78 hover:text-[#fbf5ea]'
              }`}
            >
              <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Textbook Mode</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChatError(null);
                onUpdateSession((prev) => ({ ...prev, mode: 'general' }));
              }}
              aria-pressed={session.mode === 'general'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                session.mode === 'general'
                  ? 'bg-[#d4af61] text-[#3a0f1d] shadow-xs'
                  : 'text-[#f5ebd7]/78 hover:text-[#fbf5ea]'
              }`}
            >
              <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>General Mode</span>
            </button>
          </div>

          {/* Textbook document selector */}
          <select
            aria-label="Select textbook document"
            value={session.selectedDocId}
            onChange={(e) => {
              setChatError(null);
              onUpdateSession((prev) => ({ ...prev, selectedDocId: e.target.value }));
            }}
            className="h-7 min-w-0 max-w-full sm:max-w-[210px] rounded-lg border border-[#d4af61]/40 bg-[#3a0f1d]/75 px-2.5 text-[11px] font-medium text-[#fbf5ea] transition-colors focus:border-[#e8cd8b] focus:outline-none cursor-pointer"
          >
            {activeSet && (
              <option value="active" className="bg-[#481224] text-[#fbf5ea]">
                Active: {activeSet.topic || formatSubjectLabel(activeSet.subject)}
              </option>
            )}
            {!activeSet && savedSets.length > 0 && (
              <option value="active" className="bg-[#481224] text-[#fbf5ea]">
                Latest: {savedSets[0].topic || formatSubjectLabel(savedSets[0].subject)}
              </option>
            )}
            {savedSets.length > 1 && (
              <option value="all" className="bg-[#481224] text-[#fbf5ea]">
                All Library Books ({Math.min(savedSets.length, 5)})
              </option>
            )}
            {savedSets.map((set) => (
              <option key={set.id} value={set.id} className="bg-[#481224] text-[#fbf5ea]">
                {set.topic || formatSubjectLabel(set.subject)} ({formatSubjectLabel(set.subject)})
              </option>
            ))}
            {savedSets.length === 0 && !activeSet && (
              <option value="active" className="bg-[#481224] text-[#fbf5ea]">
                {draftParagraph.trim().length >= 20 ? 'Current Studio Draft' : 'No saved documents'}
              </option>
            )}
          </select>

          {/* Multilingual Selector */}
          <select
            aria-label="Response language"
            value={session.language}
            onChange={(e) =>
              onUpdateSession((prev) => ({ ...prev, language: e.target.value as OutputLanguage }))
            }
            className="h-7 rounded-lg border border-[#d4af61]/40 bg-[#3a0f1d]/75 px-2.5 text-[11px] font-medium text-[#fbf5ea] transition-colors focus:border-[#e8cd8b] focus:outline-none cursor-pointer"
          >
            {OUTPUT_LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id} className="bg-[#481224] text-[#fbf5ea]">
                {lang.shortLabel}
              </option>
            ))}
          </select>

          {/* Study suite deep-link */}
          {primarySet && (
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenFlashcards(primarySet)}
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-[#f5ebd7]/25 px-2.5 text-[11px] font-medium text-[#f5ebd7]/90 whitespace-nowrap transition-colors duration-150 hover:border-[#e8cd8b] hover:bg-[#f5ebd7]/10 dark:hover:bg-[#2b251b]/10 hover:text-[#e8cd8b] cursor-pointer"
                title="Open flashcards for this textbook"
              >
                <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Flashcards</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Collapsible Chat History Panel */}
      {showHistory && (
        <div className="animate-rise max-h-56 shrink-0 overflow-y-auto border-b border-[#e2d4bf] bg-[#f5ebd7]/65 dark:bg-[#231f17]/65 p-3.5 sm:px-5">
          <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
            <span>Saved Chat Threads</span>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-[#685258] dark:text-[#cbb9be] transition-colors hover:bg-[#fffdfa] hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
            >
              Close
            </button>
          </div>
          {sessions.length === 0 ? (
            <p className="text-xs text-[#685258] dark:text-[#cbb9be]">No chat threads yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {sessions.map((s) => {
                const isActive = s.id === session.id;
                return (
                  <li
                    key={s.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                      isActive
                        ? 'border-[#641c32]/45 dark:border-[#d9708e]/45 bg-[#fffdfa] dark:bg-[#131823] font-semibold text-[#641c32] dark:text-[#f4a4b8] shadow-xs'
                        : 'border-[#e2d9ce] bg-[#fffdfa]/75 dark:bg-[#131823]/75 text-[#2a161d] dark:text-[#f3e7ea] hover:border-[#d4af61]/70 hover:bg-[#fffdfa]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(s.id);
                        setShowHistory(false);
                        setChatError(null);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate">{s.title}</p>
                      <p className="mt-0.5 text-[10px] font-normal text-[#685258] dark:text-[#cbb9be] tabular-nums">
                        {s.mode === 'textbook' ? 'Textbook Mode' : 'General Mode'} · {s.messages.length} msgs ·{' '}
                        {LANGUAGE_MAP[s.language].label}
                      </p>
                    </button>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        aria-label={`Delete chat ${s.title}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#685258] dark:text-[#cbb9be] transition-colors hover:bg-coral-soft hover:text-coral-err cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Messages Viewport */}
      <div
        ref={viewportRef}
        className="ask-lumen-pattern min-h-0 flex-1 space-y-5 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5"
      >
        {isMissingDocsInTextbookMode && (
          <div className="animate-rise rounded-2xl border border-[#d4af61]/60 bg-[#f8efd6]/80 dark:bg-[#272013]/80 p-4 text-xs text-[#2a161d] dark:text-[#f3e7ea]">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#fffdfa] dark:bg-[#131823] text-[#641c32] dark:text-[#f4a4b8] border border-[#d4af61]/45">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <p className="font-display text-sm font-bold text-[#641c32] dark:text-[#f4a4b8]">
                  No textbook document is loaded yet
                </p>
                <p className="leading-relaxed text-[#4f3840]">
                  In Textbook Mode, Ask Lumen answers directly from your uploaded PDFs,
                  scanned pages, or saved chapters. Upload or generate a chapter first, or switch to
                  General Mode for any subject question.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onGoToStudio();
                    }}
                    className="rounded-lg bg-[#641c32] px-3.5 py-1.5 text-[11px] font-semibold text-[#fbf5ea] transition-colors hover:bg-[#481224] cursor-pointer"
                  >
                    Upload PDF or Scan in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenLibrary();
                    }}
                    className="rounded-lg border border-[#dfd3c3] bg-[#fffdfa] dark:bg-[#131823] px-3.5 py-1.5 text-[11px] font-semibold text-[#2a161d] dark:text-[#f3e7ea] transition-colors hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    Open Library
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSession((prev) => ({ ...prev, mode: 'general' }))}
                    className="rounded-lg border border-[#d4af61] bg-[#fffdfa] dark:bg-[#131823] px-3.5 py-1.5 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] transition-colors hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] cursor-pointer"
                  >
                    Switch to General Mode
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {session.messages.length === 0 ? (
          <div className="ask-lumen-msg-in flex flex-col items-center justify-center py-8 text-center sm:py-12">
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="lumen-companion-halo absolute h-24 w-24 rounded-full bg-gradient-to-br from-[#d4af61]/45 via-[#f2dc9b]/35 to-[#641c32]/15 blur-xl"
              />
              <div className="relative flex h-18 w-18 items-center justify-center rounded-2xl border border-[#d4af61]/70 bg-gradient-to-br from-[#641c32] via-[#531629] to-[#3a0f1d] text-[#f0d896] shadow-[0_18px_36px_-14px_rgba(72,18,36,0.55),inset_0_1px_0_rgba(248,239,214,0.28)]">
                <AskLumenMark className="h-9 w-9" animated />
              </div>
            </div>

            <h3 className="font-display mt-5 text-2xl font-bold tracking-tight text-[#2a161d] dark:text-[#f3e7ea] sm:text-3xl">
              Ask Lumen
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5c434b] sm:text-[15px]">
              Your personal study companion. Ask, understand and explore.
            </p>

            <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
              {welcomeCards.map((card) => {
                const CardIcon = WELCOME_CARD_ICONS[card.icon];
                return (
                  <button
                    key={card.title}
                    type="button"
                    disabled={isSending}
                    onClick={() => void sendMessage(card.prompt)}
                    className="group flex items-start gap-3.5 rounded-2xl border border-[#d4af61]/55 bg-gradient-to-br from-[#fffdfa] dark:from-[#161c2a] to-[#f8efe0] p-4 text-left shadow-[0_6px_18px_-12px_rgba(72,18,36,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#641c32]/55 dark:hover:border-[#e68ea6]/55 hover:from-[#fffdfa] hover:to-[#f4e6cc] hover:shadow-[0_12px_24px_-14px_rgba(72,18,36,0.3)] disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4af61]/55 bg-[#641c32] text-[#e8cd8b] shadow-xs transition-transform duration-200 group-hover:scale-105">
                      <CardIcon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#2a161d] dark:text-[#f3e7ea] transition-colors group-hover:text-[#641c32]">
                        {card.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-snug text-[#685258] dark:text-[#cbb9be]">
                        {card.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          session.messages.map((msg) => (
            <div
              key={msg.id}
              className={`ask-lumen-msg-in flex w-full ${
                msg.role === 'user' ? 'justify-end' : 'items-start gap-2.5 sm:gap-3'
              }`}
            >
              {msg.role === 'assistant' && (
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#d4af61]/60 bg-gradient-to-br from-[#faf2e3] dark:from-[#1e1b15] to-[#f1e2c6] text-[#641c32] dark:text-[#f4a4b8] shadow-xs"
                  aria-hidden="true"
                >
                  <AskLumenMark className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[88%] px-4 py-3.5 sm:max-w-[82%] sm:px-5 ${
                  msg.role === 'user'
                    ? 'rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#641c32] via-[#57172b] to-[#451121] text-sm leading-relaxed text-[#fbf5ea] shadow-[0_10px_24px_-12px_rgba(72,18,36,0.55)]'
                    : 'rounded-2xl rounded-tl-sm border border-[#d4af61]/55 bg-gradient-to-br from-[#faf2e3] dark:from-[#1e1b15] to-[#f4e8d2] text-[#2a161d] dark:text-[#f3e7ea] shadow-[0_8px_22px_-14px_rgba(72,18,36,0.24)]'
                }`}
              >
                {msg.role === 'assistant' &&
                  msg.mode === 'textbook' &&
                  msg.groundedInDocument === false && (
                    <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-400/60 bg-amber-50/90 dark:bg-[#2b2110]/90 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Not directly covered in the selected textbook excerpt</span>
                    </div>
                  )}

                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <MarkdownMath content={msg.content} />
                )}

                {msg.role === 'assistant' && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#ece2d3] pt-2.5 text-[11px] text-[#685258] dark:text-[#cbb9be]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-[#641c32] dark:text-[#f4a4b8]">Ask Lumen</span>
                      <span aria-hidden="true">·</span>
                      {msg.pageReferences && msg.pageReferences.length > 0 ? (
                        <span className="font-medium text-[#9c7426] dark:text-[#f0c96e]">
                          Ref: {msg.pageReferences.join(' · ')}
                        </span>
                      ) : (
                        <span>
                          {msg.mode === 'textbook' ? 'Textbook Mode' : 'General Mode'} ·{' '}
                          {LANGUAGE_MAP[msg.language].label}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyAnswer(msg.id, msg.content)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2d9ce] bg-[#faf6ee] px-2.5 py-1 text-[11px] font-medium text-[#3b2029] transition-colors duration-150 hover:border-[#d4af61] hover:bg-[#f5ebd7]/70 dark:hover:bg-[#2b251b]/70 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                    >
                      {copiedMsgId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-ok" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Answer</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {msg.role === 'assistant' &&
                  msg.suggestedFollowUps &&
                  msg.suggestedFollowUps.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#efe7da] pt-2.5">
                      {msg.suggestedFollowUps.map((f) => (
                        <button
                          key={f}
                          type="button"
                          disabled={isSending}
                          onClick={() => void sendMessage(f)}
                          className="rounded-lg border border-[#d4af61]/50 bg-[#f8efd6]/55 dark:bg-[#272013]/55 px-2.5 py-1 text-left text-[11px] font-medium text-[#641c32] dark:text-[#f4a4b8] transition-colors duration-150 hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] disabled:opacity-50 cursor-pointer"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            </div>
          ))
        )}

        {/* Typing indicator */}
        {isSending && (
          <div className="ask-lumen-msg-in flex items-start gap-2.5 sm:gap-3">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#d4af61]/60 bg-gradient-to-br from-[#faf2e3] dark:from-[#1e1b15] to-[#f1e2c6] text-[#641c32] dark:text-[#f4a4b8] shadow-xs"
              aria-hidden="true"
            >
              <AskLumenMark className="h-4 w-4" animated />
            </div>
            <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-[#d4af61]/55 bg-gradient-to-br from-[#faf2e3] dark:from-[#1e1b15] to-[#f4e8d2] px-4 py-3 text-xs font-medium text-[#641c32] dark:text-[#f4a4b8] shadow-[0_8px_22px_-14px_rgba(72,18,36,0.24)]">
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="assistant-typing-dot h-1.5 w-1.5 rounded-full bg-[#641c32]" />
                <span
                  className="assistant-typing-dot h-1.5 w-1.5 rounded-full bg-[#d4af61]"
                  style={{ animationDelay: '160ms' }}
                />
                <span
                  className="assistant-typing-dot h-1.5 w-1.5 rounded-full bg-[#9c4c63]"
                  style={{ animationDelay: '320ms' }}
                />
              </span>
              <span>Ask Lumen is typing...</span>
            </div>
          </div>
        )}

        {/* Honest API Error with Retry */}
        {chatError && (
          <div
            role="alert"
            className="animate-rise flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-coral-err/35 bg-coral-soft px-4 py-3 text-xs text-coral-err"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{chatError}</span>
            </div>
            {lastFailedMessage && (
              <button
                type="button"
                onClick={() => void sendMessage(lastFailedMessage, { retryExisting: true })}
                className="inline-flex items-center gap-1 rounded-lg border border-coral-err/35 bg-sheet px-2.5 py-1 text-[11px] font-semibold text-coral-err transition-colors hover:bg-coral-soft cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Quick Suggested Chips strip when conversation is active */}
      {session.messages.length > 0 && (
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-[#e8dccb] dark:border-[#2e374b] bg-[#f5ebd7]/45 dark:bg-[#231f17]/45 px-3.5 py-2 sm:px-5">
          {suggestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isSending}
              onClick={() => void sendMessage(q)}
              className="shrink-0 rounded-lg border border-[#d4af61]/45 bg-[#fffdfa] dark:bg-[#131823] px-3 py-1.5 text-[11px] font-medium text-[#3b2029] whitespace-nowrap transition-colors duration-150 hover:border-[#641c32]/60 dark:hover:border-[#e68ea6]/60 hover:bg-[#f8efd6]/65 dark:hover:bg-[#2d2415]/65 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-50 cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="shrink-0 border-t border-[#e5d9c8] bg-[#fffdfa] dark:bg-[#131823] p-3 sm:px-5 sm:py-3.5"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-[#dfd2c0] bg-[#faf6ee] p-1.5 transition-all duration-150 focus-within:border-[#641c32] focus-within:bg-[#fffdfa] focus-within:shadow-[0_0_0_3px_rgba(100,28,50,0.08)]">
          <button
            type="button"
            onClick={() => void handleToggleVoice()}
            disabled={isSending || isTranscribing}
            aria-label={isRecording ? 'Stop voice input' : 'Speak question'}
            title={isRecording ? 'Stop recording' : 'Voice input'}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-150 cursor-pointer ${
              isRecording
                ? 'border-coral-err bg-coral-soft text-coral-err'
                : 'border-transparent bg-transparent text-[#641c32] dark:text-[#f4a4b8] hover:border-[#d4af61]/55 hover:bg-[#f5ebd7]/75 dark:hover:bg-[#2b251b]/75'
            }`}
          >
            {isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : isRecording ? (
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            disabled={isSending}
            placeholder={`Ask Lumen in ${activeLang.label}...`}
            className="max-h-28 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-snug text-[#2a161d] dark:text-[#f3e7ea] placeholder:text-[#8d767d] focus:outline-none"
          />

          <button
            type="submit"
            disabled={!input.trim() || isSending}
            aria-label="Send message"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#641c32] to-[#481224] px-4 text-xs font-semibold text-[#fbf5ea] shadow-[0_6px_16px_-8px_rgba(72,18,36,0.55)] transition-all duration-150 hover:from-[#75223b] hover:to-[#54162b] disabled:opacity-45 disabled:shadow-none cursor-pointer"
          >
            <Send className="h-3.5 w-3.5 text-[#e8cd8b]" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </section>
  );
}


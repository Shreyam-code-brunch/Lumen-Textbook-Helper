import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  FileDown,
  CheckCircle2,
  AlertCircle,
  X,
  BookOpen,
  Sparkles,
  Layers,
  GitFork,
  Activity,
  Atom,
  Feather,
  Loader2,
  Share2,
  ImageDown,
} from 'lucide-react';
import { TopHeader } from './components/TopHeader';
import { HeroSection } from './components/HeroSection';
import { InputWorkbench } from './components/InputWorkbench';
import { SummaryCard } from './components/SummaryCard';
import { RapCard } from './components/RapCard';
import { CheatSheetCard } from './components/CheatSheetCard';
import { QuizSection } from './components/QuizSection';
import { SavedDrawer } from './components/SavedDrawer';
import { StudySkeleton } from './components/StudySkeleton';
import { CameraModal } from './components/CameraModal';
import { LumenIntro } from './components/LumenIntro';
import { StoryModeView } from './components/StoryModeView';
import { FlashcardsView } from './components/FlashcardsView';
import { MindMapView } from './components/MindMapView';
import { DashboardHub } from './components/DashboardHub';
import { LibraryView } from './components/LibraryView';
import { VisualLabView } from './components/VisualLabView';
import type { VisualWorkspaceMode } from './components/VisualsWorkspaceView';
import { AuthModal, UserProfileData, loadStoredProfile, persistStoredProfile } from './components/AuthModal';
import { ProfileView } from './components/ProfileView';
import { PomodoroWidget } from './components/PomodoroWidget';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  AskLumenMark,
  LumenAssistantPanel,
  PendingAssistantLaunch,
} from './components/LumenAssistantPanel';
import { AmbientShapesBackground } from './components/AmbientShapesBackground';
import { SAMPLE_PARAGRAPHS, formatSubjectLabel } from './data/samples';
import { MAX_PARAGRAPH_CHARS, validateParagraph } from './lib/validation';
import { auth } from './lib/firebase';
import {
  canWriteToCloud,
  deleteCloudAssistantSession,
  deleteCloudCustomDiagram,
  deleteCloudStudySet,
  ensureCloudUserProfile,
  fetchCloudAssistantSessions,
  fetchCloudAudioSettings,
  fetchCloudCustomDiagrams,
  fetchCloudDiagramScores,
  fetchCloudExamPlanner,
  fetchCloudFormulaBookmarks,
  fetchCloudQuickNote,
  fetchCloudResolvedMistakes,
  fetchCloudStudySets,
  fetchCloudTelemetry,
  saveCloudAssistantSession,
  saveCloudAudioSettings,
  saveCloudCustomDiagram,
  saveCloudDiagramScores,
  saveCloudExamPlanner,
  saveCloudFormulaBookmarks,
  saveCloudQuickNote,
  saveCloudResolvedMistakes,
  saveCloudStudySet,
  saveCloudTelemetry,
  updateCloudUserProfileName,
} from './lib/cloudSync';
import { AudioSettingsModal } from './components/AudioSettingsPanel';
import {
  loadAudioSettings,
  normalizeAudioSettings,
  playAudioCue,
  saveAudioSettings,
  subscribeAudioSettings,
} from './lib/audioCues';
import { downloadStudyShareCardPng, shareStudySetNativeOrCopy } from './lib/shareCard';
import {
  applySpacedRepetition,
  clearAllSavedSets,
  createEmptyAssistantSession,
  loadAssistantSessions,
  loadSavedSets,
  loadTelemetry,
  markDailyChallengeCompleted,
  persistAssistantSessions,
  persistSavedSets,
  persistTelemetry,
  recordStudyActivity,
  removeSavedSet,
  renameSavedSet,
  toggleFavoriteSet,
  upsertSavedSet,
} from './lib/storage';
import {
  AppView,
  AssistantMode,
  AssistantSession,
  CommerceSolveData,
  CommerceTab,
  DiagramSpec,
  FlashcardItem,
  FlashcardRating,
  GeneratedMaterialResponse,
  GrammarSolveData,
  GrammarTopic,
  GuardNotice,
  HistoryGeoData,
  HistoryGeoTab,
  LANGUAGE_MAP,
  LiteraryGenre,
  LiteratureAnalysisData,
  LiteratureSectionTab,
  MindMapData,
  OptionKey,
  OutputLanguage,
  QuizAttemptRecord,
  SmartScanResult,
  StoryData,
  StudySet,
  StudyTelemetry,
  StudyToolTab,
  TextbookDiagramData,
  VisualLabData,
  WeaknessPracticeData,
  WritingLabData,
  WritingLabMode,
} from './types/study';
// pdfExport is dynamically imported on demand to keep initial startup bundle lean
import { fetchWithBackoff, parseJsonSafe } from './lib/speech';

const VisualsWorkspaceView = lazy(() =>
  import('./components/VisualsWorkspaceView').then((m) => ({ default: m.VisualsWorkspaceView }))
);
const WeaknessDetectorView = lazy(() =>
  import('./components/WeaknessDetectorView').then((m) => ({ default: m.WeaknessDetectorView }))
);
const LiteratureView = lazy(() =>
  import('./components/LiteratureView').then((m) => ({ default: m.LiteratureView }))
);
const HumanitiesDeskView = lazy(() =>
  import('./components/HumanitiesDeskView').then((m) => ({ default: m.HumanitiesDeskView }))
);
const CommerceDeskView = lazy(() =>
  import('./components/CommerceDeskView').then((m) => ({ default: m.CommerceDeskView }))
);
const MockExamView = lazy(() =>
  import('./components/MockExamView').then((m) => ({ default: m.MockExamView }))
);
const ExamPlannerView = lazy(() =>
  import('./components/ExamPlannerView').then((m) => ({ default: m.ExamPlannerView }))
);

function ViewLoadingFallback({ label }: { label: string }) {
  return (
    <div className="mx-auto flex min-h-[320px] max-w-6xl flex-col items-center justify-center px-4 py-16 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
      <p className="mt-3 text-xs font-semibold text-ink-muted">Loading {label}...</p>
    </div>
  );
}

interface ToastState {
  id: number;
  kind: 'ok' | 'error';
  message: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy selection copy
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function loadSpeechVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const initial = window.speechSynthesis.getVoices();
  if (initial.length > 0) return Promise.resolve(initial);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', finish);
    window.setTimeout(finish, 500);
  });
}

function findMatchingVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: OutputLanguage
): SpeechSynthesisVoice | null {
  const prefix = targetLang === 'bn' ? 'bn' : targetLang === 'hi' ? 'hi' : 'en';
  const nameHint =
    targetLang === 'bn'
      ? /bengali|bangla|বাংলা/i
      : targetLang === 'hi'
        ? /hindi|हिन्दी|lekha|kalpana|heera|swara/i
        : /natural|neural|google|samantha|daniel|karen|aria/i;

  const exactPool = voices.filter((v) => {
    const langLower = v.lang.toLowerCase();
    return (
      langLower === `${prefix}-in` ||
      langLower.startsWith(`${prefix}-`) ||
      langLower === prefix ||
      (targetLang !== 'en' && nameHint.test(v.name))
    );
  });
  if (exactPool.length === 0) return null;
  return (
    exactPool.find((v) => /natural|neural|google/i.test(v.name)) ||
    exactPool.find((v) => v.lang.toLowerCase() === `${prefix}-in`) ||
    exactPool[0]
  );
}

function base64WavToObjectUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}

const DEFAULT_MIC_LEVELS = [0.24, 0.32, 0.4, 0.34, 0.42, 0.3, 0.24];
const MAX_RECORDING_SECONDS = 90;

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [language, setLanguage] = useState<OutputLanguage>('en');
  const [paragraph, setParagraph] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [currentSet, setCurrentSet] = useState<StudySet | null>(null);
  const [quizSelections, setQuizSelections] = useState<Record<string, OptionKey>>({});

  const [isGenerating, setIsGenerating] = useState(false);
  const [isExtracting, setIsExtracting] = useState<'pdf' | 'image' | 'audio' | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isRegeneratingRap, setIsRegeneratingRap] = useState(false);
  const [isRegeneratingNotes, setIsRegeneratingNotes] = useState(false);

  const [savedSets, setSavedSets] = useState<StudySet[]>([]);
  const [visualWorkspaceMode, setVisualWorkspaceMode] = useState<VisualWorkspaceMode>('samples');
  const [highlightSubjectsSignal, setHighlightSubjectsSignal] = useState(0);
  const [telemetry, setTelemetry] = useState<StudyTelemetry>({
    activeDates: [],
    dailyChallengeCompletedDates: [],
    totalReviews: 0,
  });
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [studyToolTab, setStudyToolTab] = useState<StudyToolTab>('overview');
  const [pendingToolTab, setPendingToolTab] = useState<'story' | 'flashcards' | 'mindmap' | null>(null);
  const [pendingPageLabels, setPendingPageLabels] = useState<string[]>([]);
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);

  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);
  const [isGeneratingMindMap, setIsGeneratingMindMap] = useState(false);
  const [isGeneratingVisualLab, setIsGeneratingVisualLab] = useState(false);
  const [isGeneratingLiterature, setIsGeneratingLiterature] = useState(false);
  const [customLiterature, setCustomLiterature] = useState<LiteratureAnalysisData | undefined>(undefined);
  const [isSolvingGrammar, setIsSolvingGrammar] = useState(false);
  const [customGrammar, setCustomGrammar] = useState<GrammarSolveData | undefined>(undefined);
  const [isGeneratingWriting, setIsGeneratingWriting] = useState(false);
  const [customWriting, setCustomWriting] = useState<WritingLabData | undefined>(undefined);
  const [literatureGuardNotice, setLiteratureGuardNotice] = useState<GuardNotice | null>(null);
  const [grammarGuardNotice, setGrammarGuardNotice] = useState<GuardNotice | null>(null);
  const [writingGuardNotice, setWritingGuardNotice] = useState<GuardNotice | null>(null);
  const [isGeneratingHumanities, setIsGeneratingHumanities] = useState(false);
  const [customHumanities, setCustomHumanities] = useState<HistoryGeoData | undefined>(undefined);
  const [humanitiesGuardNotice, setHumanitiesGuardNotice] = useState<GuardNotice | null>(null);
  const [isSolvingCommerce, setIsSolvingCommerce] = useState(false);
  const [customCommerce, setCustomCommerce] = useState<CommerceSolveData | undefined>(undefined);
  const [commerceGuardNotice, setCommerceGuardNotice] = useState<GuardNotice | null>(null);
  const [isGeneratingWeakness, setIsGeneratingWeakness] = useState(false);

  const [assistantSessions, setAssistantSessions] = useState<AssistantSession[]>([]);
  const [activeAssistantSessionId, setActiveAssistantSessionId] = useState<string>('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(() => loadStoredProfile());
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudQuickNote, setCloudQuickNote] = useState<string | null>(null);
  const [cloudExamPlannerJson, setCloudExamPlannerJson] = useState<string | null>(null);
  const [cloudDiagramScoresJson, setCloudDiagramScoresJson] = useState<string | null>(null);
  const [cloudResolvedMistakesJson, setCloudResolvedMistakesJson] = useState<string | null>(null);
  const [cloudFormulaBookmarksJson, setCloudFormulaBookmarksJson] = useState<string | null>(null);
  const [cloudCustomDiagrams, setCloudCustomDiagrams] = useState<TextbookDiagramData[]>([]);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);
  const [isAudioSettingsOpen, setIsAudioSettingsOpen] = useState(false);
  const [isAssistantDrawerOpen, setIsAssistantDrawerOpen] = useState(false);
  const audioCloudTimerRef = useRef<number | null>(null);
  const skipNextAudioCloudPushRef = useRef(false);
  const [pendingAssistantLaunch, setPendingAssistantLaunch] =
    useState<PendingAssistantLaunch | null>(null);

  const [speakingLineIndex, setSpeakingLineIndex] = useState<number | null>(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [micLevels, setMicLevels] = useState<number[]>(DEFAULT_MIC_LEVELS);
  const [canRetryVoice, setCanRetryVoice] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const speechSessionRef = useRef(0);
  const speechTimeoutRef = useRef<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsUrlCacheRef = useRef<Map<string, string>>(new Map());
  const toastTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const discardRecordingRef = useRef(false);
  const recordingBusyRef = useRef(false);
  const transcribeBusyRef = useRef(false);
  const generateBusyRef = useRef(false);
  const lastAudioRef = useRef<{ blob: Blob; mimeType: string } | null>(null);
  const handleGenerateStoryRef = useRef<((targetSet?: StudySet) => Promise<void>) | null>(null);
  const handleGenerateFlashcardsRef = useRef<((targetSet?: StudySet) => Promise<void>) | null>(null);
  const handleGenerateMindMapRef = useRef<((targetSet?: StudySet) => Promise<void>) | null>(null);

  const firebaseUserRef = useRef<FirebaseUser | null>(null);
  const assistantCloudTimerRef = useRef<number | null>(null);
  const cloudHydratedRef = useRef<string | null>(null);

  useEffect(() => {
    firebaseUserRef.current = firebaseUser;
  }, [firebaseUser]);

  const showToast = useCallback((kind: 'ok' | 'error', message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, kind, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3200);
  }, []);

  const syncWithCloud = useCallback(
    async (user: FirebaseUser, showBanner = false) => {
      if (!canWriteToCloud(user)) return;
      setIsCloudSyncing(true);
      try {
        const cloudProfile = await ensureCloudUserProfile(user);
        const mappedProfile: UserProfileData = {
          userId: cloudProfile.userId,
          fullName: cloudProfile.fullName,
          email: cloudProfile.email,
          photoURL: cloudProfile.photoURL,
          createdAt: cloudProfile.createdAt,
          isCloud: true,
          emailVerified: cloudProfile.emailVerified,
          providerIds: cloudProfile.providerIds,
        };
        setUserProfile(mappedProfile);
        persistStoredProfile(mappedProfile);

        const [
          cloudSets,
          cloudTel,
          cloudChats,
          cloudNote,
          cloudPlanner,
          cloudDiagScores,
          cloudResolved,
          cloudBookmarks,
          cloudCustomDiags,
          cloudAudioJson,
        ] = await Promise.all([
          fetchCloudStudySets(user.uid),
          fetchCloudTelemetry(user.uid),
          fetchCloudAssistantSessions(user.uid),
          fetchCloudQuickNote(user.uid),
          fetchCloudExamPlanner(user.uid),
          fetchCloudDiagramScores(user.uid),
          fetchCloudResolvedMistakes(user.uid),
          fetchCloudFormulaBookmarks(user.uid),
          fetchCloudCustomDiagrams(user.uid),
          fetchCloudAudioSettings(user.uid),
        ]);

        // Merge study sets (keep newer timestamp by id; push local-only sets up)
        const localSets = loadSavedSets();
        const mergedMap = new Map<string, StudySet>();
        cloudSets.forEach((s) => mergedMap.set(s.id, s));
        const localToPush: StudySet[] = [];
        localSets.forEach((ls) => {
          const existing = mergedMap.get(ls.id);
          const localStamp = ls.lastStudiedAt || ls.createdAt || '';
          const cloudStamp = existing?.lastStudiedAt || existing?.createdAt || '';
          if (!existing || localStamp > cloudStamp) {
            mergedMap.set(ls.id, ls);
            localToPush.push(ls);
          }
        });
        const mergedSets = Array.from(mergedMap.values()).sort((a, b) =>
          (b.lastStudiedAt || b.createdAt).localeCompare(a.lastStudiedAt || a.createdAt)
        );
        setSavedSets(mergedSets);
        persistSavedSets(mergedSets);
        if (localToPush.length > 0) {
          void Promise.allSettled(localToPush.slice(0, 25).map((s) => saveCloudStudySet(user.uid, s)));
        }

        // Merge telemetry (union dates, max reviews)
        const localTel = loadTelemetry();
        const mergedTel: StudyTelemetry = {
          activeDates: Array.from(
            new Set([...(cloudTel?.activeDates || []), ...localTel.activeDates])
          )
            .sort()
            .reverse()
            .slice(0, 120),
          dailyChallengeCompletedDates: Array.from(
            new Set([
              ...(cloudTel?.dailyChallengeCompletedDates || []),
              ...localTel.dailyChallengeCompletedDates,
            ])
          )
            .sort()
            .reverse()
            .slice(0, 120),
          totalReviews: Math.max(cloudTel?.totalReviews || 0, localTel.totalReviews),
        };
        setTelemetry(mergedTel);
        persistTelemetry(mergedTel);
        void saveCloudTelemetry(user.uid, mergedTel).catch(() => {});

        // Merge assistant sessions (keep latest updatedAt by id)
        if (cloudChats.length > 0) {
          const localChats = loadAssistantSessions();
          const chatMap = new Map<string, AssistantSession>();
          cloudChats.forEach((c) => chatMap.set(c.id, c));
          localChats.forEach((lc) => {
            const existing = chatMap.get(lc.id);
            if (lc.messages.length > 0 && (!existing || lc.updatedAt > existing.updatedAt)) {
              chatMap.set(lc.id, lc);
            }
          });
          const mergedChats = Array.from(chatMap.values())
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, 20);
          setAssistantSessions(mergedChats);
          persistAssistantSessions(mergedChats);
          setActiveAssistantSessionId((prev) =>
            mergedChats.some((c) => c.id === prev) ? prev : mergedChats[0]?.id || ''
          );
        }

        if (cloudNote !== null) {
          setCloudQuickNote(cloudNote);
        }
        if (cloudPlanner !== null) {
          setCloudExamPlannerJson(cloudPlanner);
        }
        if (cloudDiagScores !== null) {
          setCloudDiagramScoresJson(cloudDiagScores);
        }
        if (cloudResolved !== null) {
          setCloudResolvedMistakesJson(cloudResolved);
        }
        try {
          const rawLocalBookmarks = window.localStorage.getItem('lumen_formula_bookmarks_v1');
          const localList: string[] = rawLocalBookmarks
            ? ((JSON.parse(rawLocalBookmarks) as unknown[]) || []).filter(
                (id): id is string => typeof id === 'string' && id.length > 0
              )
            : [];
          const cloudList: string[] = cloudBookmarks
            ? ((JSON.parse(cloudBookmarks) as unknown[]) || []).filter(
                (id): id is string => typeof id === 'string' && id.length > 0
              )
            : [];
          const mergedBookmarks = Array.from(new Set([...cloudList, ...localList]));
          if (mergedBookmarks.length > 0) {
            const mergedJson = JSON.stringify(mergedBookmarks);
            window.localStorage.setItem('lumen_formula_bookmarks_v1', mergedJson);
            setCloudFormulaBookmarksJson(mergedJson);
            if (mergedBookmarks.length > cloudList.length && mergedJson.length <= 9800) {
              void saveCloudFormulaBookmarks(user.uid, mergedJson).catch(() => {});
            }
          } else if (cloudBookmarks !== null) {
            setCloudFormulaBookmarksJson(cloudBookmarks);
          }
        } catch {
          if (cloudBookmarks !== null) {
            setCloudFormulaBookmarksJson(cloudBookmarks);
          }
        }
        setCloudCustomDiagrams(cloudCustomDiags);
        // Push local-only custom diagrams up to cloud on sign-in
        try {
          const rawLocalDiags = window.localStorage.getItem('lumen_custom_diagrams_v1');
          if (rawLocalDiags) {
            const parsedLocal = JSON.parse(rawLocalDiags) as TextbookDiagramData[];
            if (Array.isArray(parsedLocal)) {
              const cloudIds = new Set(cloudCustomDiags.map((d) => d.id));
              const localOnly = parsedLocal
                .filter((d) => d && typeof d.id === 'string' && !cloudIds.has(d.id))
                .slice(0, 15);
              if (localOnly.length > 0) {
                void Promise.allSettled(localOnly.map((d) => saveCloudCustomDiagram(user.uid, d)));
                setCloudCustomDiagrams(
                  [...localOnly, ...cloudCustomDiags]
                    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
                    .slice(0, 15)
                );
              }
            }
          }
        } catch {
          // ignore localStorage read failure
        }

        if (cloudAudioJson !== null) {
          try {
            const normalized = normalizeAudioSettings(JSON.parse(cloudAudioJson));
            skipNextAudioCloudPushRef.current = true;
            saveAudioSettings(normalized, true);
          } catch {
            // ignore malformed cloud audio settings
          }
        } else {
          const localAudio = loadAudioSettings();
          void saveCloudAudioSettings(user.uid, JSON.stringify(localAudio)).catch(() => {});
        }

        setLastSyncedAt(new Date().toISOString());
        if (showBanner) {
          showToast('ok', 'Synced your library, notes, and progress with the cloud.');
        }
      } catch {
        if (showBanner) {
          showToast('error', 'Could not sync with cloud right now. Local data is safe.');
        }
      } finally {
        setIsCloudSyncing(false);
      }
    },
    [showToast]
  );

  const pushSetToCloud = useCallback((set: StudySet) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    void saveCloudStudySet(user.uid, set)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  const pushTelemetryToCloud = useCallback((nextTelemetry: StudyTelemetry) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    void saveCloudTelemetry(user.uid, nextTelemetry).catch(() => {});
  }, []);

  const handleSaveCloudQuickNote = useCallback((content: string) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    setCloudQuickNote(content);
    void saveCloudQuickNote(user.uid, content)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  const handleSaveCloudExamPlanner = useCallback((json: string) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    setCloudExamPlannerJson(json);
    void saveCloudExamPlanner(user.uid, json)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  const handleSaveCloudDiagramScores = useCallback((json: string) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    setCloudDiagramScoresJson(json);
    void saveCloudDiagramScores(user.uid, json)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  const handleSaveCloudResolvedMistakes = useCallback((json: string) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    setCloudResolvedMistakesJson(json);
    void saveCloudResolvedMistakes(user.uid, json)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  const handleSaveCloudFormulaBookmarks = useCallback((json: string) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    setCloudFormulaBookmarksJson(json);
    void saveCloudFormulaBookmarks(user.uid, json)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  const handleSaveCloudCustomDiagram = useCallback(async (diagram: TextbookDiagramData) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return false;
    const saved = await saveCloudCustomDiagram(user.uid, diagram).catch(() => false);
    if (saved) {
      setCloudCustomDiagrams((prev) =>
        [diagram, ...prev.filter((d) => d.id !== diagram.id)].slice(0, 15)
      );
      setLastSyncedAt(new Date().toISOString());
    }
    return saved;
  }, []);

  const handleDeleteCloudCustomDiagram = useCallback((diagramId: string) => {
    const user = firebaseUserRef.current;
    if (!canWriteToCloud(user) || !user) return;
    setCloudCustomDiagrams((prev) => prev.filter((d) => d.id !== diagramId));
    void deleteCloudCustomDiagram(user.uid, diagramId)
      .then(() => setLastSyncedAt(new Date().toISOString()))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user && canWriteToCloud(user)) {
        if (cloudHydratedRef.current !== user.uid) {
          cloudHydratedRef.current = user.uid;
          void syncWithCloud(user, false);
        }
      } else {
        cloudHydratedRef.current = null;
        setCloudQuickNote(null);
        setCloudExamPlannerJson(null);
        setCloudDiagramScoresJson(null);
        setCloudResolvedMistakesJson(null);
        setCloudFormulaBookmarksJson(null);
        setCloudCustomDiagrams([]);
        setLastSyncedAt(null);
        const stored = loadStoredProfile();
        if (stored?.isCloud) {
          setUserProfile(null);
          persistStoredProfile(null);
        }
      }
    });
    return () => {
      unsubscribe();
      if (assistantCloudTimerRef.current !== null) {
        window.clearTimeout(assistantCloudTimerRef.current);
      }
    };
  }, [syncWithCloud]);

  // Persist local audio settings changes to cloud when signed in (debounced, echo-safe)
  useEffect(() => {
    const unsubscribe = subscribeAudioSettings((nextSettings) => {
      if (skipNextAudioCloudPushRef.current) {
        skipNextAudioCloudPushRef.current = false;
        return;
      }
      const user = firebaseUserRef.current;
      if (!canWriteToCloud(user) || !user) return;
      if (audioCloudTimerRef.current !== null) {
        window.clearTimeout(audioCloudTimerRef.current);
      }
      audioCloudTimerRef.current = window.setTimeout(() => {
        void saveCloudAudioSettings(user.uid, JSON.stringify(nextSettings))
          .then(() => setLastSyncedAt(new Date().toISOString()))
          .catch(() => {});
      }, 400);
    });
    return () => {
      unsubscribe();
      if (audioCloudTimerRef.current !== null) {
        window.clearTimeout(audioCloudTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setSavedSets(loadSavedSets());
    setTelemetry(loadTelemetry());
    const storedChats = loadAssistantSessions();
    if (storedChats.length > 0) {
      setAssistantSessions(storedChats);
      setActiveAssistantSessionId(storedChats[0].id);
    } else {
      const initial = createEmptyAssistantSession('textbook', 'active', 'en');
      setAssistantSessions([initial]);
      setActiveAssistantSessionId(initial.id);
    }
  }, []);

  useEffect(() => {
    if (assistantSessions.length > 0) {
      persistAssistantSessions(assistantSessions);
    }
  }, [assistantSessions]);

  const revokeAllTtsUrls = useCallback(() => {
    ttsUrlCacheRef.current.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked object URLs
      }
    });
    ttsUrlCacheRef.current.clear();
  }, []);

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    if (speechTimeoutRef.current !== null) {
      window.clearTimeout(speechTimeoutRef.current);
      speechTimeoutRef.current = null;
    }
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
        activeAudioRef.current.src = '';
      } catch {
        // Ignore audio pause errors
      }
      activeAudioRef.current = null;
    }
    setIsLoadingAudio(false);
    setSpeakingLineIndex(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors
      }
    }
  }, []);

  const stopMicVisualizer = useCallback(() => {
    if (analyserRafRef.current !== null) {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setMicLevels(DEFAULT_MIC_LEVELS);
  }, []);

  const stopRecordingResources = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    stopMicVisualizer();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    recordingBusyRef.current = false;
    setIsRecording(false);
    setRecordingSeconds(0);
  }, [stopMicVisualizer]);

  useEffect(() => {
    return () => {
      stopSpeech();
      revokeAllTtsUrls();
      discardRecordingRef.current = true;
      stopRecordingResources();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [stopSpeech, revokeAllTtsUrls, stopRecordingResources]);

  const scrollToInput = useCallback(() => {
    document.getElementById('input-section')?.scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => textareaRef.current?.focus(), 350);
  }, []);

  const handleLoadSample = useCallback(() => {
    const nextText = SAMPLE_PARAGRAPHS[sampleIndex % SAMPLE_PARAGRAPHS.length];
    setSampleIndex((prev) => (prev + 1) % SAMPLE_PARAGRAPHS.length);
    setParagraph(nextText);
    setValidationError(null);
    setApiError(null);
    scrollToInput();
    showToast('ok', 'Loaded a sample paragraph. Click Generate to classify and study it.');
  }, [sampleIndex, scrollToInput, showToast]);

  const handleParagraphChange = useCallback((text: string) => {
    setParagraph(text);
    setValidationError((prev) => (prev ? null : prev));
    setApiError((prev) => (prev ? null : prev));
  }, []);

  const handleClear = useCallback(() => {
    setParagraph('');
    setValidationError(null);
    setApiError(null);
    textareaRef.current?.focus();
  }, []);

  const extractTextFromMedia = useCallback(
    async (kind: 'pdf' | 'image', mimeType: string, dataBase64: string) => {
      setIsExtracting(kind);
      setValidationError(null);
      setApiError(null);

      try {
        const response = await fetchWithBackoff('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind, mimeType, dataBase64 }),
        });

        const payload = await parseJsonSafe<{ text?: string; error?: string }>(response);
        if (!response.ok || !payload.text) {
          throw new Error(
            payload?.error ||
              (kind === 'pdf'
                ? 'Could not extract readable text from that PDF.'
                : 'Could not read clear text from that photo.')
          );
        }

        setParagraph(payload.text);
        showToast(
          'ok',
          kind === 'pdf'
            ? 'Extracted text from PDF. Click Generate when ready.'
            : 'Scanned text from photo. Click Generate when ready.'
        );
        scrollToInput();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Extraction failed. Please retry.';
        setApiError(msg);
        showToast('error', msg);
      } finally {
        setIsExtracting(null);
      }
    },
    [scrollToInput, showToast]
  );

  const handleUploadPdf = useCallback(
    (file: File) => {
      if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setApiError('Please select a valid PDF file.');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setApiError('PDF is too large. Please upload a PDF under 10 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          void extractTextFromMedia('pdf', 'application/pdf', reader.result);
        }
      };
      reader.onerror = () => {
        setApiError('Could not read the selected PDF file.');
      };
      reader.readAsDataURL(file);
    },
    [extractTextFromMedia]
  );

  const handleCameraCapture = useCallback(
    (dataUrl: string, mimeType: string) => {
      setIsCameraOpen(false);
      void extractTextFromMedia('image', mimeType, dataUrl);
    },
    [extractTextFromMedia]
  );

  const handleSmartScanExtracted = useCallback(
    (result: SmartScanResult) => {
      const equationSuffix =
        result.equations.length > 0
          ? `\n\nKey Equations: ${result.equations.join(' | ')}`
          : '';
      const combined = `${result.text.trim()}${equationSuffix}`.slice(0, MAX_PARAGRAPH_CHARS);
      setParagraph(combined);
      setPendingPageLabels(
        Array.from({ length: Math.max(1, result.pageCount) }, (_, idx) => `Page ${idx + 1}`)
      );
      setValidationError(null);
      setApiError(null);
      setActiveView('studio');
      showToast(
        'ok',
        `Scanned ${result.pageCount} page${result.pageCount > 1 ? 's' : ''}. Review text and click Generate.`
      );
      scrollToInput();
    },
    [scrollToInput, showToast]
  );

  const transcribeAudioBlob = useCallback(
    async (blob: Blob, mimeType: string) => {
      if (transcribeBusyRef.current) return;
      if (blob.size < 400) {
        setApiError('Recording was too short. Please speak for at least a second and try again.');
        setCanRetryVoice(false);
        return;
      }
      transcribeBusyRef.current = true;
      lastAudioRef.current = { blob, mimeType };
      setCanRetryVoice(false);
      setIsExtracting('audio');
      setValidationError(null);
      setApiError(null);

      try {
        const dataBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Could not encode recorded audio.'));
          };
          reader.onerror = () => reject(new Error('Could not read recorded audio.'));
          reader.readAsDataURL(blob);
        });

        const response = await fetchWithBackoff('/api/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mimeType,
            dataBase64,
            targetLanguage: language,
          }),
        });

        const payload = await parseJsonSafe<{
          detectedLanguage?: string;
          text?: string;
          error?: string;
        }>(response);

        if (!response.ok || !payload.text) {
          throw new Error(payload?.error || 'Could not transcribe voice input.');
        }

        lastAudioRef.current = null;
        setCanRetryVoice(false);
        setParagraph((prev) => (prev.trim() ? `${prev.trim()} ${payload.text}` : payload.text!));
        const targetLabel = LANGUAGE_MAP[language].label;
        const fromLabel = payload.detectedLanguage || 'Voice';
        showToast('ok', `Voice filled (${fromLabel} → ${targetLabel}).`);
        scrollToInput();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice transcription failed.';
        setApiError(msg);
        setCanRetryVoice(Boolean(lastAudioRef.current));
        showToast('error', msg);
      } finally {
        transcribeBusyRef.current = false;
        setIsExtracting(null);
      }
    },
    [language, scrollToInput, showToast]
  );

  const handleRetryVoice = useCallback(() => {
    const last = lastAudioRef.current;
    if (last && !transcribeBusyRef.current && !recordingBusyRef.current) {
      void transcribeAudioBlob(last.blob, last.mimeType);
    }
  }, [transcribeAudioBlob]);

  const startMicVisualizer = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      audioContextRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastUpdate = 0;

      const tick = (now: number) => {
        if (!audioContextRef.current) return;
        if (now - lastUpdate >= 70) {
          lastUpdate = now;
          analyser.getByteFrequencyData(data);
          const buckets = [1, 3, 5, 7, 9, 12, 15];
          const next = buckets.map((bin, idx) => {
            const raw = (data[bin] ?? 0) / 255;
            const pulse = 0.16 + 0.08 * Math.sin(now / 180 + idx * 0.9);
            return Math.min(1, Math.max(pulse, raw * 1.35 + 0.18));
          });
          setMicLevels(next);
        }
        analyserRafRef.current = window.requestAnimationFrame(tick);
      };
      analyserRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Gracefully keep static wave fallback if Web Audio is unavailable
    }
  }, []);

  const handleStartRecording = useCallback(async () => {
    if (recordingBusyRef.current || transcribeBusyRef.current || isRecording || isExtracting || isGenerating) {
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      const msg = 'Microphone recording is not supported in this browser. Try opening this page in Chrome or Safari.';
      setApiError(msg);
      showToast('error', msg);
      return;
    }

    recordingBusyRef.current = true;
    stopSpeech();
    setApiError(null);
    setValidationError(null);
    setCanRetryVoice(false);
    discardRecordingRef.current = false;
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (discardRecordingRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        recordingBusyRef.current = false;
        return;
      }

      mediaStreamRef.current = stream;
      startMicVisualizer(stream);

      const candidateTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4;codecs=mp4a.40.2',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const chosenMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      let recorder: MediaRecorder;
      try {
        recorder = chosenMime
          ? new MediaRecorder(stream, { mimeType: chosenMime })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        discardRecordingRef.current = true;
        stopRecordingResources();
        const msg = 'Recording was interrupted by your browser. Please try again or open in Chrome/Safari.';
        setApiError(msg);
        showToast('error', msg);
      };

      recorder.onstop = () => {
        const rawMime = recorder.mimeType || chosenMime || 'audio/webm';
        const baseMime = rawMime.split(';')[0].trim().toLowerCase() || 'audio/webm';
        const chunks = audioChunksRef.current.slice();
        const shouldDiscard = discardRecordingRef.current;
        stopRecordingResources();
        if (shouldDiscard) return;
        if (chunks.length === 0) {
          const msg = 'No audio was captured. Please hold steady, speak clearly, and try again.';
          setApiError(msg);
          showToast('error', msg);
          return;
        }
        const blob = new Blob(chunks, { type: baseMime });
        void transcribeAudioBlob(blob, baseMime);
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            const active = mediaRecorderRef.current;
            if (active && active.state !== 'inactive') {
              active.stop();
            }
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      stopRecordingResources();
      const errName = err instanceof Error ? err.name : '';
      let msg = 'Could not start microphone recording. Please check mic access and try again.';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        msg = 'Microphone permission was denied. Allow mic access in browser settings (or open directly in Chrome/Safari if using an in-app browser).';
      } else if (errName === 'SecurityError') {
        msg = 'Microphone access is blocked in this embedded/in-app browser. Open the page directly in Chrome or Safari to use Voice Input.';
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        msg = 'No microphone was found on this device.';
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        msg = 'Your microphone is currently in use by another app. Close it and try again.';
      } else if (errName === 'NotSupportedError') {
        msg = 'Audio recording is not supported on this device or browser.';
      } else if (err instanceof Error && err.message) {
        msg = err.message;
      }
      setApiError(msg);
      showToast('error', msg);
    }
  }, [isRecording, isExtracting, isGenerating, stopSpeech, startMicVisualizer, stopRecordingResources, transcribeAudioBlob, showToast]);

  const handleStopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      discardRecordingRef.current = false;
      recorder.stop();
    } else {
      stopRecordingResources();
    }
  }, [stopRecordingResources]);

  const handleCancelRecording = useCallback(() => {
    discardRecordingRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopRecordingResources();
    }
  }, [stopRecordingResources]);

  const handleGenerate = useCallback(async () => {
    if (generateBusyRef.current) return;
    const validation = validateParagraph(paragraph);
    if (!validation.valid) {
      setValidationError(validation.error);
      setApiError(null);
      return;
    }

    generateBusyRef.current = true;
    stopSpeech();
    revokeAllTtsUrls();
    setValidationError(null);
    setApiError(null);
    setCanRetryVoice(false);
    setIsGenerating(true);

    try {
      const response = await fetchWithBackoff('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraph: paragraph.trim(),
          language,
        }),
      });

      const payload = await parseJsonSafe<GeneratedMaterialResponse>(response);
      if (!response.ok || !payload.rapLines || !payload.cheatSheet || !payload.quiz) {
        throw new Error(payload?.error || 'Could not generate study material. Please try again.');
      }

      const newSet: StudySet = {
        id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        subject: payload.subject || 'General Study',
        topic: payload.topic || undefined,
        language: payload.language || language,
        summary: payload.summary || undefined,
        sourceText: paragraph.trim(),
        pageLabels: pendingPageLabels.length > 0 ? pendingPageLabels : undefined,
        createdAt: new Date().toISOString(),
        lastStudiedAt: new Date().toISOString(),
        rapLines: payload.rapLines,
        rapDiagram: payload.rapDiagram ?? null,
        cheatSheet: payload.cheatSheet,
        cheatSheetDiagrams: payload.cheatSheetDiagrams ?? [null, null, null],
        quiz: payload.quiz,
      };

      const targetTab = pendingToolTab;
      setPendingPageLabels([]);
      setPendingToolTab(null);
      setCurrentSet(newSet);
      setStudyToolTab(targetTab || 'overview');
      setQuizSelections({});
      setSavedSets((prev) => upsertSavedSet(prev, newSet));
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, false);
        pushTelemetryToCloud(next);
        return next;
      });
      pushSetToCloud(newSet);

      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);

      if (targetTab === 'story') {
        void handleGenerateStoryRef.current?.(newSet);
      } else if (targetTab === 'flashcards') {
        void handleGenerateFlashcardsRef.current?.(newSet);
      } else if (targetTab === 'mindmap') {
        void handleGenerateMindMapRef.current?.(newSet);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please retry.';
      setApiError(msg);
      showToast('error', msg);
    } finally {
      generateBusyRef.current = false;
      setIsGenerating(false);
    }
  }, [paragraph, language, pendingToolTab, pendingPageLabels, stopSpeech, revokeAllTtsUrls, showToast, pushSetToCloud, pushTelemetryToCloud]);

  const handleRegenerateRap = useCallback(async () => {
    if (!currentSet || isRegeneratingRap) return;
    stopSpeech();
    revokeAllTtsUrls();
    setIsRegeneratingRap(true);

    try {
      const response = await fetchWithBackoff('/api/regenerate/rap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: currentSet.subject,
          language: currentSet.language || 'en',
          paragraph: currentSet.sourceText,
          previousRap: currentSet.rapLines,
        }),
      });

      const payload = await parseJsonSafe<{
        rapLines?: [string, string, string, string];
        rapDiagram?: DiagramSpec | null;
      }>(response);
      if (!response.ok || !payload.rapLines) {
        throw new Error(payload?.error || 'Could not regenerate the rap right now.');
      }

      const updated: StudySet = {
        ...currentSet,
        rapLines: payload.rapLines,
        rapDiagram: payload.rapDiagram ?? currentSet.rapDiagram ?? null,
      };
      setCurrentSet(updated);
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      showToast('ok', 'Generated a fresh 4-bar rap.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to regenerate rap.');
    } finally {
      setIsRegeneratingRap(false);
    }
  }, [currentSet, isRegeneratingRap, stopSpeech, revokeAllTtsUrls, showToast]);

  const handleRegenerateNotes = useCallback(async () => {
    if (!currentSet || isRegeneratingNotes) return;
    setIsRegeneratingNotes(true);

    try {
      const response = await fetchWithBackoff('/api/regenerate/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: currentSet.subject,
          language: currentSet.language || 'en',
          paragraph: currentSet.sourceText,
          previousNotes: currentSet.cheatSheet,
        }),
      });

      const payload = await parseJsonSafe<{
        cheatSheet?: [string, string, string];
        cheatSheetDiagrams?: (DiagramSpec | null)[];
      }>(response);
      if (!response.ok || !payload.cheatSheet) {
        throw new Error(payload?.error || 'Could not regenerate cheat sheet right now.');
      }

      const updated: StudySet = {
        ...currentSet,
        cheatSheet: payload.cheatSheet,
        cheatSheetDiagrams: payload.cheatSheetDiagrams ?? currentSet.cheatSheetDiagrams,
      };
      setCurrentSet(updated);
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      showToast('ok', 'Refreshed your 3-bullet cheat sheet.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to regenerate notes.');
    } finally {
      setIsRegeneratingNotes(false);
    }
  }, [currentSet, isRegeneratingNotes, showToast]);

  const fetchServerTtsUrl = useCallback(
    async (
      cacheKey: string,
      text: string,
      targetLang: OutputLanguage,
      signal?: AbortSignal
    ): Promise<string> => {
      const cached = ttsUrlCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const response = await fetchWithBackoff('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language: targetLang }),
        signal,
      });

      const payload = await parseJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
      }>(response);

      if (!response.ok || !payload.audioBase64) {
        throw new Error(payload?.error || 'Could not generate speech audio.');
      }

      const objectUrl = base64WavToObjectUrl(payload.audioBase64, payload.mimeType || 'audio/wav');
      ttsUrlCacheRef.current.set(cacheKey, objectUrl);
      return objectUrl;
    },
    []
  );

  const playServerTtsFromLine = useCallback(
    async (setSnapshot: StudySet, startIdx: number, sessionId: number) => {
      const targetLang = setSnapshot.language || 'en';
      const abortController = new AbortController();
      ttsAbortRef.current = abortController;

      const runLine = async (idx: number) => {
        if (speechSessionRef.current !== sessionId) return;
        if (idx >= setSnapshot.rapLines.length) {
          setIsLoadingAudio(false);
          setSpeakingLineIndex(null);
          return;
        }

        const key = `${setSnapshot.id}:${targetLang}:${idx}`;
        const hasCached = ttsUrlCacheRef.current.has(key);
        if (!hasCached) setIsLoadingAudio(true);

        try {
          const url = await fetchServerTtsUrl(
            key,
            setSnapshot.rapLines[idx],
            targetLang,
            abortController.signal
          );
          if (speechSessionRef.current !== sessionId) return;

          setIsLoadingAudio(false);
          setSpeakingLineIndex(idx);

          // Prefetch next line while current line plays for gapless transitions
          const nextIdx = idx + 1;
          if (nextIdx < setSnapshot.rapLines.length) {
            const nextKey = `${setSnapshot.id}:${targetLang}:${nextIdx}`;
            if (!ttsUrlCacheRef.current.has(nextKey)) {
              void fetchServerTtsUrl(
                nextKey,
                setSnapshot.rapLines[nextIdx],
                targetLang,
                abortController.signal
              ).catch(() => {});
            }
          }

          const audio = new Audio(url);
          activeAudioRef.current = audio;

          audio.onended = () => {
            if (speechSessionRef.current !== sessionId) return;
            activeAudioRef.current = null;
            const pauseMs = idx === 1 ? 260 : 120;
            speechTimeoutRef.current = window.setTimeout(() => {
              void runLine(idx + 1);
            }, pauseMs);
          };

          audio.onerror = () => {
            if (speechSessionRef.current !== sessionId) return;
            activeAudioRef.current = null;
            setIsLoadingAudio(false);
            setSpeakingLineIndex(null);
            showToast('error', 'Could not play generated audio clip.');
          };

          await audio.play();
        } catch (err) {
          if (speechSessionRef.current !== sessionId) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setIsLoadingAudio(false);
          setSpeakingLineIndex(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'Unable to generate speech audio right now.'
          );
        }
      };

      await runLine(startIdx);
    },
    [fetchServerTtsUrl, showToast]
  );

  const handleToggleReadAloud = useCallback(() => {
    if (!currentSet) return;

    if (speakingLineIndex !== null || isLoadingAudio) {
      stopSpeech();
      return;
    }

    const sessionId = speechSessionRef.current + 1;
    speechSessionRef.current = sessionId;
    const targetLang = currentSet.language || 'en';
    const speechLang = LANGUAGE_MAP[targetLang].speechLang;

    const startPlayback = async () => {
      const voices = await loadSpeechVoicesAsync();
      if (speechSessionRef.current !== sessionId) return;

      const matchedVoice = findMatchingVoice(voices, targetLang);

      // Strict guarantee: NEVER silently substitute an English voice for Bengali or Hindi.
      if (!matchedVoice || targetLang === 'bn' || targetLang === 'hi') {
        if (!matchedVoice) {
          await playServerTtsFromLine(currentSet, 0, sessionId);
          return;
        }
      }

      const speakBrowserLine = (idx: number) => {
        if (speechSessionRef.current !== sessionId) return;
        if (idx >= currentSet.rapLines.length) {
          setSpeakingLineIndex(null);
          return;
        }

        setSpeakingLineIndex(idx);
        const utterance = new SpeechSynthesisUtterance(currentSet.rapLines[idx]);
        utterance.lang = matchedVoice.lang || speechLang;
        utterance.voice = matchedVoice;
        utterance.rate = targetLang === 'en' ? 1.04 : 0.98;
        utterance.pitch = idx === 3 ? 1.06 : 1.02;

        utterance.onend = () => {
          if (speechSessionRef.current !== sessionId) return;
          const pauseMs = idx === 1 ? 260 : 120;
          speechTimeoutRef.current = window.setTimeout(() => {
            speakBrowserLine(idx + 1);
          }, pauseMs);
        };

        utterance.onerror = () => {
          if (speechSessionRef.current !== sessionId) return;
          // Fall back automatically to server-side multilingual TTS if browser voice fails
          try {
            window.speechSynthesis.cancel();
          } catch {
            // Ignore cancel errors
          }
          void playServerTtsFromLine(currentSet, idx, sessionId);
        };

        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utterance);
        } catch {
          void playServerTtsFromLine(currentSet, idx, sessionId);
        }
      };

      speakBrowserLine(0);
    };

    void startPlayback();
  }, [currentSet, speakingLineIndex, isLoadingAudio, stopSpeech, playServerTtsFromLine]);

  const handleCopySummary = useCallback(async () => {
    if (!currentSet?.summary) return;
    const ok = await copyToClipboard(currentSet.summary);
    showToast(ok ? 'ok' : 'error', ok ? 'Textbook summary copied.' : 'Could not copy summary.');
  }, [currentSet, showToast]);

  const handleCopyRap = useCallback(async () => {
    if (!currentSet) return;
    const text = currentSet.rapLines.join('\n');
    const ok = await copyToClipboard(text);
    showToast(ok ? 'ok' : 'error', ok ? '4-line rap copied to clipboard.' : 'Could not copy rap.');
  }, [currentSet, showToast]);

  const handleCopyNotes = useCallback(async () => {
    if (!currentSet) return;
    const text = currentSet.cheatSheet.map((line) => `• ${line}`).join('\n');
    const ok = await copyToClipboard(text);
    showToast(
      ok ? 'ok' : 'error',
      ok ? '3-bullet cheat sheet copied to clipboard.' : 'Could not copy notes.'
    );
  }, [currentSet, showToast]);

  const handleSelectOption = useCallback(
    (questionId: string, option: OptionKey) => {
      if (quizSelections[questionId]) return;
      const next = { ...quizSelections, [questionId]: option };
      setQuizSelections(next);

      if (currentSet && currentSet.quiz.every((q) => Boolean(next[q.id]))) {
        const results = currentSet.quiz.map((q) => ({
          questionId: q.id,
          concept: q.concept || currentSet.topic || currentSet.subject,
          question: q.question,
          pickedOption: next[q.id],
          correctOption: q.correctOption,
          isCorrect: next[q.id] === q.correctOption,
        }));
        const score = results.filter((r) => r.isCorrect).length;
        playAudioCue(score === currentSet.quiz.length ? 'quiz_perfect' : 'quiz_complete');
        const attempt: QuizAttemptRecord = {
          id: `qa-${Date.now()}`,
          setId: currentSet.id,
          subject: currentSet.subject,
          topic: currentSet.topic || currentSet.subject,
          score,
          total: currentSet.quiz.length,
          createdAt: new Date().toISOString(),
          results,
        };
        const updated: StudySet = {
          ...currentSet,
          quizAttempts: [attempt, ...(currentSet.quizAttempts || [])].slice(0, 20),
          lastStudiedAt: new Date().toISOString(),
        };
        setCurrentSet(updated);
        setSavedSets((prevSets) => upsertSavedSet(prevSets, updated));
        setTelemetry((prevTel) => {
          const nextTel = recordStudyActivity(prevTel, true);
          pushTelemetryToCloud(nextTel);
          return nextTel;
        });
        pushSetToCloud(updated);
      } else if (currentSet) {
        const answeredQ = currentSet.quiz.find((q) => q.id === questionId);
        if (answeredQ && option === answeredQ.correctOption) {
          playAudioCue('quiz_correct');
        }
      }
    },
    [quizSelections, currentSet, pushSetToCloud, pushTelemetryToCloud]
  );

  const handleRetakeQuiz = useCallback(() => {
    setQuizSelections({});
  }, []);

  const handleGenerateStory = useCallback(async (overrideSet?: StudySet) => {
    const targetSet = overrideSet || currentSet;
    if (!targetSet || isGeneratingStory) return;
    setIsGeneratingStory(true);
    try {
      const response = await fetchWithBackoff('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraph: targetSet.sourceText,
          subject: targetSet.subject,
          language: targetSet.language || language,
        }),
      });
      const payload = await parseJsonSafe<StoryData>(response);
      if (!response.ok || !payload.scenes || !payload.conceptExplanation) {
        throw new Error(payload?.error || 'Could not generate story right now.');
      }
      const story: StoryData = {
        title: payload.title || targetSet.topic || targetSet.subject,
        estimatedSeconds: payload.estimatedSeconds || 60,
        scenes: payload.scenes,
        conceptExplanation: payload.conceptExplanation,
        language: payload.language || targetSet.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      const updated = { ...targetSet, story, lastStudiedAt: new Date().toISOString() };
      setCurrentSet((prev) => (!prev || prev.id === targetSet.id ? updated : prev));
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, false);
        pushTelemetryToCloud(next);
        return next;
      });
      showToast('ok', 'Your 60-second educational story is ready.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Story generation failed.');
    } finally {
      setIsGeneratingStory(false);
    }
  }, [currentSet, isGeneratingStory, language, showToast]);
  handleGenerateStoryRef.current = handleGenerateStory;

  const handleGenerateFlashcards = useCallback(async (overrideSet?: StudySet) => {
    const targetSet = overrideSet || currentSet;
    if (!targetSet || isGeneratingFlashcards) return;
    setIsGeneratingFlashcards(true);
    try {
      const response = await fetchWithBackoff('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraph: targetSet.sourceText,
          subject: targetSet.subject,
          language: targetSet.language || language,
        }),
      });
      const payload = await parseJsonSafe<{ flashcards?: FlashcardItem[] }>(response);
      if (!response.ok || !payload.flashcards || payload.flashcards.length === 0) {
        throw new Error(payload?.error || 'Could not generate flashcards right now.');
      }
      const updated = {
        ...targetSet,
        flashcards: payload.flashcards,
        lastStudiedAt: new Date().toISOString(),
      };
      setCurrentSet((prev) => (!prev || prev.id === targetSet.id ? updated : prev));
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, false);
        pushTelemetryToCloud(next);
        return next;
      });
      showToast('ok', `Generated ${payload.flashcards.length} spaced-repetition flashcards.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Flashcard generation failed.');
    } finally {
      setIsGeneratingFlashcards(false);
    }
  }, [currentSet, isGeneratingFlashcards, language, showToast]);
  handleGenerateFlashcardsRef.current = handleGenerateFlashcards;

  const handleRateFlashcard = useCallback(
    (cardId: string, rating: FlashcardRating) => {
      if (!currentSet || !currentSet.flashcards) return;
      const nextCards = currentSet.flashcards.map((card) =>
        card.id === cardId ? applySpacedRepetition(card, rating) : card
      );
      const updated = {
        ...currentSet,
        flashcards: nextCards,
        lastStudiedAt: new Date().toISOString(),
      };
      setCurrentSet(updated);
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, true);
        pushTelemetryToCloud(next);
        return next;
      });
    },
    [currentSet, pushSetToCloud, pushTelemetryToCloud]
  );

  const handleRateFlashcardInSet = useCallback(
    (setId: string, cardId: string, rating: FlashcardRating) => {
      setSavedSets((prev) => {
        const target = prev.find((s) => s.id === setId);
        if (!target || !target.flashcards) return prev;
        const nextCards = target.flashcards.map((card) =>
          card.id === cardId ? applySpacedRepetition(card, rating) : card
        );
        const updated = {
          ...target,
          flashcards: nextCards,
          lastStudiedAt: new Date().toISOString(),
        };
        if (currentSet?.id === setId) {
          setCurrentSet(updated);
        }
        pushSetToCloud(updated);
        return upsertSavedSet(prev, updated);
      });
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, true);
        pushTelemetryToCloud(next);
        return next;
      });
    },
    [currentSet?.id, pushSetToCloud, pushTelemetryToCloud]
  );

  const handleGenerateMindMap = useCallback(async (overrideSet?: StudySet) => {
    const targetSet = overrideSet || currentSet;
    if (!targetSet || isGeneratingMindMap) return;
    setIsGeneratingMindMap(true);
    try {
      const response = await fetchWithBackoff('/api/mindmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraph: targetSet.sourceText,
          subject: targetSet.subject,
          language: targetSet.language || language,
        }),
      });
      const payload = await parseJsonSafe<MindMapData>(response);
      if (!response.ok || !payload.root) {
        throw new Error(payload?.error || 'Could not generate mind map right now.');
      }
      const mindMap: MindMapData = {
        title: payload.title || targetSet.topic || targetSet.subject,
        root: payload.root,
        language: payload.language || targetSet.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      const updated = { ...targetSet, mindMap, lastStudiedAt: new Date().toISOString() };
      setCurrentSet((prev) => (!prev || prev.id === targetSet.id ? updated : prev));
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, false);
        pushTelemetryToCloud(next);
        return next;
      });
      showToast('ok', 'Interactive mind map generated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Mind map generation failed.');
    } finally {
      setIsGeneratingMindMap(false);
    }
  }, [currentSet, isGeneratingMindMap, language, showToast]);
  handleGenerateMindMapRef.current = handleGenerateMindMap;

  const handleGenerateVisualLab = useCallback(async () => {
    if (!currentSet || isGeneratingVisualLab) return;
    setIsGeneratingVisualLab(true);
    try {
      const response = await fetchWithBackoff('/api/visual-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraph: currentSet.sourceText,
          subject: currentSet.subject,
          language: currentSet.language || language,
        }),
      });
      const payload = await parseJsonSafe<VisualLabData>(response);
      if (!response.ok || !payload.primaryVisual || !payload.annotations) {
        throw new Error(payload?.error || 'Could not generate interactive visual right now.');
      }
      const visualLab: VisualLabData = {
        title: payload.title || currentSet.topic || currentSet.subject,
        subjectArea: payload.subjectArea || 'physics',
        primaryVisual: payload.primaryVisual,
        summary: payload.summary || currentSet.summary || '',
        formulaOrLaw: payload.formulaOrLaw,
        xAxis: payload.xAxis,
        yAxis: payload.yAxis,
        initialParams: payload.initialParams,
        annotations: payload.annotations,
        timelineEvents: payload.timelineEvents,
        language: payload.language || currentSet.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      const updated = { ...currentSet, visualLab, lastStudiedAt: new Date().toISOString() };
      setCurrentSet(updated);
      setSavedSets((prev) => upsertSavedSet(prev, updated));
      pushSetToCloud(updated);
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, false);
        pushTelemetryToCloud(next);
        return next;
      });
      showToast('ok', 'Interactive visual diagram & timeline generated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Visual lab generation failed.');
    } finally {
      setIsGeneratingVisualLab(false);
    }
  }, [currentSet, isGeneratingVisualLab, language, showToast]);

  const handleGenerateLiterature = useCallback(
    async (customPassage?: string, genreHint?: LiteraryGenre) => {
      if (isGeneratingLiterature) return;
      const isCustom = typeof customPassage === 'string' && customPassage.trim().length > 0;
      const targetText = isCustom ? customPassage.trim() : currentSet?.sourceText?.trim() || '';
      if (targetText.length < 20) {
        showToast('error', 'Please enter at least 20 characters of poem, story, or prose text.');
        return;
      }

      setIsGeneratingLiterature(true);
      setLiteratureGuardNotice(null);
      try {
        const targetLang = isCustom ? language : currentSet?.language || language;
        const response = await fetchWithBackoff('/api/literature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paragraph: targetText,
            language: targetLang,
            genreHint,
          }),
        });
        const payload = await parseJsonSafe<
          LiteratureAnalysisData & {
            guardReason?: 'vulgar' | 'wrong_subject';
            detectedSubject?: string;
            suggestedSection?: string;
          }
        >(response);
        if (!response.ok || (!payload.figuresOfSpeech && !payload.meaningBreakdown)) {
          if (payload?.guardReason) {
            setLiteratureGuardNotice({
              reason: payload.guardReason,
              message: payload.error || 'This input does not belong in Poetry & Stories.',
              detectedSubject: payload.detectedSubject,
              suggestedSection: payload.suggestedSection,
            });
          }
          throw new Error(payload?.error || 'Could not analyze literary devices right now.');
        }

        const analysis: LiteratureAnalysisData = {
          genre: payload.genre || genreHint || 'prose',
          title: payload.title || currentSet?.topic || 'Literary Analysis',
          toneAndMood: payload.toneAndMood || '',
          rhymeAndMeter: payload.rhymeAndMeter,
          centralTheme: payload.centralTheme || '',
          figuresOfSpeech: payload.figuresOfSpeech || [],
          meaningBreakdown: payload.meaningBreakdown || [],
          themesAndSymbols: payload.themesAndSymbols || [],
          vocabulary: payload.vocabulary,
          language: payload.language || targetLang,
          createdAt: payload.createdAt || new Date().toISOString(),
        };

        if (isCustom || !currentSet) {
          setCustomLiterature(analysis);
        } else {
          setCustomLiterature(undefined);
          const updated = { ...currentSet, literature: analysis, lastStudiedAt: new Date().toISOString() };
          setCurrentSet(updated);
          setSavedSets((prev) => upsertSavedSet(prev, updated));
          pushSetToCloud(updated);
        }
        setTelemetry((prev) => recordStudyActivity(prev, false));
        showToast('ok', `Detected ${analysis.figuresOfSpeech.length} figures of speech & deeper meanings.`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Literature analysis failed.');
      } finally {
        setIsGeneratingLiterature(false);
      }
    },
    [currentSet, isGeneratingLiterature, language, showToast]
  );

  const handleSolveGrammar = useCallback(
    async (input: string, topicHint: GrammarTopic) => {
      if (isSolvingGrammar) return;
      const trimmed = input.trim();
      if (trimmed.length < 10) {
        showToast('error', 'Please enter at least 10 characters of grammar questions or sentences.');
        return;
      }
      setIsSolvingGrammar(true);
      setGrammarGuardNotice(null);
      try {
        const response = await fetchWithBackoff('/api/grammar-solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            topicHint,
            language,
          }),
        });
        const payload = await parseJsonSafe<
          GrammarSolveData & {
            guardReason?: 'vulgar' | 'wrong_subject';
            detectedSubject?: string;
            suggestedSection?: string;
          }
        >(response);
        if (!response.ok || !Array.isArray(payload.items) || payload.items.length === 0) {
          if (payload?.guardReason) {
            setGrammarGuardNotice({
              reason: payload.guardReason,
              message: payload.error || 'This input does not belong in Grammar Solver.',
              detectedSubject: payload.detectedSubject,
              suggestedSection: payload.suggestedSection,
            });
          }
          throw new Error(payload?.error || 'Could not solve grammar questions right now.');
        }
        const solved: GrammarSolveData = {
          title: payload.title || 'Grammar Solutions',
          summary: payload.summary || '',
          detectedTopic: payload.detectedTopic || 'Grammar',
          items: payload.items,
          quickTips: payload.quickTips || [],
          language: payload.language || language,
          createdAt: payload.createdAt || new Date().toISOString(),
        };
        setCustomGrammar(solved);
        setTelemetry((prev) => recordStudyActivity(prev, false));
        showToast('ok', `Solved ${solved.items.length} grammar ${solved.items.length === 1 ? 'question' : 'questions'}.`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Grammar solving failed.');
      } finally {
        setIsSolvingGrammar(false);
      }
    },
    [isSolvingGrammar, language, showToast]
  );

  const handleGenerateWritingLab = useCallback(
    async (input: string, mode: WritingLabMode) => {
      if (isGeneratingWriting) return;
      const trimmed = input.trim();
      if (trimmed.length < 15) {
        showToast('error', 'Please enter at least 15 characters for the language task.');
        return;
      }
      setIsGeneratingWriting(true);
      setWritingGuardNotice(null);
      try {
        const response = await fetchWithBackoff('/api/writing-lab', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            mode,
            language,
          }),
        });
        const payload = await parseJsonSafe<
          WritingLabData & {
            guardReason?: 'vulgar' | 'wrong_subject';
            detectedSubject?: string;
            suggestedSection?: string;
          }
        >(response);
        if (!response.ok || !payload.title || !payload.overview) {
          if (payload?.guardReason) {
            setWritingGuardNotice({
              reason: payload.guardReason,
              message: payload.error || 'This input does not belong in Comprehension & Writing.',
              detectedSubject: payload.detectedSubject,
              suggestedSection: payload.suggestedSection,
            });
          }
          throw new Error(payload?.error || 'Could not generate language lab output right now.');
        }
        setCustomWriting({
          ...payload,
          title: payload.title,
          overview: payload.overview,
          mode: payload.mode || mode,
          language: payload.language || language,
          createdAt: payload.createdAt || new Date().toISOString(),
        });
        setTelemetry((prev) => recordStudyActivity(prev, false));
        showToast('ok', 'Language lab notes ready.');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Language lab request failed.');
      } finally {
        setIsGeneratingWriting(false);
      }
    },
    [isGeneratingWriting, language, showToast]
  );

  const handleGenerateHumanities = useCallback(
    async (input: string, mode: HistoryGeoTab) => {
      if (isGeneratingHumanities) return;
      const trimmed = input.trim();
      if (trimmed.length < 15) {
        showToast('error', 'Please enter at least 15 characters for the History or Geography topic.');
        return;
      }
      setIsGeneratingHumanities(true);
      setHumanitiesGuardNotice(null);
      try {
        const response = await fetchWithBackoff('/api/history-geo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            mode,
            language,
          }),
        });
        const payload = await parseJsonSafe<
          HistoryGeoData & {
            guardReason?: 'vulgar' | 'wrong_subject';
            detectedSubject?: string;
            suggestedSection?: string;
          }
        >(response);
        if (!response.ok || !payload.title || !payload.overview) {
          if (payload?.guardReason) {
            setHumanitiesGuardNotice({
              reason: payload.guardReason,
              message: payload.error || 'This input does not belong in History & Geography.',
              detectedSubject: payload.detectedSubject,
              suggestedSection: payload.suggestedSection,
            });
          }
          throw new Error(payload?.error || 'Could not generate History & Geography notes right now.');
        }
        setCustomHumanities({
          mode: payload.mode || mode,
          title: payload.title,
          eraOrRegion: payload.eraOrRegion || (mode === 'history' ? 'Historical Period' : 'Geographic Region'),
          overview: payload.overview,
          timeline: payload.timeline,
          causeEffects: Array.isArray(payload.causeEffects) ? payload.causeEffects : [],
          keyEntities: Array.isArray(payload.keyEntities) ? payload.keyEntities : [],
          comparison: payload.comparison,
          graph: payload.graph ?? null,
          recallCards: Array.isArray(payload.recallCards) ? payload.recallCards : [],
          examTips: Array.isArray(payload.examTips) ? payload.examTips : [],
          language: payload.language || language,
          createdAt: payload.createdAt || new Date().toISOString(),
        });
        setTelemetry((prev) => recordStudyActivity(prev, false));
        showToast('ok', `${mode === 'history' ? 'History' : 'Geography'} study notes ready.`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'History & Geography request failed.');
      } finally {
        setIsGeneratingHumanities(false);
      }
    },
    [isGeneratingHumanities, language, showToast]
  );

  const handleSolveCommerce = useCallback(
    async (input: string, mode: CommerceTab) => {
      if (isSolvingCommerce) return;
      const trimmed = input.trim();
      if (trimmed.length < 15) {
        showToast('error', 'Please enter at least 15 characters for the Commerce or Economics problem.');
        return;
      }
      setIsSolvingCommerce(true);
      setCommerceGuardNotice(null);
      try {
        const response = await fetchWithBackoff('/api/commerce-solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            mode,
            language,
          }),
        });
        const payload = await parseJsonSafe<
          CommerceSolveData & {
            guardReason?: 'vulgar' | 'wrong_subject';
            detectedSubject?: string;
            suggestedSection?: string;
          }
        >(response);
        if (!response.ok || !payload.title || !payload.summary) {
          if (payload?.guardReason) {
            setCommerceGuardNotice({
              reason: payload.guardReason,
              message: payload.error || 'This input does not belong in Commerce & Economics.',
              detectedSubject: payload.detectedSubject,
              suggestedSection: payload.suggestedSection,
            });
          }
          throw new Error(payload?.error || 'Could not solve this Commerce problem right now.');
        }
        setCustomCommerce({
          mode: payload.mode || mode,
          title: payload.title,
          topic: payload.topic || mode.replace('_', ' '),
          summary: payload.summary,
          journalEntries: payload.journalEntries,
          metrics: payload.metrics,
          steps: Array.isArray(payload.steps) ? payload.steps : [],
          comparison: payload.comparison,
          graph: payload.graph ?? null,
          examPoints: Array.isArray(payload.examPoints) ? payload.examPoints : [],
          language: payload.language || language,
          createdAt: payload.createdAt || new Date().toISOString(),
        });
        setTelemetry((prev) => recordStudyActivity(prev, false));
        showToast('ok', 'Commerce solution ready.');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Commerce solver request failed.');
      } finally {
        setIsSolvingCommerce(false);
      }
    },
    [isSolvingCommerce, language, showToast]
  );

  const activeAssistantSession =
    assistantSessions.find((s) => s.id === activeAssistantSessionId) ||
    assistantSessions[0] ||
    createEmptyAssistantSession('textbook', 'active', language);

  const handleUpdateAssistantSession = useCallback(
    (updater: (prev: AssistantSession) => AssistantSession) => {
      setAssistantSessions((prev) => {
        const targetId = activeAssistantSessionId || prev[0]?.id;
        const exists = prev.some((s) => s.id === targetId);
        let changedSession: AssistantSession;
        let nextList: AssistantSession[];
        if (!exists) {
          changedSession = updater(createEmptyAssistantSession('textbook', 'active', language));
          setActiveAssistantSessionId(changedSession.id);
          nextList = [changedSession, ...prev];
        } else {
          changedSession = updater(prev.find((s) => s.id === targetId)!);
          nextList = prev.map((s) => (s.id === targetId ? changedSession : s));
        }
        const user = firebaseUserRef.current;
        if (canWriteToCloud(user) && user && changedSession.messages.length > 0) {
          if (assistantCloudTimerRef.current !== null) {
            window.clearTimeout(assistantCloudTimerRef.current);
          }
          const snapshot = changedSession;
          assistantCloudTimerRef.current = window.setTimeout(() => {
            void saveCloudAssistantSession(user.uid, snapshot).catch(() => {});
          }, 1500);
        }
        return nextList;
      });
    },
    [activeAssistantSessionId, language]
  );

  const handleNewAssistantChat = useCallback(() => {
    const fresh = createEmptyAssistantSession(
      activeAssistantSession.mode,
      activeAssistantSession.selectedDocId,
      activeAssistantSession.language || language
    );
    setAssistantSessions((prev) => [fresh, ...prev].slice(0, 20));
    setActiveAssistantSessionId(fresh.id);
  }, [
    activeAssistantSession.language,
    activeAssistantSession.mode,
    activeAssistantSession.selectedDocId,
    language,
  ]);

  const handleSelectAssistantSession = useCallback((id: string) => {
    setActiveAssistantSessionId(id);
  }, []);

  const handleDeleteAssistantSession = useCallback(
    (id: string) => {
      const user = firebaseUserRef.current;
      if (canWriteToCloud(user) && user) {
        void deleteCloudAssistantSession(user.uid, id).catch(() => {});
      }
      setAssistantSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyAssistantSession('textbook', 'active', language);
          setActiveAssistantSessionId(fresh.id);
          return [fresh];
        }
        if (activeAssistantSessionId === id) {
          setActiveAssistantSessionId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeAssistantSessionId, language]
  );

  const handleClearAssistantChat = useCallback(() => {
    handleUpdateAssistantSession((prev) => ({
      ...prev,
      title: 'New Study Chat',
      messages: [],
      updatedAt: new Date().toISOString(),
    }));
    showToast('ok', 'Cleared current chat conversation.');
  }, [handleUpdateAssistantSession, showToast]);

  const handleLaunchAssistant = useCallback(
    (opts?: {
      text?: string;
      docId?: string;
      mode?: AssistantMode;
      autoSend?: boolean;
      openAsPage?: boolean;
    }) => {
      if (opts && (opts.text || opts.docId || opts.mode)) {
        setPendingAssistantLaunch({
          id: Date.now(),
          text: opts.text,
          docId: opts.docId,
          mode: opts.mode,
          autoSend: opts.autoSend,
        });
      }
      if (opts?.openAsPage) {
        setIsAssistantDrawerOpen(false);
        setActiveView('assistant');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setIsAssistantDrawerOpen(true);
      }
    },
    []
  );

  const handleGenerateWeaknessPractice = useCallback(
    async (targetSet: StudySet, weakConcepts: string[], missedQuestions: string[]) => {
      if (isGeneratingWeakness) return;
      setIsGeneratingWeakness(true);
      try {
        const response = await fetchWithBackoff('/api/weakness-practice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paragraph: targetSet.sourceText,
            language: targetSet.language || language,
            weakConcepts,
            missedQuestions,
          }),
        });
        const payload = await parseJsonSafe<WeaknessPracticeData>(response);
        if (!response.ok || !payload.recommendations || !payload.practiceQuestions) {
          throw new Error(payload?.error || 'Could not generate targeted practice right now.');
        }
        const weaknessPractice: WeaknessPracticeData = {
          recommendations: payload.recommendations,
          practiceQuestions: payload.practiceQuestions,
          generatedAt: payload.generatedAt || new Date().toISOString(),
        };
        const updated = { ...targetSet, weaknessPractice };
        setSavedSets((prev) => upsertSavedSet(prev, updated));
        pushSetToCloud(updated);
        setCurrentSet((prev) => (prev && prev.id === targetSet.id ? updated : prev));
        showToast('ok', 'Generated personalized revision plan & drill questions.');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Practice generation failed.');
      } finally {
        setIsGeneratingWeakness(false);
      }
    },
    [isGeneratingWeakness, language, showToast]
  );

  const handleSelectSaved = useCallback(
    (set: StudySet, tab: StudyToolTab = 'overview') => {
      stopSpeech();
      revokeAllTtsUrls();
      setCurrentSet(set);
      setLanguage(set.language || 'en');
      setParagraph(set.sourceText);
      setQuizSelections({});
      setValidationError(null);
      setApiError(null);
      setCanRetryVoice(false);
      setIsSavedDrawerOpen(false);
      setCustomLiterature(undefined);
      setActiveView('studio');
      setStudyToolTab(tab);
      showToast('ok', `Opened ${formatSubjectLabel(set.subject)} study set.`);
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    },
    [stopSpeech, revokeAllTtsUrls, showToast]
  );

  const handleOpenQuickTool = useCallback(
    (tab: 'story' | 'flashcards' | 'mindmap') => {
      const existing = currentSet || savedSets[0];
      if (existing) {
        handleSelectSaved(existing, tab);
        if (tab === 'story' && !existing.story) {
          void handleGenerateStoryRef.current?.(existing);
        } else if (tab === 'flashcards' && (!existing.flashcards || existing.flashcards.length === 0)) {
          void handleGenerateFlashcardsRef.current?.(existing);
        } else if (tab === 'mindmap' && !existing.mindMap) {
          void handleGenerateMindMapRef.current?.(existing);
        }
        return;
      }

      const label = tab === 'story' ? 'Story Mode' : tab === 'flashcards' ? 'Flashcards' : 'Mind Map';
      setPendingToolTab(tab);
      setActiveView('studio');
      showToast('ok', `Add text or pick a quick demo, then tap Generate to open ${label}.`);
      window.setTimeout(() => {
        document.getElementById('input-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        textareaRef.current?.focus();
      }, 120);
    },
    [currentSet, savedSets, handleSelectSaved, showToast]
  );

  const handleToggleFavorite = useCallback((id: string) => {
    setSavedSets((prev) => {
      const next = toggleFavoriteSet(prev, id);
      const updated = next.find((s) => s.id === id);
      if (updated) pushSetToCloud(updated);
      return next;
    });
    setCurrentSet((prev) => (prev && prev.id === id ? { ...prev, isFavorite: !prev.isFavorite } : prev));
  }, [pushSetToCloud]);

  const handleRenameSaved = useCallback(
    (id: string, topic: string, chapter?: string) => {
      setSavedSets((prev) => {
        const next = renameSavedSet(prev, id, topic, chapter);
        const updated = next.find((s) => s.id === id);
        if (updated) pushSetToCloud(updated);
        return next;
      });
      setCurrentSet((prev) =>
        prev && prev.id === id ? { ...prev, topic: topic.trim() || prev.topic, chapter: chapter?.trim() || undefined } : prev
      );
      showToast('ok', 'Updated book details.');
    },
    [showToast, pushSetToCloud]
  );

  const handleDeleteSaved = useCallback(
    (id: string) => {
      const user = firebaseUserRef.current;
      if (canWriteToCloud(user) && user) {
        void deleteCloudStudySet(user.uid, id).catch(() => {});
      }
      setSavedSets((prev) => removeSavedSet(prev, id));
      setCurrentSet((prev) => (prev && prev.id === id ? null : prev));
      showToast('ok', 'Removed study set from library.');
    },
    [showToast]
  );

  const handleClearSaved = useCallback(() => {
    const user = firebaseUserRef.current;
    if (canWriteToCloud(user) && user) {
      const currentIds = savedSets.map((s) => s.id);
      void Promise.allSettled(currentIds.map((id) => deleteCloudStudySet(user.uid, id)));
    }
    setSavedSets(clearAllSavedSets());
    setCurrentSet(null);
    showToast('ok', 'Cleared all saved study sets.');
  }, [savedSets, showToast]);

  const handleCompleteDailyChallenge = useCallback(() => {
    setTelemetry((prev) => {
      const next = markDailyChallengeCompleted(prev);
      pushTelemetryToCloud(next);
      return next;
    });
    showToast('ok', 'Daily challenge logged for your streak!');
  }, [showToast, pushTelemetryToCloud]);

  const handleRecordMockExamResults = useCallback(
    (attempts: QuizAttemptRecord[]) => {
      if (attempts.length === 0) return;
      const bySetId = new Map<string, QuizAttemptRecord>();
      attempts.forEach((a) => bySetId.set(a.setId, a));
      setSavedSets((prev) => {
        let next = prev;
        bySetId.forEach((attempt, setId) => {
          const target = next.find((s) => s.id === setId);
          if (!target) return;
          const updated: StudySet = {
            ...target,
            quizAttempts: [attempt, ...(target.quizAttempts || [])].slice(0, 20),
            lastStudiedAt: attempt.createdAt,
          };
          next = upsertSavedSet(next, updated);
          pushSetToCloud(updated);
        });
        return next;
      });
      setCurrentSet((prev) => {
        if (!prev) return prev;
        const attempt = bySetId.get(prev.id);
        if (!attempt) return prev;
        return {
          ...prev,
          quizAttempts: [attempt, ...(prev.quizAttempts || [])].slice(0, 20),
          lastStudiedAt: attempt.createdAt,
        };
      });
      setTelemetry((prev) => {
        const next = recordStudyActivity(prev, true);
        pushTelemetryToCloud(next);
        return next;
      });
    },
    [pushSetToCloud, pushTelemetryToCloud]
  );

  const handleDownloadPdf = useCallback(async () => {
    if (!currentSet) return;
    try {
      const { downloadStudyPdfReport } = await import('./lib/pdfExport');
      const filename = await downloadStudyPdfReport(currentSet, quizSelections);
      showToast('ok', `Downloaded ${filename}`);
    } catch {
      showToast('error', 'Could not generate the PDF report. Please try again.');
    }
  }, [currentSet, quizSelections, showToast]);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <AmbientShapesBackground />
      {showIntro && <LumenIntro onComplete={() => setShowIntro(false)} />}

      <TopHeader
        activeView={activeView}
        savedCount={savedSets.length}
        userProfile={userProfile}
        onChangeView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenSaved={() => setIsSavedDrawerOpen(true)}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
      />

      <main key={activeView} className="lumen-view-enter relative z-[1] min-w-0 flex-1 pb-16">
          {activeView === 'dashboard' && (
            <DashboardHub
              savedSets={savedSets}
              activeSet={currentSet}
              telemetry={telemetry}
              onResumeSet={(set, tab) => handleSelectSaved(set, tab)}
              onOpenQuickTool={handleOpenQuickTool}
              onNavigateView={(view) => {
                setActiveView(view);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenScanner={() => setIsCameraOpen(true)}
              onCompleteDailyChallenge={handleCompleteDailyChallenge}
              onOpenAssistant={() => handleLaunchAssistant()}
              onOpenLiterature={() => {
                setActiveView('literature');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenReactions={() => {
                setVisualWorkspaceMode('reactions');
                setActiveView('visuals');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenReference={() => {
                setVisualWorkspaceMode('reference');
                setActiveView('visuals');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenDiagrams={() => {
                setVisualWorkspaceMode('diagrams');
                setActiveView('visuals');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              highlightSubjectsSignal={highlightSubjectsSignal}
              onSubjectsHighlightDone={() => setHighlightSubjectsSignal(0)}
            />
          )}

          {activeView === 'visuals' && (
            <Suspense fallback={<ViewLoadingFallback label="Visual Labs & Reference" />}>
              <VisualsWorkspaceView
                language={language}
                initialMode={visualWorkspaceMode}
                cloudSynced={canWriteToCloud(firebaseUser)}
                cloudDiagramScoresJson={cloudDiagramScoresJson}
                onCloudDiagramScoresSave={handleSaveCloudDiagramScores}
                cloudFormulaBookmarksJson={cloudFormulaBookmarksJson}
                onCloudFormulaBookmarksSave={handleSaveCloudFormulaBookmarks}
                cloudCustomDiagrams={cloudCustomDiagrams}
                onCloudCustomDiagramSave={handleSaveCloudCustomDiagram}
                onCloudCustomDiagramDelete={handleDeleteCloudCustomDiagram}
                onNavigateView={(view) => {
                  setActiveView(view);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onAskAssistant={(prompt) =>
                  handleLaunchAssistant({
                    text: prompt,
                    docId: currentSet?.id || 'active',
                    mode: currentSet ? 'textbook' : 'general',
                    autoSend: true,
                  })
                }
                onNotify={showToast}
              />
            </Suspense>
          )}

          {activeView === 'literature' && (
            <div className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6 lg:px-8">
              <Suspense fallback={<ViewLoadingFallback label="Literature & Grammar" />}>
                <LiteratureView
                  analysis={customLiterature || currentSet?.literature}
                  grammarData={customGrammar || currentSet?.grammar}
                  writingData={customWriting || currentSet?.writingLab}
                  sourceText={currentSet?.sourceText || ''}
                  language={language}
                  isGenerating={isGeneratingLiterature}
                  isSolvingGrammar={isSolvingGrammar}
                  isGeneratingWriting={isGeneratingWriting}
                  literatureGuardNotice={literatureGuardNotice}
                  grammarGuardNotice={grammarGuardNotice}
                  writingGuardNotice={writingGuardNotice}
                  onDismissGuardNotice={(tab: LiteratureSectionTab) => {
                    if (tab === 'literature') setLiteratureGuardNotice(null);
                    else if (tab === 'grammar') setGrammarGuardNotice(null);
                    else setWritingGuardNotice(null);
                  }}
                  onNavigateView={(view) => {
                    setActiveView(view);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onGenerate={(customPassage, genreHint) =>
                    void handleGenerateLiterature(customPassage, genreHint)
                  }
                  onSolveGrammar={(input, topicHint) =>
                    void handleSolveGrammar(input, topicHint)
                  }
                  onGenerateWriting={(input, mode) =>
                    void handleGenerateWritingLab(input, mode)
                  }
                  onAskAssistant={(prompt) =>
                    handleLaunchAssistant({
                      text: prompt,
                      docId: currentSet?.id || 'active',
                      mode: currentSet ? 'textbook' : 'general',
                      autoSend: true,
                    })
                  }
                  onNotify={showToast}
                />
              </Suspense>
            </div>
          )}

          {activeView === 'humanities' && (
            <Suspense fallback={<ViewLoadingFallback label="History & Geography" />}>
              <HumanitiesDeskView
                data={customHumanities}
                sourceText={currentSet?.sourceText || ''}
                language={language}
                isGenerating={isGeneratingHumanities}
                guardNotice={humanitiesGuardNotice}
                onDismissGuardNotice={() => setHumanitiesGuardNotice(null)}
                onNavigateView={(view) => {
                  setActiveView(view);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onGenerate={(input, mode) => void handleGenerateHumanities(input, mode)}
                onAskAssistant={(prompt) =>
                  handleLaunchAssistant({
                    text: prompt,
                    docId: currentSet?.id || 'active',
                    mode: currentSet ? 'textbook' : 'general',
                    autoSend: true,
                  })
                }
                onNotify={showToast}
              />
            </Suspense>
          )}

          {activeView === 'commerce' && (
            <Suspense fallback={<ViewLoadingFallback label="Commerce & Economics" />}>
              <CommerceDeskView
                data={customCommerce}
                sourceText={currentSet?.sourceText || ''}
                language={language}
                isGenerating={isSolvingCommerce}
                guardNotice={commerceGuardNotice}
                onDismissGuardNotice={() => setCommerceGuardNotice(null)}
                onNavigateView={(view) => {
                  setActiveView(view);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSolve={(input, mode) => void handleSolveCommerce(input, mode)}
                onAskAssistant={(prompt) =>
                  handleLaunchAssistant({
                    text: prompt,
                    docId: currentSet?.id || 'active',
                    mode: currentSet ? 'textbook' : 'general',
                    autoSend: true,
                  })
                }
                onNotify={showToast}
              />
            </Suspense>
          )}

          {activeView === 'library' && (
            <LibraryView
              savedSets={savedSets}
              cloudSynced={canWriteToCloud(firebaseUser)}
              cloudNote={cloudQuickNote}
              onCloudNoteSave={handleSaveCloudQuickNote}
              onOpenSet={(set, tab) => handleSelectSaved(set, tab)}
              onAskAssistant={(set) =>
                handleLaunchAssistant({
                  docId: set.id,
                  mode: 'textbook',
                  text: `Summarize "${set.topic || formatSubjectLabel(set.subject)}" and highlight key exam formulas.`,
                })
              }
              onToggleFavorite={handleToggleFavorite}
              onRenameSet={handleRenameSaved}
              onDeleteSet={handleDeleteSaved}
              onGoToStudio={() => setActiveView('studio')}
              onNotify={showToast}
            />
          )}

          {activeView === 'exam' && (
            <Suspense fallback={<ViewLoadingFallback label="Timed Mock Exam" />}>
              <MockExamView
                savedSets={savedSets}
                onRecordExamResults={handleRecordMockExamResults}
                onNavigateLibrary={() => setActiveView('library')}
                onNotify={showToast}
              />
            </Suspense>
          )}

          {activeView === 'planner' && (
            <Suspense fallback={<ViewLoadingFallback label="Exam Revision Planner" />}>
              <ExamPlannerView
                savedSets={savedSets}
                cloudSynced={canWriteToCloud(firebaseUser)}
                cloudPlannerJson={cloudExamPlannerJson}
                onCloudPlannerSave={handleSaveCloudExamPlanner}
                onOpenSet={(set, tab) => handleSelectSaved(set, tab)}
                onStartMockExam={() => {
                  setActiveView('exam');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenReference={() => {
                  setVisualWorkspaceMode('reference');
                  setActiveView('visuals');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
                onNotify={showToast}
              />
            </Suspense>
          )}

          {activeView === 'weakness' && (
            <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
              <Suspense fallback={<ViewLoadingFallback label="My Progress" />}>
                <WeaknessDetectorView
                  savedSets={savedSets}
                  activeSet={currentSet}
                  telemetry={telemetry}
                  showFullProgress
                  cloudSynced={canWriteToCloud(firebaseUser)}
                  cloudResolvedMistakesJson={cloudResolvedMistakesJson}
                  onCloudResolvedMistakesSave={handleSaveCloudResolvedMistakes}
                  isGeneratingPractice={isGeneratingWeakness}
                  onGeneratePractice={(targetSet, weak, missed) =>
                    void handleGenerateWeaknessPractice(targetSet, weak, missed)
                  }
                  onOpenStudySet={(set) => handleSelectSaved(set, 'overview')}
                  onCompleteDailyChallenge={handleCompleteDailyChallenge}
                  onNavigateView={(view) => {
                    setActiveView(view);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onNotify={showToast}
                />
              </Suspense>
            </div>
          )}

          {activeView === 'assistant' && (
            <div className="mx-auto max-w-5xl px-3 pt-3 sm:px-6 sm:pt-6 lg:px-8">
              <LumenAssistantPanel
                variant="page"
                session={activeAssistantSession}
                sessions={assistantSessions}
                savedSets={savedSets}
                activeSet={currentSet}
                draftParagraph={paragraph}
                pendingLaunch={pendingAssistantLaunch}
                onConsumePendingLaunch={() => setPendingAssistantLaunch(null)}
                onUpdateSession={handleUpdateAssistantSession}
                onNewChat={handleNewAssistantChat}
                onSelectSession={handleSelectAssistantSession}
                onDeleteSession={handleDeleteAssistantSession}
                onClearChat={handleClearAssistantChat}
                onOpenFlashcards={(set) => handleSelectSaved(set, 'flashcards')}
                onOpenLibrary={() => setActiveView('library')}
                onGoToStudio={() => setActiveView('studio')}
                onNotify={showToast}
              />
            </div>
          )}

          {activeView === 'profile' && (
            userProfile ? (
              <ProfileView
                profile={userProfile}
                language={language}
                isSyncing={isCloudSyncing}
                lastSyncedAt={lastSyncedAt}
                onSyncNow={async () => {
                  const user = firebaseUserRef.current;
                  if (user && canWriteToCloud(user)) {
                    await syncWithCloud(user, true);
                  } else {
                    showToast('error', 'Sign in with Google to enable cloud sync.');
                  }
                }}
                onUpdateProfile={async (updated) => {
                  const user = firebaseUserRef.current;
                  if (user && canWriteToCloud(user)) {
                    await updateCloudUserProfileName(user.uid, updated.fullName, updated.photoURL);
                  }
                  setUserProfile(updated);
                  persistStoredProfile(updated);
                }}
                onLogout={async () => {
                  try {
                    if (auth.currentUser) {
                      await signOut(auth);
                    }
                  } catch {
                    // continue clearing local profile state
                  }
                  cloudHydratedRef.current = null;
                  setUserProfile(null);
                  setCloudQuickNote(null);
                  setLastSyncedAt(null);
                  persistStoredProfile(null);
                  setActiveView('studio');
                  showToast('ok', 'Signed out successfully.');
                }}
                onNotify={showToast}
              />
            ) : (
              <div className="mx-auto max-w-md px-4 py-20 text-center">
                <div className="rounded-3xl border border-rule bg-sheet p-8 shadow-sm">
                  <h2 className="font-display text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">Account Sign In Required</h2>
                  <p className="mt-2 text-xs text-ink-muted">Please sign in with Google to view your profile and enable cloud sync across devices.</p>
                  <div className="mt-6 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setAuthModalMode('login')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-4 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32] dark:hover:border-[#e68ea6] cursor-pointer"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthModalMode('signup')}
                      className="btn-glow inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
                    >
                      Continue with Google
                    </button>
                  </div>
                </div>
              </div>
            )
          )}

        {activeView === 'studio' && (
          <>
            <HeroSection
              settled={!showIntro}
              onStartClick={scrollToInput}
              onQuickSampleClick={handleLoadSample}
              onBrowseSubjectsClick={() => {
                setActiveView('dashboard');
                setHighlightSubjectsSignal((prev) => prev + 1);
              }}
            />

            {pendingToolTab && !currentSet && (
              <div className="no-print mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d4af61]/60 bg-[#f8efd6]/80 dark:bg-[#272013]/80 px-4 py-2.5 text-xs text-[#481224] dark:text-[#f8c4d1]">
                  <span className="flex items-center gap-2 font-medium">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#9c7426] dark:text-[#f0c96e]" aria-hidden="true" />
                    <span>
                      Paste a chapter or pick a quick demo below and tap <strong>Generate</strong> to open{' '}
                      <strong>
                        {pendingToolTab === 'story'
                          ? 'Story Mode'
                          : pendingToolTab === 'flashcards'
                            ? 'Flashcards'
                            : 'Mind Map'}
                      </strong>{' '}
                      automatically.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingToolTab(null)}
                    className="font-semibold text-[#641c32] dark:text-[#f4a4b8] underline-offset-2 hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <InputWorkbench
              paragraph={paragraph}
              language={language}
              validationError={validationError}
              apiError={apiError}
              isGenerating={isGenerating}
              isExtracting={isExtracting}
              isRecording={isRecording}
              recordingSeconds={recordingSeconds}
              micLevels={micLevels}
              canRetryVoice={canRetryVoice}
              textareaRef={textareaRef}
              onLanguageChange={setLanguage}
              onParagraphChange={handleParagraphChange}
              onLoadSample={handleLoadSample}
              onSelectDemoSample={(idx) => {
                const txt = SAMPLE_PARAGRAPHS[idx];
                if (txt) {
                  setParagraph(txt);
                  setValidationError(null);
                  setApiError(null);
                  scrollToInput();
                  showToast('ok', 'Loaded demo paragraph. Click Generate Learning Materials.');
                }
              }}
              onUploadPdf={handleUploadPdf}
              onOpenCamera={() => setIsCameraOpen(true)}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onCancelRecording={handleCancelRecording}
              onRetryVoice={handleRetryVoice}
              onClear={handleClear}
              onGenerate={handleGenerate}
            />

            {isGenerating && <StudySkeleton />}

            {!isGenerating && currentSet && (
              <div
                key={currentSet.id}
                ref={resultsRef}
                className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-6 sm:px-6 lg:px-8"
              >
                {/* Print-only sheet header */}
                <div className="print-only mb-5 border-b border-slate-300 dark:border-[#3c465e] pb-3">
                  <h1 className="font-display text-2xl font-bold text-ink">
                    Lumen Textbook Helper — Revision Sheet
                  </h1>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Detected Subject: {formatSubjectLabel(currentSet.subject)}
                    {currentSet.topic ? ` · Topic: ${currentSet.topic}` : ''} · Language:{' '}
                    {LANGUAGE_MAP[currentSet.language || 'en'].label} ·{' '}
                    {new Date(currentSet.createdAt).toLocaleDateString()}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <strong>Source Excerpt:</strong>{' '}
                    {currentSet.sourceText.length > 420
                      ? `${currentSet.sourceText.slice(0, 420).trim()}...`
                      : currentSet.sourceText}
                  </p>
                </div>

                {/* Study workspace toolbar */}
                <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-muted">
                    <span className="font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                      {formatSubjectLabel(currentSet.subject)}
                    </span>
                    {currentSet.topic && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-ink">{currentSet.topic}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{LANGUAGE_MAP[currentSet.language || 'en'].shortLabel}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void shareStudySetNativeOrCopy(currentSet)
                          .then((res) =>
                            showToast(
                              'ok',
                              res === 'shared'
                                ? 'Study summary shared!'
                                : 'Study summary copied to clipboard.'
                            )
                          )
                          .catch(() => showToast('error', 'Could not share study set.'));
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/55 dark:hover:bg-[#2d2415]/55 hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8] shrink-0" aria-hidden="true" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void downloadStudyShareCardPng(currentSet)
                          .then((filename) => showToast('ok', `Saved ${filename}`))
                          .catch(() => showToast('error', 'Could not generate share card image.'));
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/55 dark:hover:bg-[#2d2415]/55 hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ImageDown className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8] shrink-0" aria-hidden="true" />
                      <span>Card PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-[#d4af61] hover:bg-[#f8efd6]/55 dark:hover:bg-[#2d2415]/55 hover:text-[#641c32] dark:hover:text-[#f4a4b8] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileDown className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8] shrink-0" aria-hidden="true" />
                      <span>Download PDF Report</span>
                    </button>
                  </div>
                </div>

                {/* Unified Study Suite Tabs — All 8 features share the same document */}
                <div
                  role="tablist"
                  aria-label="Study tools for this chapter"
                  className="no-print mb-6 flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-rule bg-sheet p-1.5"
                >
                  {[
                    { id: 'overview' as StudyToolTab, label: 'Overview & Rap', icon: BookOpen },
                    { id: 'story' as StudyToolTab, label: 'Story Mode', icon: Sparkles },
                    { id: 'visuals' as StudyToolTab, label: 'Visual Lab', icon: Atom },
                    { id: 'flashcards' as StudyToolTab, label: 'Flashcards', icon: Layers },
                    { id: 'mindmap' as StudyToolTab, label: 'Mind Map', icon: GitFork },
                    { id: 'literature' as StudyToolTab, label: 'Literature & Grammar', icon: Feather },
                    { id: 'weakness' as StudyToolTab, label: 'Weakness Check', icon: Activity },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = studyToolTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStudyToolTab(tab.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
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

                {studyToolTab === 'overview' && (
                  <div className="print-stack space-y-6">
                    {currentSet.summary && (
                      <SummaryCard summary={currentSet.summary} onCopy={handleCopySummary} />
                    )}

                    <div className="print-stack grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                      <RapCard
                        rapLines={currentSet.rapLines}
                        rapDiagram={
                          currentSet.rapDiagram ??
                          currentSet.rapDiagrams?.find((d): d is DiagramSpec => Boolean(d)) ??
                          null
                        }
                        isRegenerating={isRegeneratingRap}
                        speakingLineIndex={speakingLineIndex}
                        isLoadingAudio={isLoadingAudio}
                        onToggleReadAloud={handleToggleReadAloud}
                        onRegenerate={handleRegenerateRap}
                        onCopy={handleCopyRap}
                      />

                      <CheatSheetCard
                        bullets={currentSet.cheatSheet}
                        diagrams={currentSet.cheatSheetDiagrams}
                        isRegenerating={isRegeneratingNotes}
                        onRegenerate={handleRegenerateNotes}
                        onCopy={handleCopyNotes}
                      />
                    </div>

                    <QuizSection
                      questions={currentSet.quiz}
                      selections={quizSelections}
                      onSelectOption={handleSelectOption}
                      onRetake={handleRetakeQuiz}
                      onPrint={handleDownloadPdf}
                      onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
                    />
                  </div>
                )}

                {studyToolTab === 'story' && (
                  <StoryModeView
                    story={currentSet.story}
                    language={currentSet.language || language}
                    isGenerating={isGeneratingStory}
                    onGenerate={() => void handleGenerateStory()}
                    onNotify={showToast}
                  />
                )}

                {studyToolTab === 'visuals' && (
                  <VisualLabView
                    visualLab={currentSet.visualLab}
                    subject={currentSet.subject}
                    language={currentSet.language || language}
                    isGenerating={isGeneratingVisualLab}
                    onGenerate={() => void handleGenerateVisualLab()}
                    onOpenVisualWorkspace={(nextMode) => {
                      setVisualWorkspaceMode(nextMode);
                      setActiveView('visuals');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                )}

                {studyToolTab === 'flashcards' && (
                  <FlashcardsView
                    cards={currentSet.flashcards}
                    allSets={savedSets}
                    language={currentSet.language || language}
                    isGenerating={isGeneratingFlashcards}
                    onGenerate={() => void handleGenerateFlashcards()}
                    onRateCard={handleRateFlashcard}
                    onRateCardInSet={handleRateFlashcardInSet}
                    onAskAboutCard={(prompt) =>
                      handleLaunchAssistant({
                        text: prompt,
                        docId: currentSet.id,
                        mode: 'textbook',
                        autoSend: true,
                      })
                    }
                    onNotify={showToast}
                  />
                )}

                {studyToolTab === 'mindmap' && (
                  <MindMapView
                    mindMap={currentSet.mindMap}
                    language={currentSet.language || language}
                    isGenerating={isGeneratingMindMap}
                    onGenerate={() => void handleGenerateMindMap()}
                    onNotify={showToast}
                  />
                )}

                {studyToolTab === 'literature' && (
                  <Suspense fallback={<ViewLoadingFallback label="Literature & Grammar" />}>
                    <LiteratureView
                      analysis={customLiterature || currentSet.literature}
                      grammarData={customGrammar || currentSet.grammar}
                      writingData={customWriting || currentSet.writingLab}
                      sourceText={currentSet.sourceText}
                      language={currentSet.language || language}
                      isGenerating={isGeneratingLiterature}
                      isSolvingGrammar={isSolvingGrammar}
                      isGeneratingWriting={isGeneratingWriting}
                      literatureGuardNotice={literatureGuardNotice}
                      grammarGuardNotice={grammarGuardNotice}
                      writingGuardNotice={writingGuardNotice}
                      onDismissGuardNotice={(tab: LiteratureSectionTab) => {
                        if (tab === 'literature') setLiteratureGuardNotice(null);
                        else if (tab === 'grammar') setGrammarGuardNotice(null);
                        else setWritingGuardNotice(null);
                      }}
                      onNavigateView={(view) => {
                        setActiveView(view);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      onGenerate={(customPassage, genreHint) =>
                        void handleGenerateLiterature(customPassage, genreHint)
                      }
                      onSolveGrammar={(input, topicHint) =>
                        void handleSolveGrammar(input, topicHint)
                      }
                      onGenerateWriting={(input, mode) =>
                        void handleGenerateWritingLab(input, mode)
                      }
                      onAskAssistant={(prompt) =>
                        handleLaunchAssistant({
                          text: prompt,
                          docId: currentSet.id,
                          mode: 'textbook',
                          autoSend: true,
                        })
                      }
                      onNotify={showToast}
                    />
                  </Suspense>
                )}

                {studyToolTab === 'weakness' && (
                  <Suspense fallback={<ViewLoadingFallback label="Weakness Check" />}>
                    <WeaknessDetectorView
                      savedSets={savedSets}
                      activeSet={currentSet}
                      cloudSynced={canWriteToCloud(firebaseUser)}
                      cloudResolvedMistakesJson={cloudResolvedMistakesJson}
                      onCloudResolvedMistakesSave={handleSaveCloudResolvedMistakes}
                      isGeneratingPractice={isGeneratingWeakness}
                      onGeneratePractice={(targetSet, weak, missed) =>
                        void handleGenerateWeaknessPractice(targetSet, weak, missed)
                      }
                      onOpenStudySet={() => setStudyToolTab('overview')}
                      onNotify={showToast}
                    />
                  </Suspense>
                )}
              </div>
            )}
          </>
        )}
        </main>

      {/* Floating Ask Lumen Button on the Dashboard */}
      {activeView === 'dashboard' && !isAssistantDrawerOpen && (
        <button
          type="button"
          onClick={() => handleLaunchAssistant()}
          aria-label="Open Ask Lumen"
          className="no-print fixed right-3 bottom-3.5 z-40 inline-flex h-10 items-center gap-2 rounded-full border border-[#d4af61]/75 bg-gradient-to-br from-[#641c32] to-[#481224] px-3.5 text-xs font-semibold text-[#fbf5ea] shadow-[0_14px_30px_-12px_rgba(72,18,36,0.55)] transition-all duration-150 hover:from-[#75223b] hover:to-[#54162b] hover:shadow-[0_18px_36px_-12px_rgba(72,18,36,0.65)] sm:h-auto sm:right-5 sm:bottom-20 sm:gap-2.5 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm cursor-pointer"
        >
          <AskLumenMark className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-[#e8cd8b]" />
          <span>Ask Lumen</span>
        </button>
      )}

      {/* Slide-over Ask Lumen Drawer */}
      {isAssistantDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Ask Lumen"
        >
          <div
            className="backdrop-fade fixed inset-0 bg-[#202b43]/35"
            onClick={() => setIsAssistantDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="drawer-slide-in relative z-10 h-full w-full max-w-lg border-l border-rule bg-paper p-3 shadow-2xl sm:p-4">
            <LumenAssistantPanel
              variant="drawer"
              session={activeAssistantSession}
              sessions={assistantSessions}
              savedSets={savedSets}
              activeSet={currentSet}
              draftParagraph={paragraph}
              pendingLaunch={pendingAssistantLaunch}
              onConsumePendingLaunch={() => setPendingAssistantLaunch(null)}
              onUpdateSession={handleUpdateAssistantSession}
              onNewChat={handleNewAssistantChat}
              onSelectSession={handleSelectAssistantSession}
              onDeleteSession={handleDeleteAssistantSession}
              onClearChat={handleClearAssistantChat}
              onOpenFlashcards={(set) => {
                setIsAssistantDrawerOpen(false);
                handleSelectSaved(set, 'flashcards');
              }}
              onOpenLibrary={() => {
                setIsAssistantDrawerOpen(false);
                setActiveView('library');
              }}
              onGoToStudio={() => {
                setIsAssistantDrawerOpen(false);
                setActiveView('studio');
              }}
              onNotify={showToast}
              onClose={() => setIsAssistantDrawerOpen(false)}
              onExpand={() => {
                setIsAssistantDrawerOpen(false);
                setActiveView('assistant');
              }}
            />
          </div>
        </div>
      )}

      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraCapture}
        onSmartExtracted={handleSmartScanExtracted}
      />

      <footer className="no-print relative z-[1] border-t border-rule bg-paper/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 pt-6 pb-20 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-6 sm:pr-44 lg:px-8 lg:pr-48">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="h-5 w-5 rounded-md object-cover shadow-xs"
            />
            <span className="font-display font-semibold text-ink lumen-heading-shadow">
              Lumen Textbook Helper
            </span>
            <span aria-hidden="true">·</span>
            <span>Understand. Remember. Master.</span>
          </div>
          <span>Lumen Textbook Helper · Study Companion</span>
        </div>
      </footer>

      <SavedDrawer
        isOpen={isSavedDrawerOpen}
        savedSets={savedSets}
        activeSetId={currentSet?.id ?? null}
        onClose={() => setIsSavedDrawerOpen(false)}
        onSelectSet={handleSelectSaved}
        onDeleteSet={handleDeleteSaved}
        onClearAll={handleClearSaved}
      />

      <OfflineIndicator />

      <PomodoroWidget
        defaultTaskLabel={currentSet?.topic || ''}
        onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
        onNotify={showToast}
      />

      <AudioSettingsModal
        open={isAudioSettingsOpen}
        cloudSynced={canWriteToCloud(firebaseUser)}
        onClose={() => setIsAudioSettingsOpen(false)}
        onNotify={showToast}
      />

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          language={language}
          onSuccess={(profile) => {
            setUserProfile(profile);
            setAuthModalMode(null);
          }}
          onClose={() => setAuthModalMode(null)}
          onNotify={showToast}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print animate-rise fixed right-3 left-3 bottom-16 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg sm:left-auto sm:right-4 sm:bottom-20 ${
            toast.kind === 'ok'
              ? 'border-emerald-ok/30 bg-sheet text-ink'
              : 'border-coral-err/30 bg-coral-soft text-coral-err'
          }`}
        >
          {toast.kind === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-ok" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-coral-err" aria-hidden="true" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-ink-muted hover:text-ink cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  AssistantMessage,
  AssistantMode,
  AssistantSession,
  OutputLanguage,
  QuizQuestion,
  StudySet,
  StudyTelemetry,
  TextbookDiagramData,
} from '../types/study';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const MAX_SAVED_SETS = 25;
const MAX_ASSISTANT_SESSIONS = 20;
const MAX_ASSISTANT_MESSAGES = 60;
const MAX_DATES = 120;
const MAX_QUICK_NOTE_LEN = 10000;

export interface CloudUserProfile {
  userId: string;
  fullName: string;
  email: string;
  photoURL?: string;
  createdAt: string;
  providerIds: string[];
  emailVerified: boolean;
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value : fallback;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeLanguage(lang: unknown): OutputLanguage {
  return lang === 'bn' || lang === 'hi' ? lang : 'en';
}

function stripUndefinedAndBlobs(value: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (value === undefined) return undefined;
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') {
    if (/^data:(image|audio|video)\//i.test(value) && value.length > 512) {
      return '';
    }
    return value.length > 12000 ? value.slice(0, 12000) : value;
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 120)
      .map((item) => stripUndefinedAndBlobs(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = stripUndefinedAndBlobs(v, depth + 1);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return undefined;
}

function formatCreatedAtDate(ts: unknown, fallbackIso?: string): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString().split('T')[0];
  }
  if (fallbackIso) {
    const parsed = new Date(fallbackIso);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
}

export function canWriteToCloud(user: User | null): boolean {
  return Boolean(user && user.uid && user.emailVerified);
}

/* -------------------------------------------------------------------------- */
/* User Profile (/users/{userId})                                             */
/* -------------------------------------------------------------------------- */
export async function ensureCloudUserProfile(user: User, preferredName?: string): Promise<CloudUserProfile> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const providerIds = user.providerData.map((p) => p.providerId);
  const email = (user.email || '').trim().toLowerCase();
  const fallbackName = clampString(
    (preferredName || user.displayName || email.split('@')[0] || 'Student').trim(),
    120,
    'Student'
  );
  const photoURL = user.photoURL ? clampString(user.photoURL, 500) : undefined;

  if (!user.emailVerified) {
    return {
      userId: uid,
      fullName: fallbackName,
      email,
      photoURL,
      createdAt: formatCreatedAtDate(null, user.metadata.creationTime),
      providerIds,
      emailVerified: false,
    };
  }

  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        userId: uid,
        fullName: clampString(data.fullName, 120, fallbackName),
        email: clampString(data.email, 254, email),
        photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : photoURL,
        createdAt: formatCreatedAtDate(data.createdAt, user.metadata.creationTime),
        providerIds,
        emailVerified: true,
      };
    }

    const payload: Record<string, unknown> = {
      userId: uid,
      fullName: fallbackName || 'Student',
      email,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    return {
      userId: uid,
      fullName: fallbackName || 'Student',
      email,
      photoURL,
      createdAt: new Date().toISOString().split('T')[0],
      providerIds,
      emailVerified: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudUserProfileName(uid: string, fullName: string, photoURL?: string): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = clampString(fullName.trim(), 120, 'Student');
  if (!cleanName) return;
  try {
    const ref = doc(db, 'users', uid);
    const patch: Record<string, unknown> = {
      fullName: cleanName,
      updatedAt: serverTimestamp(),
    };
    if (photoURL !== undefined) {
      patch.photoURL = clampString(photoURL, 500);
    }
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Telemetry (/users/{userId}/meta/telemetry)                                 */
/* -------------------------------------------------------------------------- */
export async function fetchCloudTelemetry(uid: string): Promise<StudyTelemetry | null> {
  const path = `users/${uid}/meta/telemetry`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'meta', 'telemetry'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      activeDates: Array.isArray(data.activeDates)
        ? data.activeDates.filter((d): d is string => typeof d === 'string').slice(0, MAX_DATES)
        : [],
      dailyChallengeCompletedDates: Array.isArray(data.dailyChallengeCompletedDates)
        ? data.dailyChallengeCompletedDates
            .filter((d): d is string => typeof d === 'string')
            .slice(0, MAX_DATES)
        : [],
      totalReviews:
        typeof data.totalReviews === 'number' && Number.isFinite(data.totalReviews)
          ? Math.max(0, Math.min(10000000, Math.round(data.totalReviews)))
          : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudTelemetry(uid: string, telemetry: StudyTelemetry): Promise<void> {
  const path = `users/${uid}/meta/telemetry`;
  const activeDates = telemetry.activeDates.filter((d) => typeof d === 'string').slice(0, MAX_DATES);
  const dailyChallengeCompletedDates = telemetry.dailyChallengeCompletedDates
    .filter((d) => typeof d === 'string')
    .slice(0, MAX_DATES);
  const totalReviews = Math.max(0, Math.min(10000000, Math.round(telemetry.totalReviews || 0)));

  try {
    const ref = doc(db, 'users', uid, 'meta', 'telemetry');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        activeDates,
        dailyChallengeCompletedDates,
        totalReviews,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        activeDates,
        dailyChallengeCompletedDates,
        totalReviews,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Study Sets (/users/{userId}/studySets/{setId})                             */
/* -------------------------------------------------------------------------- */
function serializeStudySet(uid: string, set: StudySet) {
  const safeId = sanitizeId(set.id, 'set');
  const rapLines = [0, 1, 2, 3].map((i) => clampString(set.rapLines[i], 1000, '')) as [
    string,
    string,
    string,
    string,
  ];
  const cheatSheet = [0, 1, 2].map((i) => clampString(set.cheatSheet[i], 1500, '')) as [
    string,
    string,
    string,
  ];
  const quiz = [0, 1, 2].map((i) => {
    const q = set.quiz[i];
    return stripUndefinedAndBlobs(q) as QuizQuestion;
  }) as [QuizQuestion, QuizQuestion, QuizQuestion];

  const optionalData: Record<string, unknown> = {};
  if (set.pageLabels) optionalData.pageLabels = stripUndefinedAndBlobs(set.pageLabels);
  if (set.rapDiagram !== undefined) optionalData.rapDiagram = stripUndefinedAndBlobs(set.rapDiagram);
  if (set.rapDiagrams) optionalData.rapDiagrams = stripUndefinedAndBlobs(set.rapDiagrams);
  if (set.cheatSheetDiagrams) optionalData.cheatSheetDiagrams = stripUndefinedAndBlobs(set.cheatSheetDiagrams);
  if (set.story) optionalData.story = stripUndefinedAndBlobs(set.story);
  if (set.flashcards) optionalData.flashcards = stripUndefinedAndBlobs(set.flashcards.slice(0, 60));
  if (set.mindMap) optionalData.mindMap = stripUndefinedAndBlobs(set.mindMap);
  if (set.quizAttempts) optionalData.quizAttempts = stripUndefinedAndBlobs(set.quizAttempts.slice(0, 20));
  if (set.weaknessPractice) optionalData.weaknessPractice = stripUndefinedAndBlobs(set.weaknessPractice);
  if (set.visualLab) optionalData.visualLab = stripUndefinedAndBlobs(set.visualLab);
  if (set.literature) optionalData.literature = stripUndefinedAndBlobs(set.literature);
  if (set.grammar) optionalData.grammar = stripUndefinedAndBlobs(set.grammar);
  if (set.writingLab) optionalData.writingLab = stripUndefinedAndBlobs(set.writingLab);

  const fields: Record<string, unknown> = {
    subject: clampString(set.subject.trim() || 'General Study', 100, 'General Study'),
    language: normalizeLanguage(set.language),
    sourceText: clampString(set.sourceText.trim() || ' ', 8000, ' '),
    isFavorite: Boolean(set.isFavorite),
    lastStudiedAt: clampString(set.lastStudiedAt || set.createdAt || new Date().toISOString(), 40),
    rapLines,
    cheatSheet,
    quiz,
    data: optionalData,
  };
  if (set.topic !== undefined) fields.topic = clampString(set.topic.trim(), 200);
  if (set.chapter !== undefined) fields.chapter = clampString(set.chapter.trim(), 200);
  if (set.summary !== undefined) fields.summary = clampString(set.summary.trim(), 4000);

  return { safeId, fields, createdAtIso: clampString(set.createdAt || new Date().toISOString(), 40) };
}

function deserializeStudySet(docId: string, raw: Record<string, unknown>): StudySet | null {
  if (
    typeof raw.subject !== 'string' ||
    typeof raw.sourceText !== 'string' ||
    !Array.isArray(raw.rapLines) ||
    raw.rapLines.length !== 4 ||
    !Array.isArray(raw.cheatSheet) ||
    raw.cheatSheet.length !== 3 ||
    !Array.isArray(raw.quiz) ||
    raw.quiz.length !== 3
  ) {
    return null;
  }

  const ext = (raw.data && typeof raw.data === 'object' ? raw.data : {}) as Record<string, unknown>;
  return {
    id: typeof raw.id === 'string' ? raw.id : docId,
    subject: raw.subject,
    topic: typeof raw.topic === 'string' && raw.topic ? raw.topic : undefined,
    chapter: typeof raw.chapter === 'string' && raw.chapter ? raw.chapter : undefined,
    language: normalizeLanguage(raw.language),
    summary: typeof raw.summary === 'string' && raw.summary ? raw.summary : undefined,
    sourceText: raw.sourceText,
    createdAt: typeof raw.createdAtIso === 'string' ? raw.createdAtIso : new Date().toISOString(),
    lastStudiedAt: typeof raw.lastStudiedAt === 'string' ? raw.lastStudiedAt : undefined,
    isFavorite: Boolean(raw.isFavorite),
    rapLines: raw.rapLines as [string, string, string, string],
    cheatSheet: raw.cheatSheet as [string, string, string],
    quiz: raw.quiz as [QuizQuestion, QuizQuestion, QuizQuestion],
    ...(ext.pageLabels ? { pageLabels: ext.pageLabels as StudySet['pageLabels'] } : {}),
    ...(ext.rapDiagram !== undefined ? { rapDiagram: ext.rapDiagram as StudySet['rapDiagram'] } : {}),
    ...(ext.rapDiagrams ? { rapDiagrams: ext.rapDiagrams as StudySet['rapDiagrams'] } : {}),
    ...(ext.cheatSheetDiagrams
      ? { cheatSheetDiagrams: ext.cheatSheetDiagrams as StudySet['cheatSheetDiagrams'] }
      : {}),
    ...(ext.story ? { story: ext.story as StudySet['story'] } : {}),
    ...(ext.flashcards ? { flashcards: ext.flashcards as StudySet['flashcards'] } : {}),
    ...(ext.mindMap ? { mindMap: ext.mindMap as StudySet['mindMap'] } : {}),
    ...(ext.quizAttempts ? { quizAttempts: ext.quizAttempts as StudySet['quizAttempts'] } : {}),
    ...(ext.weaknessPractice ? { weaknessPractice: ext.weaknessPractice as StudySet['weaknessPractice'] } : {}),
    ...(ext.visualLab ? { visualLab: ext.visualLab as StudySet['visualLab'] } : {}),
    ...(ext.literature ? { literature: ext.literature as StudySet['literature'] } : {}),
    ...(ext.grammar ? { grammar: ext.grammar as StudySet['grammar'] } : {}),
    ...(ext.writingLab ? { writingLab: ext.writingLab as StudySet['writingLab'] } : {}),
  };
}

export async function fetchCloudStudySets(uid: string): Promise<StudySet[]> {
  const path = `users/${uid}/studySets`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(MAX_SAVED_SETS));
    const snap = await getDocs(q);
    const items: StudySet[] = [];
    snap.forEach((docSnap) => {
      const parsed = deserializeStudySet(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (parsed) items.push(parsed);
    });
    return items.sort((a, b) =>
      (b.lastStudiedAt || b.createdAt).localeCompare(a.lastStudiedAt || a.createdAt)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudStudySet(uid: string, set: StudySet): Promise<void> {
  const { safeId, fields, createdAtIso } = serializeStudySet(uid, set);
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'studySets', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        createdAtIso,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudStudySet(uid: string, setId: string): Promise<void> {
  const safeId = sanitizeId(setId, 'set');
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studySets', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Ask Lumen Sessions (/users/{userId}/assistantSessions/{sessionId})         */
/* -------------------------------------------------------------------------- */
function serializeAssistantSession(uid: string, session: AssistantSession) {
  const safeId = sanitizeId(session.id, 'asst');
  const messages = session.messages.slice(-MAX_ASSISTANT_MESSAGES).map((m) =>
    stripUndefinedAndBlobs({
      id: clampString(m.id, 128, 'msg'),
      role: m.role === 'user' ? 'user' : 'assistant',
      content: clampString(m.content, 6000, ''),
      mode: m.mode === 'general' ? 'general' : 'textbook',
      language: normalizeLanguage(m.language),
      pageReferences: Array.isArray(m.pageReferences) ? m.pageReferences.slice(0, 12) : undefined,
      groundedInDocument: Boolean(m.groundedInDocument),
      suggestedFollowUps: Array.isArray(m.suggestedFollowUps)
        ? m.suggestedFollowUps.slice(0, 6)
        : undefined,
      createdAt: clampString(m.createdAt || new Date().toISOString(), 40),
    })
  );

  const fields = {
    title: clampString(session.title.trim() || 'New Study Chat', 160, 'New Study Chat'),
    mode: (session.mode === 'general' ? 'general' : 'textbook') as AssistantMode,
    selectedDocId: clampString(session.selectedDocId || 'active', 128, 'active'),
    language: normalizeLanguage(session.language),
    messages,
    updatedAtIso: clampString(session.updatedAt || new Date().toISOString(), 40),
  };
  return {
    safeId,
    fields,
    createdAtIso: clampString(session.createdAt || new Date().toISOString(), 40),
  };
}

export async function fetchCloudAssistantSessions(uid: string): Promise<AssistantSession[]> {
  const path = `users/${uid}/assistantSessions`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(MAX_ASSISTANT_SESSIONS)
    );
    const snap = await getDocs(q);
    const sessions: AssistantSession[] = [];
    snap.forEach((docSnap) => {
      const raw = docSnap.data() as Record<string, unknown>;
      if (typeof raw.title !== 'string' || !Array.isArray(raw.messages)) return;
      sessions.push({
        id: typeof raw.id === 'string' ? raw.id : docSnap.id,
        title: raw.title,
        mode: raw.mode === 'general' ? 'general' : 'textbook',
        selectedDocId: typeof raw.selectedDocId === 'string' ? raw.selectedDocId : 'active',
        language: normalizeLanguage(raw.language),
        messages: raw.messages as AssistantMessage[],
        createdAt: typeof raw.createdAtIso === 'string' ? raw.createdAtIso : new Date().toISOString(),
        updatedAt: typeof raw.updatedAtIso === 'string' ? raw.updatedAtIso : new Date().toISOString(),
      });
    });
    return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudAssistantSession(
  uid: string,
  session: AssistantSession
): Promise<void> {
  const { safeId, fields, createdAtIso } = serializeAssistantSession(uid, session);
  const path = `users/${uid}/assistantSessions/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'assistantSessions', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        createdAtIso,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudAssistantSession(uid: string, sessionId: string): Promise<void> {
  const safeId = sanitizeId(sessionId, 'asst');
  const path = `users/${uid}/assistantSessions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'assistantSessions', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Quick Scratch Notes (/users/{userId}/quickNotes/scratchpad)                */
/* -------------------------------------------------------------------------- */
export async function fetchCloudQuickNote(uid: string): Promise<string | null> {
  const path = `users/${uid}/quickNotes/scratchpad`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'quickNotes', 'scratchpad'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return typeof data.content === 'string' ? data.content : '';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudQuickNote(uid: string, content: string): Promise<void> {
  const path = `users/${uid}/quickNotes/scratchpad`;
  const clamped = clampString(content, MAX_QUICK_NOTE_LEN, '');
  try {
    const ref = doc(db, 'users', uid, 'quickNotes', 'scratchpad');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        content: clamped,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: 'scratchpad',
        ownerId: uid,
        content: clamped,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Synced Study Docs (/users/{userId}/quickNotes/{docId})                     */
/* Uses existing owner-isolated quickNotes rule (content string <= 10,000 B). */
/* -------------------------------------------------------------------------- */
async function fetchCloudKeyedDoc(uid: string, docId: string): Promise<string | null> {
  const safeId = sanitizeId(docId, 'doc');
  const path = `users/${uid}/quickNotes/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'quickNotes', safeId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return typeof data.content === 'string' ? data.content : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

async function saveCloudKeyedDoc(uid: string, docId: string, content: string): Promise<void> {
  const safeId = sanitizeId(docId, 'doc');
  const path = `users/${uid}/quickNotes/${safeId}`;
  const clamped = clampString(content, MAX_QUICK_NOTE_LEN, '{}');
  try {
    const ref = doc(db, 'users', uid, 'quickNotes', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        content: clamped,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        content: clamped,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const fetchCloudExamPlanner = (uid: string) => fetchCloudKeyedDoc(uid, 'exam-planner');
export const saveCloudExamPlanner = (uid: string, json: string) =>
  saveCloudKeyedDoc(uid, 'exam-planner', json);

export const fetchCloudDiagramScores = (uid: string) => fetchCloudKeyedDoc(uid, 'diagram-scores');
export const saveCloudDiagramScores = (uid: string, json: string) =>
  saveCloudKeyedDoc(uid, 'diagram-scores', json);

export const fetchCloudResolvedMistakes = (uid: string) =>
  fetchCloudKeyedDoc(uid, 'resolved-mistakes');
export const saveCloudResolvedMistakes = (uid: string, json: string) =>
  saveCloudKeyedDoc(uid, 'resolved-mistakes', json);

export const fetchCloudFormulaBookmarks = (uid: string) =>
  fetchCloudKeyedDoc(uid, 'formula-bookmarks');
export const saveCloudFormulaBookmarks = (uid: string, json: string) =>
  saveCloudKeyedDoc(uid, 'formula-bookmarks', json);

export const fetchCloudAudioSettings = (uid: string) =>
  fetchCloudKeyedDoc(uid, 'audio-settings');
export const saveCloudAudioSettings = (uid: string, json: string) =>
  saveCloudKeyedDoc(uid, 'audio-settings', json);

/* -------------------------------------------------------------------------- */
/* Custom User-Created Diagrams (/users/{userId}/quickNotes/custom-diagram-*) */
/* Each diagram lives in its own owner-isolated doc (<= 10,000 B JSON).       */
/* -------------------------------------------------------------------------- */
const CUSTOM_DIAGRAM_PREFIX = 'custom-diagram-';
const MAX_CUSTOM_DIAGRAMS = 15;

function getCustomDiagramDocId(diagramId: string): string {
  const cleaned = diagramId.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 100);
  return `${CUSTOM_DIAGRAM_PREFIX}${cleaned || Date.now()}`;
}

export async function fetchCloudCustomDiagrams(uid: string): Promise<TextbookDiagramData[]> {
  const path = `users/${uid}/quickNotes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'quickNotes'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: TextbookDiagramData[] = [];
    snap.forEach((docSnap) => {
      if (!docSnap.id.startsWith(CUSTOM_DIAGRAM_PREFIX)) return;
      const data = docSnap.data() as Record<string, unknown>;
      if (typeof data.content !== 'string') return;
      try {
        const parsed = JSON.parse(data.content) as Partial<TextbookDiagramData>;
        if (
          parsed &&
          typeof parsed.id === 'string' &&
          typeof parsed.title === 'string' &&
          Array.isArray(parsed.shapes) &&
          Array.isArray(parsed.labels)
        ) {
          items.push({
            id: parsed.id,
            title: parsed.title,
            subject: parsed.subject || 'other',
            subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : '',
            bgColor: typeof parsed.bgColor === 'string' ? parsed.bgColor : '#fdfaf3',
            shapes: parsed.shapes,
            labels: parsed.labels,
            legend: Array.isArray(parsed.legend) ? parsed.legend : undefined,
            keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
            language: normalizeLanguage(parsed.language),
            createdAt:
              typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed custom diagram doc
      }
    });
    return items
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, MAX_CUSTOM_DIAGRAMS);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function saveCloudCustomDiagram(
  uid: string,
  diagram: TextbookDiagramData
): Promise<boolean> {
  const safeId = getCustomDiagramDocId(diagram.id);
  const path = `users/${uid}/quickNotes/${safeId}`;
  const serialized = JSON.stringify(diagram);
  if (serialized.length > 9800) {
    return false;
  }
  try {
    const ref = doc(db, 'users', uid, 'quickNotes', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        content: serialized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        content: serialized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteCloudCustomDiagram(uid: string, diagramId: string): Promise<void> {
  const safeId = getCustomDiagramDocId(diagramId);
  const path = `users/${uid}/quickNotes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'quickNotes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


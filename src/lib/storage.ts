import {
  AssistantMode,
  AssistantSession,
  FlashcardItem,
  FlashcardRating,
  OutputLanguage,
  QuizAttemptRecord,
  StudySet,
  StudyTelemetry,
} from '../types/study';

const STORAGE_KEY = 'textbook-helper:saved-sets:v1';
const TELEMETRY_KEY = 'textbook-helper:telemetry:v1';
const ASSISTANT_SESSIONS_KEY = 'textbook-helper:assistant-sessions:v1';
const MAX_SAVED_SETS = 50;
const MAX_ASSISTANT_SESSIONS = 20;

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadSavedSets(): StudySet[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StudySet =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.subject === 'string' &&
          typeof item.sourceText === 'string' &&
          Array.isArray(item.rapLines) &&
          item.rapLines.length === 4 &&
          item.rapLines.every((l: unknown) => typeof l === 'string') &&
          Array.isArray(item.cheatSheet) &&
          item.cheatSheet.length === 3 &&
          item.cheatSheet.every((b: unknown) => typeof b === 'string') &&
          Array.isArray(item.quiz) &&
          item.quiz.length === 3 &&
          item.quiz.every(
            (q: unknown) =>
              Boolean(q) &&
              typeof q === 'object' &&
              typeof (q as { id?: unknown }).id === 'string' &&
              typeof (q as { question?: unknown }).question === 'string' &&
              Array.isArray((q as { options?: unknown }).options)
          )
      )
      .map((item) => ({
        ...item,
        language:
          item.language === 'en' || item.language === 'bn' || item.language === 'hi'
            ? item.language
            : 'en',
        quizAttempts: Array.isArray(item.quizAttempts)
          ? item.quizAttempts.filter(
              (a) =>
                Boolean(a) &&
                typeof a === 'object' &&
                typeof a.score === 'number' &&
                typeof a.total === 'number' &&
                Array.isArray(a.results)
            )
          : undefined,
        flashcards: Array.isArray(item.flashcards)
          ? item.flashcards.filter(
              (c) =>
                Boolean(c) &&
                typeof c === 'object' &&
                typeof c.id === 'string' &&
                typeof c.front === 'string' &&
                typeof c.back === 'string'
            )
          : undefined,
      }));
  } catch {
    return [];
  }
}

export function persistSavedSets(sets: StudySet[]): void {
  let limit = Math.min(sets.length, MAX_SAVED_SETS);
  while (limit >= 0) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sets.slice(0, limit)));
      return;
    } catch {
      if (limit === 0) return;
      // Progressively drop oldest sets if browser storage quota is full
      limit = limit > 10 ? limit - 5 : limit - 1;
    }
  }
}

export function upsertSavedSet(existing: StudySet[], next: StudySet): StudySet[] {
  const stamped: StudySet = {
    ...next,
    lastStudiedAt: next.lastStudiedAt || new Date().toISOString(),
  };
  const filtered = existing.filter((s) => s.id !== stamped.id);
  const updated = [stamped, ...filtered].slice(0, MAX_SAVED_SETS);
  persistSavedSets(updated);
  return updated;
}

export function updateSavedSetById(
  existing: StudySet[],
  id: string,
  updater: (set: StudySet) => StudySet
): StudySet[] {
  const updated = existing.map((item) => (item.id === id ? updater(item) : item));
  persistSavedSets(updated);
  return updated;
}

export function toggleFavoriteSet(existing: StudySet[], id: string): StudySet[] {
  return updateSavedSetById(existing, id, (s) => ({
    ...s,
    isFavorite: !s.isFavorite,
  }));
}

export function renameSavedSet(
  existing: StudySet[],
  id: string,
  topic: string,
  chapter?: string
): StudySet[] {
  return updateSavedSetById(existing, id, (s) => ({
    ...s,
    topic: topic.trim() || s.topic,
    chapter: chapter !== undefined ? chapter.trim() || undefined : s.chapter,
  }));
}

export function removeSavedSet(existing: StudySet[], id: string): StudySet[] {
  const updated = existing.filter((s) => s.id !== id);
  persistSavedSets(updated);
  return updated;
}

export function clearAllSavedSets(): StudySet[] {
  persistSavedSets([]);
  return [];
}

/* Telemetry (real user actions only — never fabricated) */
export function loadTelemetry(): StudyTelemetry {
  try {
    const raw = window.localStorage.getItem(TELEMETRY_KEY);
    if (!raw) {
      return { activeDates: [], dailyChallengeCompletedDates: [], totalReviews: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<StudyTelemetry>;
    return {
      activeDates: Array.isArray(parsed.activeDates)
        ? parsed.activeDates.filter((d): d is string => typeof d === 'string')
        : [],
      dailyChallengeCompletedDates: Array.isArray(parsed.dailyChallengeCompletedDates)
        ? parsed.dailyChallengeCompletedDates.filter((d): d is string => typeof d === 'string')
        : [],
      totalReviews: typeof parsed.totalReviews === 'number' ? parsed.totalReviews : 0,
    };
  } catch {
    return { activeDates: [], dailyChallengeCompletedDates: [], totalReviews: 0 };
  }
}

export function persistTelemetry(telemetry: StudyTelemetry): void {
  try {
    window.localStorage.setItem(TELEMETRY_KEY, JSON.stringify(telemetry));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordStudyActivity(current: StudyTelemetry, incrementReview = false): StudyTelemetry {
  const today = getTodayIsoDate();
  const activeDates = current.activeDates.includes(today)
    ? current.activeDates
    : [today, ...current.activeDates].slice(0, 120);
  const next: StudyTelemetry = {
    ...current,
    activeDates,
    totalReviews: incrementReview ? current.totalReviews + 1 : current.totalReviews,
  };
  persistTelemetry(next);
  return next;
}

export function markDailyChallengeCompleted(current: StudyTelemetry): StudyTelemetry {
  const today = getTodayIsoDate();
  const activeDates = current.activeDates.includes(today)
    ? current.activeDates
    : [today, ...current.activeDates].slice(0, 120);
  const dailyChallengeCompletedDates = current.dailyChallengeCompletedDates.includes(today)
    ? current.dailyChallengeCompletedDates
    : [today, ...current.dailyChallengeCompletedDates].slice(0, 120);
  const next: StudyTelemetry = {
    ...current,
    activeDates,
    dailyChallengeCompletedDates,
  };
  persistTelemetry(next);
  return next;
}

export function computeStudyStreak(activeDates: string[]): number {
  if (activeDates.length === 0) return 0;
  const set = new Set(activeDates);
  const today = new Date();
  let streak = 0;

  // Check from today backward; if user hasn't studied today yet, check starting yesterday.
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const format = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  if (!set.has(format(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(format(cursor))) return 0;
  }

  while (set.has(format(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/* SM-2 Spaced Repetition Update */
export function applySpacedRepetition(card: FlashcardItem, rating: FlashcardRating): FlashcardItem {
  const now = new Date();
  let ease = card.ease || 2.5;
  let intervalDays = card.intervalDays || 0;
  let repetitions = card.repetitions || 0;

  if (rating === 'hard') {
    repetitions = 0;
    intervalDays = 0.25; // Review again soon (~6 hours)
    ease = Math.max(1.3, ease - 0.2);
  } else if (rating === 'medium') {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 3;
    else intervalDays = Math.round(Math.max(1, intervalDays) * ease * 0.9);
    ease = Math.max(1.3, ease - 0.05);
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 3;
    else if (repetitions === 2) intervalDays = 7;
    else intervalDays = Math.round(Math.max(2, intervalDays) * ease * 1.25);
    ease = Math.min(3.2, ease + 0.12);
  }

  const dueDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    ...card,
    ease: Number(ease.toFixed(2)),
    intervalDays: Number(intervalDays.toFixed(2)),
    repetitions,
    reviews: (card.reviews || 0) + 1,
    dueAt: dueDate.toISOString(),
    lastRating: rating,
    lastReviewedAt: now.toISOString(),
  };
}

export function computeSetMasteryPercent(set: StudySet): number {
  const quizAttempts: QuizAttemptRecord[] = set.quizAttempts || [];
  const cards = set.flashcards || [];

  let weightedSum = 0;
  let totalWeight = 0;

  if (quizAttempts.length > 0) {
    // Use latest 3 attempts averaged
    const recent = quizAttempts.slice(0, 3);
    const quizAvg =
      recent.reduce((acc, a) => acc + (a.total > 0 ? (a.score / a.total) * 100 : 0), 0) /
      recent.length;
    weightedSum += quizAvg * 0.65;
    totalWeight += 0.65;
  }

  if (cards.length > 0) {
    const reviewed = cards.filter((c) => c.reviews > 0);
    if (reviewed.length > 0) {
      const cardScore =
        reviewed.reduce((acc, c) => {
          if (c.lastRating === 'easy') return acc + 100;
          if (c.lastRating === 'medium') return acc + 65;
          return acc + 25;
        }, 0) / cards.length;
      weightedSum += cardScore * 0.35;
      totalWeight += 0.35;
    }
  }

  if (totalWeight === 0) return 0;
  return Math.round(weightedSum / totalWeight);
}

/* Lumen AI Assistant Chat History Persistence */
export function createEmptyAssistantSession(
  mode: AssistantMode = 'textbook',
  selectedDocId = 'active',
  language: OutputLanguage = 'en'
): AssistantSession {
  const now = new Date().toISOString();
  return {
    id: `asst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Study Chat',
    mode,
    selectedDocId,
    language,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadAssistantSessions(): AssistantSession[] {
  try {
    const raw = window.localStorage.getItem(ASSISTANT_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is AssistantSession =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          Array.isArray(item.messages)
      )
      .map((item) => ({
        ...item,
        mode: item.mode === 'general' ? 'general' : 'textbook',
        selectedDocId: typeof item.selectedDocId === 'string' ? item.selectedDocId : 'active',
        language:
          item.language === 'en' || item.language === 'bn' || item.language === 'hi'
            ? item.language
            : 'en',
        messages: item.messages.filter(
          (m) =>
            Boolean(m) &&
            typeof m === 'object' &&
            typeof m.id === 'string' &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string'
        ),
      }));
  } catch {
    return [];
  }
}

export function persistAssistantSessions(sessions: AssistantSession[]): void {
  try {
    window.localStorage.setItem(
      ASSISTANT_SESSIONS_KEY,
      JSON.stringify(sessions.slice(0, MAX_ASSISTANT_SESSIONS))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}


import { LANGUAGE_MAP, OutputLanguage } from '../types/study';

export async function parseJsonSafe<T>(response: Response): Promise<Partial<T> & { error?: string }> {
  const raw = await response.text();
  if (!raw) {
    if (response.status === 429) {
      return { error: 'Rate limit reached. Please wait a few seconds and try again.' } as Partial<T> & { error?: string };
    }
    return {} as Partial<T> & { error?: string };
  }
  try {
    return JSON.parse(raw) as Partial<T> & { error?: string };
  } catch {
    if (response.status === 429 || /rate exceeded|too many requests|quota|RESOURCE_EXHAUSTED/i.test(raw)) {
      return { error: 'Rate limit reached. Please wait a few seconds and try again.' } as Partial<T> & { error?: string };
    }
    if (!response.ok) {
      return { error: raw.slice(0, 180).trim() } as Partial<T> & { error?: string };
    }
    return {} as Partial<T> & { error?: string };
  }
}

export async function fetchWithBackoff(
  input: RequestInfo | URL,
  init?: RequestInit,
  maxRetries = 2
): Promise<Response> {
  let attempt = 0;
  while (true) {
    let response: Response;
    try {
      response = await fetch(input, init);
    } catch (err) {
      if (init?.signal?.aborted) {
        throw err;
      }
      if (attempt < maxRetries) {
        attempt += 1;
        await new Promise((resolve) => window.setTimeout(resolve, 700 * attempt));
        continue;
      }
      const msg = err instanceof Error ? err.message : '';
      if (/failed to fetch|networkerror|load failed/i.test(msg)) {
        throw new Error(
          'Could not reach the server. Please check your internet connection and try again.'
        );
      }
      throw err;
    }
    const shouldRetry = response.status === 429 || response.status === 503;
    if (!shouldRetry || attempt >= maxRetries || init?.signal?.aborted) {
      return response;
    }

    const retryAfterHeader = response.headers.get('retry-after');
    const parsedRetrySec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
    const baseDelay =
      Number.isFinite(parsedRetrySec) && parsedRetrySec > 0
        ? Math.min(parsedRetrySec * 1000, 5000)
        : 900 * Math.pow(2, attempt);
    const jitter = Math.floor(Math.random() * 350);
    const delayMs = baseDelay + jitter;
    attempt += 1;

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        init?.signal?.removeEventListener('abort', onAbort);
        resolve();
      }, delayMs);
      const onAbort = () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      init?.signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
}

export function loadSpeechVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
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

export function findMatchingVoice(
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

export function base64WavToObjectUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}

export async function fetchTtsObjectUrl(
  text: string,
  language: OutputLanguage,
  cache: Map<string, string>,
  cacheKey: string,
  signal?: AbortSignal
): Promise<string> {
  const existing = cache.get(cacheKey);
  if (existing) return existing;

  const response = await fetchWithBackoff('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 1180), language }),
    signal,
  });

  const payload = await parseJsonSafe<{ audioBase64?: string; mimeType?: string }>(response);
  if (!response.ok || !payload.audioBase64) {
    throw new Error(payload?.error || 'Could not generate speech audio.');
  }

  const url = base64WavToObjectUrl(payload.audioBase64, payload.mimeType || 'audio/wav');
  cache.set(cacheKey, url);
  return url;
}

export function getSpeechBcp47(language: OutputLanguage): string {
  return LANGUAGE_MAP[language].speechLang;
}

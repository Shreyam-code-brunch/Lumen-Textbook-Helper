export const MIN_PARAGRAPH_CHARS = 50;
export const MAX_PARAGRAPH_CHARS = 3000;
export const MIN_WORD_COUNT = 10;

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

const LETTER_REGEX = /\p{L}/u;
const GLOBAL_LETTER_REGEX = /\p{L}/gu;
const NON_WORD_CLEAN_REGEX = /[^\p{L}\p{M}]/gu;

export function validateParagraph(raw: string): ValidationResult {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      valid: false,
      error: 'Please paste a textbook paragraph before generating study material.',
    };
  }

  if (trimmed.length > MAX_PARAGRAPH_CHARS) {
    return {
      valid: false,
      error: `Paragraph is too long (${trimmed.length} / ${MAX_PARAGRAPH_CHARS} characters). Please shorten it to a single section.`,
    };
  }

  if (trimmed.length < MIN_PARAGRAPH_CHARS) {
    return {
      valid: false,
      error: `That looks a bit short (${trimmed.length} characters). Paste at least ${MIN_PARAGRAPH_CHARS} characters from a paragraph for accurate notes and quiz questions.`,
    };
  }

  const words = trimmed.split(/\s+/).filter((w) => LETTER_REGEX.test(w));
  if (words.length < MIN_WORD_COUNT) {
    return {
      valid: false,
      error: `Please enter at least ${MIN_WORD_COUNT} meaningful words so the rap, cheat sheet, and quiz stay grounded in real concepts.`,
    };
  }

  const letterChars = (trimmed.match(GLOBAL_LETTER_REGEX) ?? []).length;
  const nonSpaceChars = trimmed.replace(/\s+/g, '').length;
  if (nonSpaceChars > 0 && letterChars / nonSpaceChars < 0.45) {
    return {
      valid: false,
      error: 'This text contains too many symbols or numbers without enough words. Please paste a readable passage.',
    };
  }

  const uniqueWords = new Set(
    words.map((w) => w.toLowerCase().replace(NON_WORD_CLEAN_REGEX, '')).filter(Boolean)
  );
  if (uniqueWords.size < 6) {
    return {
      valid: false,
      error: 'The paragraph repeats too few distinct words. Paste an actual passage with key ideas and facts.',
    };
  }

  return { valid: true, error: null };
}

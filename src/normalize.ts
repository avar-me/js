import type { DictionaryEntry } from "./types.js";

/** Нормализация аварского текста для поиска. */
export function normalizeForm(form: string): string {
  return form.trim().toLowerCase();
}

/** Разделители слов в аварском тексте. */
const WORD_BOUNDARY = /[^\p{L}\p{M}\p{N}'\-]+/u;

export function tokenizeAt(text: string, position: number): { word: string; start: number; end: number } | null {
  if (position < 0 || position > text.length) return null;

  let start = position;
  let end = position;

  while (start > 0 && !WORD_BOUNDARY.test(text[start - 1]!)) {
    start--;
  }
  while (end < text.length && !WORD_BOUNDARY.test(text[end]!)) {
    end++;
  }

  const word = text.slice(start, end);
  if (!word || WORD_BOUNDARY.test(word)) return null;

  return { word, start, end };
}

export function primaryTranslation(entry: DictionaryEntry): string {
  for (const sense of entry.senses ?? []) {
    if (sense.text) return sense.text;
    if (sense.comment) return sense.comment;
  }
  if (entry.see_also?.length) {
    return `→ ${entry.see_also.map((s) => s.target).join(", ")}`;
  }
  return entry.word;
}

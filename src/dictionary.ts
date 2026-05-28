import type {
  AttachOptions,
  CompiledDictionary,
  DictionaryEntry,
  DictionaryOptions,
  HintContext,
  LookupResult,
  SuggestOptions,
  SuggestResult,
} from "./types.js";
import { normalizeForm, primaryTranslation, tokenizeAt } from "./normalize.js";
import { createTooltip, type TooltipController } from "./ui/tooltip.js";

export class Dictionary {
  private data: CompiledDictionary;
  private tooltipControllers = new WeakMap<HTMLElement, TooltipController>();

  private constructor(data: CompiledDictionary) {
    this.data = data;
  }

  static async create(options: DictionaryOptions = {}): Promise<Dictionary> {
    let data = options.data;

    if (!data) {
      const url = options.url ?? new URL("./dictionary.json", import.meta.url).href;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load dictionary: ${response.status} ${response.statusText}`);
      }
      data = (await response.json()) as CompiledDictionary;
    }

    return new Dictionary(data);
  }

  get size(): number {
    return this.data.entries.length;
  }

  lookup(word: string): LookupResult {
    const normalized = normalizeForm(word);
    const indices = this.data.formIndex[normalized] ?? [];
    const entries = indices.map((i) => this.data.entries[i]!);

    return { query: word, entries };
  }

  lookupAt(text: string, position: number): LookupResult | null {
    const token = tokenizeAt(text, position);
    if (!token?.word) return null;

    const result = this.lookup(token.word);
    if (!result.entries.length) return null;

    return result;
  }

  suggest(prefix: string, options: SuggestOptions = {}): SuggestResult[] {
    const limit = options.limit ?? 10;
    const normalized = normalizeForm(prefix);
    if (!normalized) return [];

    const words = this.data.prefixIndex;
    let lo = 0;
    let hi = words.length;

    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (words[mid]! < normalized) lo = mid + 1;
      else hi = mid;
    }

    const results: SuggestResult[] = [];
    for (let i = lo; i < words.length && results.length < limit; i++) {
      const word = words[i]!;
      if (!word.startsWith(normalized)) break;

      const entryIndices = this.data.formIndex[word] ?? [];
      const previewEntry = entryIndices.length ? this.data.entries[entryIndices[0]!] : undefined;

      results.push({
        word,
        preview: previewEntry ? primaryTranslation(previewEntry) : word,
        entryIndices,
      });
    }

    return results;
  }

  attach(element: HTMLInputElement | HTMLTextAreaElement, options: AttachOptions = {}): () => void {
    const debounceMs = options.debounce ?? 150;
    const minWordLength = options.minWordLength ?? 1;
    const mode = options.mode ?? "word";
    const useTooltip = options.tooltip !== false;

    let tooltip: TooltipController | undefined;
    if (useTooltip) {
      tooltip = createTooltip();
      this.tooltipControllers.set(element, tooltip);
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const update = () => {
      const pos = element.selectionStart ?? element.value.length;
      const token = tokenizeAt(element.value, pos);
      const word = token?.word ?? "";

      if (!word || word.length < minWordLength) {
        options.onHint?.(null, makeContext(element, word, token?.start ?? pos, token?.end ?? pos));
        tooltip?.hide();
        return;
      }

      const result =
        mode === "prefix" && word.length >= 1
          ? this.lookupWithSuggestions(word, token!)
          : this.lookup(word);

      const hasEntries = result.entries.length > 0;
      const context = makeContext(element, word, token!.start, token!.end);

      options.onHint?.(hasEntries ? result : null, context);

      if (tooltip && hasEntries) {
        tooltip.show(context.rect, result.entries);
      } else {
        tooltip?.hide();
      }
    };

    const scheduleUpdate = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(update, debounceMs);
    };

    const onInput = () => scheduleUpdate();
    const onKeyUp = (e: Event) => {
      const key = (e as KeyboardEvent).key;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)) {
        scheduleUpdate();
      }
    };
    const onClick = () => scheduleUpdate();
    const onBlur = () => {
      setTimeout(() => tooltip?.hide(), 120);
    };

    element.addEventListener("input", onInput);
    element.addEventListener("keyup", onKeyUp);
    element.addEventListener("click", onClick);
    element.addEventListener("blur", onBlur);

    return () => {
      if (timer) clearTimeout(timer);
      element.removeEventListener("input", onInput);
      element.removeEventListener("keyup", onKeyUp);
      element.removeEventListener("click", onClick);
      element.removeEventListener("blur", onBlur);
      tooltip?.destroy();
      this.tooltipControllers.delete(element);
    };
  }

  private lookupWithSuggestions(
    word: string,
    token: { word: string; start: number; end: number },
  ): LookupResult {
    const exact = this.lookup(word);
    if (exact.entries.length) return exact;

    const suggestions = this.suggest(word, { limit: 5 });
    const seen = new Set<number>();
    const entries: DictionaryEntry[] = [];

    for (const s of suggestions) {
      for (const idx of s.entryIndices) {
        if (!seen.has(idx)) {
          seen.add(idx);
          entries.push(this.data.entries[idx]!);
        }
      }
    }

    return { query: token.word, entries };
  }
}

function makeContext(
  element: HTMLElement,
  word: string,
  wordStart: number,
  wordEnd: number,
): HintContext {
  const rect = getCaretRect(element as HTMLInputElement | HTMLTextAreaElement, wordStart, wordEnd);
  return { element, word, wordStart, wordEnd, rect };
}

function getCaretRect(
  element: HTMLInputElement | HTMLTextAreaElement,
  wordStart: number,
  wordEnd: number,
): DOMRect {
  if (element instanceof HTMLTextAreaElement) {
    return getTextareaWordRect(element, wordStart, wordEnd);
  }

  return getInputWordRect(element, wordStart, wordEnd);
}

function getInputWordRect(
  element: HTMLInputElement,
  wordStart: number,
  wordEnd: number,
): DOMRect {
  const mirror = document.createElement("div");
  const style = window.getComputedStyle(element);

  mirror.style.cssText = `
    position: absolute;
    visibility: hidden;
    white-space: pre;
    pointer-events: none;
    top: 0;
    left: -9999px;
  `;

  for (const prop of [
    "font",
    "fontSize",
    "fontFamily",
    "fontWeight",
    "letterSpacing",
    "padding",
    "border",
    "boxSizing",
  ] as const) {
    mirror.style[prop] = style[prop];
  }

  const before = element.value.slice(0, wordStart);
  const word = element.value.slice(wordStart, wordEnd);
  mirror.textContent = before;
  const wordSpan = document.createElement("span");
  wordSpan.textContent = word || " ";
  mirror.appendChild(wordSpan);

  document.body.appendChild(mirror);
  const spanRect = wordSpan.getBoundingClientRect();
  const inputRect = element.getBoundingClientRect();
  document.body.removeChild(mirror);

  return new DOMRect(
    inputRect.left + spanRect.left - element.scrollLeft,
    inputRect.top + spanRect.top - element.scrollTop,
    spanRect.width,
    spanRect.height || parseFloat(style.lineHeight) || 20,
  );
}

function getTextareaWordRect(
  textarea: HTMLTextAreaElement,
  wordStart: number,
  wordEnd: number,
): DOMRect {
  const div = document.createElement("div");
  const style = window.getComputedStyle(textarea);

  div.style.cssText = `
    position: absolute;
    visibility: hidden;
    white-space: pre-wrap;
    word-wrap: break-word;
    overflow: hidden;
    top: 0;
    left: -9999px;
    width: ${textarea.clientWidth}px;
  `;

  for (const prop of [
    "font",
    "fontSize",
    "fontFamily",
    "fontWeight",
    "lineHeight",
    "letterSpacing",
    "padding",
    "border",
    "boxSizing",
  ] as const) {
    div.style[prop] = style[prop];
  }

  const text = textarea.value;
  div.textContent = text.slice(0, wordStart);
  const marker = document.createElement("span");
  marker.textContent = text.slice(wordStart, wordEnd) || " ";
  div.appendChild(marker);

  document.body.appendChild(div);
  const markerRect = marker.getBoundingClientRect();
  const textareaRect = textarea.getBoundingClientRect();
  document.body.removeChild(div);

  return new DOMRect(
    textareaRect.left + markerRect.left - textarea.scrollLeft,
    textareaRect.top + markerRect.top - textarea.scrollTop,
    markerRect.width,
    markerRect.height || parseFloat(style.lineHeight) || 20,
  );
}

export async function createDictionary(options?: DictionaryOptions): Promise<Dictionary> {
  return Dictionary.create(options);
}

export { normalizeForm, primaryTranslation, tokenizeAt, transliterateInput } from "./normalize.js";
export type * from "./types.js";

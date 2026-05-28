export interface Example {
  av: string;
  ru: string;
  comment?: string;
  labels?: string[];
}

export interface Sense {
  text?: string;
  comment?: string;
  labels?: string[];
  examples?: Example[];
  masdarfrom?: string;
  genitivefrom?: string;
  pluralfor?: string;
}

export interface SeeAlso {
  target: string;
  kind: string;
  link_helper?: string;
}

export interface DictionaryEntry {
  word: string;
  forms?: string[];
  stem?: string;
  stress?: number;
  senses?: Sense[];
  see_also?: SeeAlso[];
  gender_forms?: string[];
  labels?: string[];
}

export interface CompiledDictionary {
  entries: DictionaryEntry[];
  formIndex: Record<string, number[]>;
  prefixIndex: string[];
}

export interface LookupResult {
  query: string;
  entries: DictionaryEntry[];
}

export interface SuggestResult {
  word: string;
  preview: string;
  entryIndices: number[];
}

export interface SuggestOptions {
  limit?: number;
}

export interface AttachOptions {
  /** Задержка перед показом подсказки, мс */
  debounce?: number;
  /** Минимальная длина слова для подсказки */
  minWordLength?: number;
  /** Показывать подсказки при вводе (prefix) или только для целых слов */
  mode?: "word" | "prefix";
  /** Колбэк при изменении активного слова */
  onHint?: (result: LookupResult | null, context: HintContext) => void;
  /** Встроенный tooltip (по умолчанию true) */
  tooltip?: boolean;
}

export interface HintContext {
  element: HTMLElement;
  word: string;
  wordStart: number;
  wordEnd: number;
  rect: DOMRect;
}

export interface DictionaryOptions {
  /** URL или путь к скомпилированному dictionary.json */
  url?: string;
  /** Уже загруженные данные словаря */
  data?: CompiledDictionary;
}

# @avar/dict

Встраиваемая JavaScript-библиотека аварско-русского словаря. Позволяет добавить на сайт подсказки перевода при вводе текста: tooltip над словом, автодополнение по префиксу, программный API для своих интерфейсов.

**Демо:** [https://js.avar.me](https://js.avar.me)  
**Репозиторий:** [github.com/avar-me/js](https://github.com/avar-me/js)

---

## Быстрый старт (CDN)

Подключите библиотеку с GitHub Pages — файлы доступны по адресу `https://js.avar.me`:

```html
<textarea id="editor" placeholder="Введите текст на аварском…"></textarea>

<script type="module">
  import { createDictionary } from "https://js.avar.me/dist/index.js";

  const dict = await createDictionary({
    url: "https://js.avar.me/dist/dictionary.json",
  });

  dict.attach(document.getElementById("editor"), {
    mode: "prefix", // подсказки по мере набора
  });
</script>
```

После загрузки словаря (~13 MB, один раз) над текущим словом появится tooltip с переводом, примерами и ссылками «см. также».

### Доступные URL

| Файл | URL |
|------|-----|
| ES-модуль | `https://js.avar.me/dist/index.js` |
| CommonJS | `https://js.avar.me/dist/index.cjs` |
| Типы TypeScript | `https://js.avar.me/dist/index.d.ts` |
| Словарь (JSON) | `https://js.avar.me/dist/dictionary.json` |

---

## Установка через npm

Для проектов со сборщиком (Vite, Webpack и т.д.):

```bash
npm install @avar/dict
```

```javascript
import { createDictionary } from "@avar/dict";

const dict = await createDictionary({
  url: "/assets/dictionary.json", // скопируйте из node_modules/@avar/dict/dist/
});
```

Или загрузите словарь с CDN:

```javascript
const dict = await createDictionary({
  url: "https://js.avar.me/dist/dictionary.json",
});
```

---

## API

### `createDictionary(options?)`

Создаёт и загружает экземпляр словаря.

```typescript
interface DictionaryOptions {
  /** URL скомпилированного dictionary.json */
  url?: string;
  /** Уже загруженные данные (без fetch) */
  data?: CompiledDictionary;
}
```

```javascript
const dict = await createDictionary({
  url: "https://js.avar.me/dist/dictionary.json",
});

console.log(dict.size); // 22842
```

---

### `dict.lookup(word)`

Точный поиск по слову или словоформе. Возвращает все подходящие статьи (омонимы вроде «а» дают несколько результатов).

```javascript
const { query, entries } = dict.lookup("аб");
// entries[0].senses[0].text → "это этот, эта, это"
```

---

### `dict.suggest(prefix, options?)`

Автодополнение по префиксу — для выпадающих списков и IDE-подобных подсказок.

```javascript
const results = dict.suggest("аба", { limit: 10 });
// [{ word: "аба", preview: "вот этот, вот эта, вот это", entryIndices: [...] }, ...]
```

---

### `dict.lookupAt(text, position)`

Находит слово под курсором и ищет его в словаре.

```javascript
const result = dict.lookupAt("аб дир къалам буго", 1);
// result.entries[0].word → "аб"
```

---

### `dict.attach(element, options?)`

Привязывает подсказки к `<input>` или `<textarea>`. Возвращает функцию `detach()` для отключения.

```javascript
const detach = dict.attach(textarea, {
  mode: "prefix",       // "word" | "prefix"
  debounce: 150,        // задержка, мс
  minWordLength: 1,
  tooltip: true,        // встроенный popup (по умолчанию true)
  onHint(result, ctx) {
    // result — LookupResult | null
    // ctx — { element, word, wordStart, wordEnd, rect }
  },
});

// позже:
detach();
```

| Параметр | По умолчанию | Описание |
|----------|--------------|----------|
| `mode` | `"word"` | `"word"` — только точные совпадения; `"prefix"` — подсказки по мере набора |
| `debounce` | `150` | Задержка перед обновлением подсказки, мс |
| `minWordLength` | `1` | Минимальная длина слова |
| `tooltip` | `true` | Показывать встроенный tooltip |
| `onHint` | — | Колбэк для своего UI (панель, sidebar, dropdown) |

---

## Примеры

### Свой UI без tooltip

```javascript
dict.attach(editor, {
  tooltip: false,
  mode: "prefix",
  onHint(result, ctx) {
    const panel = document.getElementById("translations");
    if (!result?.entries.length) {
      panel.textContent = ctx.word ? `«${ctx.word}» не найдено` : "";
      return;
    }
    panel.innerHTML = result.entries
      .map((e) => {
        const tr = e.senses?.find((s) => s.text)?.text ?? "";
        return `<b>${e.word}</b> — ${tr}`;
      })
      .join("<br>");
  },
});
```

### Выпадающий список suggestions

```javascript
input.addEventListener("input", () => {
  const word = getCurrentWord(input);
  const items = dict.suggest(word, { limit: 8 });
  renderDropdown(items);
});
```

### React (headless)

```jsx
import { useEffect, useRef, useState } from "react";
import { createDictionary } from "@avar/dict";

function AvarEditor() {
  const ref = useRef(null);
  const [dict, setDict] = useState(null);
  const [hint, setHint] = useState("");

  useEffect(() => {
    createDictionary({ url: "https://js.avar.me/dist/dictionary.json" })
      .then(setDict);
  }, []);

  useEffect(() => {
    if (!dict || !ref.current) return;
    return dict.attach(ref.current, {
      tooltip: false,
      mode: "prefix",
      onHint(result) {
        if (!result?.entries.length) {
          setHint("");
          return;
        }
        const e = result.entries[0];
        setHint(e.senses?.find((s) => s.text)?.text ?? "");
      },
    });
  }, [dict]);

  return (
    <>
      <textarea ref={ref} />
      {hint && <p>{hint}</p>}
    </>
  );
}
```

---

## Формат данных

Исходный словарь — `dictionary.jsonl` (по одной JSON-статье на строку). При сборке создаётся `dist/dictionary.json` с индексами:

- `entries` — массив статей
- `formIndex` — форма → индексы статей
- `prefixIndex` — отсортированный список форм для автодополнения

Индекс строится по полям `word`, `forms`, `gender_forms` и `stem`.

---

## Ввод с обычной клавиатуры (палочка)

На большинстве раскладок нет буквы **ӏ** (палочка), поэтому её часто набирают цифрой **`1`** после согласной. Библиотека автоматически нормализует такой ввод при поиске:

| Ввод | Ищется как |
|------|------------|
| `бет1` | `бетӏ` |
| `бет1ер` | `бетӏер` → «голова» |
| `к1` | `кӏ` |
| `г1` | `гӏ` |

Также распознаются заменители: `I`, `i`, `\|`, `l`, `'`, римское `Ⅰ`.

```javascript
dict.lookup("бет1ер"); // → статья «бетӏер»
dict.suggest("бет1");  // → бетӏер, бетӏаризе, …
```

Нормализация включена во все методы: `lookup`, `suggest`, `lookupAt`, `attach`.

---

## Разработка

```bash
git clone git@github.com:avar-me/js.git
cd js
npm install
npm run build      # dist/index.js + dist/dictionary.json
npm run dev        # watch-режим для библиотеки
npm run typecheck
```

Локальное демо:

```bash
npx serve .
# открыть http://localhost:3000/site/
```

---

## Публикация на js.avar.me

Сайт деплоится автоматически через GitHub Actions при push в `main`.

### 1. Настройка GitHub Pages

В репозитории **Settings → Pages → Build and deployment**:

- **Source:** GitHub Actions

### 2. DNS

Добавьте CNAME-запись у регистратора домена `avar.me`:

```
js.avar.me  →  avar-me.github.io
```

Файл `site/CNAME` в репозитории уже содержит `js.avar.me`.

### 3. Первый деплой

```bash
git remote add origin git@github.com:avar-me/js.git
git add .
git commit -m "Initial release of @avar/dict"
git push -u origin main
```

После успешного workflow сайт будет доступен на [https://js.avar.me](https://js.avar.me).

---

## Лицензия

MIT

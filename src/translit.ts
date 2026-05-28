/** Согласные, после которых в аварской орфографии возможна палочка (ӏ). */
const CONSONANT = "[бвгджзклмнпрстфхцчшщ]";

/** Символы-заменители палочки при вводе с обычной клавиатуры. */
const PALOCHKA_INPUT = "1i|l'";

/**
 * Заменяет латинскую «1» и другие суррогаты палочки на ӏ в диграфах.
 * бет1 → бетӏ, к1 → кӏ, т1 → тӏ
 */
export function transliterateInput(text: string): string {
  let s = text.trim().toLowerCase();

  // Римская цифра и заглавная палочка (toLowerCase не всегда нормализует их).
  s = s.replace(/Ⅰ/g, "1").replace(/Ӏ/g, "ӏ");

  const pattern = new RegExp(`(${CONSONANT})([${PALOCHKA_INPUT}])`, "gu");
  s = s.replace(pattern, "$1ӏ");

  return s;
}

export function normalizeForm(form: string): string {
  return transliterateInput(form);
}

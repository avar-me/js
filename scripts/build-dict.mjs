import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const inputPath = join(root, "dictionary.jsonl");
const outputPath = join(root, "dist", "dictionary.json");

function normalizeForm(form) {
  return form.trim().toLowerCase();
}

const lines = readFileSync(inputPath, "utf8").trim().split("\n");
const entries = [];
const formIndex = Object.create(null);
const prefixSet = new Set();

for (const line of lines) {
  if (!line.trim()) continue;
  const entry = JSON.parse(line);
  const index = entries.length;
  entries.push(entry);

  const forms = new Set([entry.word, ...(entry.forms ?? []), ...(entry.gender_forms ?? [])]);
  if (entry.stem) forms.add(entry.stem);

  for (const form of forms) {
    const normalized = normalizeForm(form);
    if (!normalized) continue;

    if (!formIndex[normalized]) formIndex[normalized] = [];
    if (!formIndex[normalized].includes(index)) {
      formIndex[normalized].push(index);
    }
    prefixSet.add(normalized);
  }
}

const prefixIndex = [...prefixSet].sort();

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(
  outputPath,
  JSON.stringify({ entries, formIndex, prefixIndex }),
);

const sizeMb = (Buffer.byteLength(JSON.stringify({ entries, formIndex, prefixIndex })) / 1024 / 1024).toFixed(2);
console.log(`Built dictionary: ${entries.length} entries, ${prefixIndex.length} forms, ${sizeMb} MB`);
console.log(`→ ${outputPath}`);

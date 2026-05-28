import type { DictionaryEntry } from "../types.js";
import { primaryTranslation } from "../normalize.js";

const STYLE_ID = "avar-dict-tooltip-styles";

const CSS = `
.avar-dict-tooltip {
  position: fixed;
  z-index: 100000;
  max-width: 360px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #1a1a1e;
  color: #f4f4f5;
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
  pointer-events: none;
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 0.12s ease, transform 0.12s ease;
}

.avar-dict-tooltip[data-visible="true"] {
  opacity: 1;
  transform: translateY(0);
}

.avar-dict-tooltip__word {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 6px;
  color: #fff;
}

.avar-dict-tooltip__sense {
  margin-bottom: 6px;
}

.avar-dict-tooltip__sense:last-child {
  margin-bottom: 0;
}

.avar-dict-tooltip__translation {
  color: #e4e4e7;
}

.avar-dict-tooltip__meta {
  margin-top: 2px;
  font-size: 11px;
  color: #a1a1aa;
}

.avar-dict-tooltip__example {
  margin-top: 4px;
  padding-left: 8px;
  border-left: 2px solid #3f3f46;
  font-size: 12px;
  color: #d4d4d8;
}

.avar-dict-tooltip__see-also {
  margin-top: 4px;
  font-size: 11px;
  color: #93c5fd;
}
`;

export interface TooltipController {
  show(anchor: DOMRect, entries: DictionaryEntry[]): void;
  hide(): void;
  destroy(): void;
}

export function createTooltip(): TooltipController {
  ensureStyles();

  const el = document.createElement("div");
  el.className = "avar-dict-tooltip";
  el.setAttribute("role", "tooltip");
  el.dataset.visible = "false";
  document.body.appendChild(el);

  return {
    show(anchor, entries) {
      el.innerHTML = renderEntries(entries);
      el.dataset.visible = "true";

      const margin = 8;
      const tooltipRect = el.getBoundingClientRect();
      let top = anchor.bottom + margin;
      let left = anchor.left;

      if (top + tooltipRect.height > window.innerHeight - margin) {
        top = anchor.top - tooltipRect.height - margin;
      }
      if (left + tooltipRect.width > window.innerWidth - margin) {
        left = window.innerWidth - tooltipRect.width - margin;
      }
      if (left < margin) left = margin;
      if (top < margin) top = margin;

      el.style.top = `${top}px`;
      el.style.left = `${left}px`;
    },

    hide() {
      el.dataset.visible = "false";
    },

    destroy() {
      el.remove();
    },
  };
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function renderEntries(entries: DictionaryEntry[]): string {
  return entries
    .slice(0, 3)
    .map((entry) => renderEntry(entry))
    .join("");
}

function renderEntry(entry: DictionaryEntry): string {
  const senses = entry.senses?.length ? entry.senses : [{ text: primaryTranslation(entry) }];
  const sensesHtml = senses
    .slice(0, 2)
    .map((sense) => {
      const labels = sense.labels?.length
        ? `<div class="avar-dict-tooltip__meta">${escapeHtml(sense.labels.join(", "))}</div>`
        : "";
      const comment = sense.comment
        ? `<div class="avar-dict-tooltip__meta">${escapeHtml(sense.comment)}</div>`
        : "";
      const example = sense.examples?.[0]
        ? `<div class="avar-dict-tooltip__example">${escapeHtml(sense.examples[0].av)} — ${escapeHtml(sense.examples[0].ru)}</div>`
        : "";

      return `
        <div class="avar-dict-tooltip__sense">
          ${sense.text ? `<div class="avar-dict-tooltip__translation">${escapeHtml(sense.text)}</div>` : ""}
          ${comment}
          ${labels}
          ${example}
        </div>
      `;
    })
    .join("");

  const seeAlso = entry.see_also?.length
    ? `<div class="avar-dict-tooltip__see-also">См. также: ${escapeHtml(entry.see_also.map((s) => s.target).join(", "))}</div>`
    : "";

  return `
    <div>
      <div class="avar-dict-tooltip__word">${escapeHtml(entry.word)}</div>
      ${sensesHtml}
      ${seeAlso}
    </div>
  `;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

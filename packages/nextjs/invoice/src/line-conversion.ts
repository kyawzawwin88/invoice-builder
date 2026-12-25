import { isBlankLine, type LineItem } from "./line-items";
import type { ConvertText, SelectionOption } from "./record-selection";
import { translator, type Language } from "@invoice-builder/nextjs-app-shell/i18n";
import { CONVERSION_MESSAGES } from "./messages/lines";

export interface Conversion {
  /** The rows after converting; the rows given when no line was added. */
  rows: readonly LineItem[];
  added: number;
  /** Selected records that already have a line. */
  present: number;
  failed: { label: string; problem: string }[];
}

/** Adds one line per option, after the typed rows and without the blank ones. */
export function convertOptions(rows: readonly LineItem[], options: readonly SelectionOption[]): Conversion {
  const kept = rows.filter((row) => !isBlankLine(row));
  const sources = new Set(kept.map((row) => row.sourceId));
  const fresh = options.filter(({ id }) => !sources.has(id));
  const added = fresh.flatMap(({ id, line }) => (line ? [{ ...line, sourceId: id }] : []));
  const failed = fresh.flatMap(({ label, problem }) => (problem ? [{ label, problem }] : []));
  return {
    rows: added.length > 0 ? [...kept, ...added] : rows,
    added: added.length,
    present: options.length - fresh.length,
    failed,
  };
}

export function conversionMessage(
  text: ConvertText,
  { added, present, failed }: Conversion,
  language: Language = "en",
): string {
  const part = translator(CONVERSION_MESSAGES, { language });
  const parts = [part("part", { label: text.addedText, value: added })];
  if (present > 0) {
    parts.push(part("part", { label: text.presentText, value: present }));
  }
  if (failed.length > 0) {
    const value = failed.map(({ label, problem }) => `${label} (${problem})`).join("; ");
    parts.push(part("part", { label: text.failedText, value }));
  }
  return parts.join(" ");
}

/** The rows without the converted ones; typed rows stay. */
export function removeConvertedLines(rows: readonly LineItem[]) {
  const kept = rows.filter((row) => !row.sourceId);
  return { rows: kept, removed: rows.length - kept.length };
}

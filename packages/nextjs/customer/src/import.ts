import { csvField, parseCsv } from "./csv";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { englishText, type Problem } from "./problem";
import { FIELD_NAMES, type FieldName } from "./validation";

/** Half of the 1 MB default server action body, in UTF-8 bytes: the text is sent again with each step. */
export const MAX_IMPORT_BYTES = 500_000;

/** For each CSV column, the customer field it fills, or "" to ignore it. */
export type Mapping = readonly (FieldName | "")[];

export type ImportStatus = "valid" | "invalid" | "duplicate" | "limit";

/** One data row after checking. `row` counts like a spreadsheet: the header is row 1. */
export interface ImportRow {
  row: number;
  name: string;
  billingEmail: string;
  status: ImportStatus;
  reasons: string[];
}

export type ImportProblem = Problem<(typeof IMPORT_ERRORS)["en"]>;
export type ImportHeaders =
  | { ok: true; headers: string[] }
  /** `error` is the English of `problem`; a page translates `problem`. */
  | { ok: false; error: string; problem: ImportProblem };

const unreadable = (problem: ImportProblem): ImportHeaders => ({
  ok: false,
  error: englishText(IMPORT_ERRORS, problem),
  problem,
});

/**
 * The header row only, for column mapping. The full parse and the row count belong to the Go
 * worker, which reports an unreadable file or too many rows as a failed job.
 */
export function readImportHeaders(text: string, noun: "customer" | "payment" = "customer"): ImportHeaders {
  if (Buffer.byteLength(text) > MAX_IMPORT_BYTES) {
    return unreadable({ key: "fileTooLarge", values: { max: MAX_IMPORT_BYTES / 1000 } });
  }
  const table = parseCsv(text, 1);
  if (!table) {
    return unreadable({ key: "openQuote" });
  }
  if (table.length === 0) {
    const key = noun === "payment" ? "noPaymentRows" : "noRows";
    return unreadable({ key });
  }
  return { ok: true, headers: table[0].map((header) => header.trim()) };
}

const normalise = (text: string) => text.toLowerCase().replaceAll(/[^a-z0-9]/g, "");

/** Maps a header that matches a field name or label, each field once; other columns are ignored. */
export function suggestMapping(headers: readonly string[], labels: Record<FieldName, string>): Mapping {
  const taken = new Set<FieldName>();
  return headers.map((header) => {
    const match = FIELD_NAMES.find(
      (name) => !taken.has(name) && [name, labels[name]].some((text) => normalise(text) === normalise(header)),
    );
    if (match) {
      taken.add(match);
    }
    return match ?? "";
  });
}

/** The mapping posted by the form, or null when two columns fill the same field. */
export function readMapping(formData: FormData, columns: number): Mapping | null {
  const mapping = Array.from({ length: columns }, (_, index): FieldName | "" => {
    const value = formData.get(`map-${index}`);
    return FIELD_NAMES.find((name) => name === value) ?? "";
  });
  const used = mapping.filter(Boolean);
  return new Set(used).size === used.length ? mapping : null;
}

/** The skipped rows as a CSV with a `row` and a `reason` column. */
export function reportCsv(skipped: readonly ImportRow[]): string {
  const lines = skipped.map((item) => `${item.row},${csvField(item.reasons.join("; "))}`);
  return ["row,reason", ...lines].join("\r\n") + "\r\n";
}

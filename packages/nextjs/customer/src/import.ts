import { csvField, parseCsv } from "./csv";
import { DEFAULT_CURRENCY, FIELD_NAMES, EMPTY_VALUES, type FieldName, type FieldValues } from "./validation";

export const MAX_IMPORT_ROWS = 1000;
/** Half of the 1 MB default server action body: the text is sent again with each step. */
export const MAX_IMPORT_CHARS = 500_000;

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

export type ImportFile =
  | { ok: true; headers: string[]; rows: string[][] }
  | { ok: false; error: string };

export function readImportFile(text: string): ImportFile {
  if (text.length > MAX_IMPORT_CHARS) {
    return { ok: false, error: `The file is larger than ${MAX_IMPORT_CHARS / 1000} KB. Split it into smaller files.` };
  }
  const table = parseCsv(text);
  if (!table) {
    return { ok: false, error: "The file has a quoted value that is never closed. Check the quotes and try again." };
  }
  if (table.length < 2) {
    return { ok: false, error: "The file needs a header row and at least one customer row." };
  }
  if (table.length - 1 > MAX_IMPORT_ROWS) {
    return { ok: false, error: `The file has more than ${MAX_IMPORT_ROWS} customer rows. Split it into smaller files.` };
  }
  return { ok: true, headers: table[0].map((header) => header.trim()), rows: table.slice(1) };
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

/** Customer field values per row. A blank currency takes the default, as a new customer form does. */
export function mapRows(rows: readonly string[][], mapping: Mapping): FieldValues[] {
  return rows.map((cells) => {
    const values = { ...EMPTY_VALUES };
    mapping.forEach((name, index) => {
      if (name) {
        values[name] = cells[index] ?? "";
      }
    });
    if (values.defaultCurrency.trim() === "") {
      values.defaultCurrency = DEFAULT_CURRENCY;
    }
    return values;
  });
}

/** The skipped rows as a CSV with a `row` and a `reason` column. */
export function reportCsv(skipped: readonly ImportRow[]): string {
  const lines = skipped.map((item) => `${item.row},${csvField(item.reasons.join("; "))}`);
  return ["row,reason", ...lines].join("\r\n") + "\r\n";
}

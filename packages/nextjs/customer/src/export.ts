import { csvField } from "./csv";
import type { CustomerRow } from "./list";

const HEADER = ["Name", "Email", "Address", "Tax ID", "Currency", "Tags", "Status", "Created"];

/** Spreadsheets run a cell that starts with one of these as a formula; a leading quote makes it text. */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string): string {
  return csvField(FORMULA_START.test(value) ? `'${value}` : value);
}

/** The customers as CSV text, one line per row in the order given, CRLF between lines. */
export function customersCsv(rows: readonly CustomerRow[]): string {
  const lines = rows.map((row) =>
    [
      row.name,
      row.billingEmail,
      row.address ?? "",
      row.taxId ?? "",
      row.currency,
      (row.tags ?? []).join("; "),
      row.archived ? "Archived" : "Active",
      row.createdAt?.toISOString().slice(0, 10) ?? "",
    ]
      .map(cell)
      .join(","),
  );
  return [HEADER.join(","), ...lines].join("\r\n") + "\r\n";
}

/** `customers-YYYY-MM-DD.csv`, dated in UTC. */
export function exportFilename(date: Date): string {
  return `customers-${date.toISOString().slice(0, 10)}.csv`;
}

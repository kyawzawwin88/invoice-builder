import type { LineItem } from "./line-items";
import type { InvoiceFormState, IssuanceIssues, LineItemErrors, LineItemRowErrors } from "./validation";

/**
 * Marks which stored row an editor row came from, and the last save's errors of that row. Object
 * spread keeps symbol keys through edits, removals and conversion, and JSON leaves them out of the
 * submitted rows.
 */
const STORED_ROW = Symbol("storedRow");
const SAVED_ERRORS = Symbol("savedErrors");
type TrackedRow = LineItem & { [STORED_ROW]?: number; [SAVED_ERRORS]?: LineItemRowErrors };

export function trackStoredRows(rows: readonly LineItem[]): LineItem[] {
  return rows.map((row, index) => ({ ...row, [STORED_ROW]: index }));
}

/** Puts a save's errors, keyed by submitted position, on the rows that were at those positions. */
export function trackSavedErrors(rows: readonly LineItem[], errors: LineItemErrors = {}): LineItem[] {
  return rows.map((row, index) => ({ ...row, [SAVED_ERRORS]: errors[index] }));
}

/** Row errors by editor position: both follow their row, and the last save's win. */
function rowErrors(rows: readonly TrackedRow[], stored: LineItemErrors): LineItemErrors {
  const shown: Record<number, LineItemRowErrors> = {};
  rows.forEach((row, index) => {
    const from = row[STORED_ROW];
    const errors = { ...(from === undefined ? undefined : stored[from]), ...row[SAVED_ERRORS] };
    if (Object.keys(errors).length > 0) {
      shown[index] = errors;
    }
  });
  return shown;
}

/** What the editor shows: the stored draft's issuance errors, overridden by the last save's errors. */
export function shownErrors(
  state: InvoiceFormState,
  initialIssues: IssuanceIssues | undefined,
  rows: readonly LineItem[],
) {
  const issues = state ? state.issues : initialIssues;
  const errors: IssuanceIssues["errors"] = { ...issues?.errors, ...state?.errors };
  if (Object.keys(state?.lineItemErrors ?? {}).length > 0) {
    delete errors.lineItems;
  }
  return { errors, lineItemErrors: rowErrors(rows, issues?.lineItemErrors ?? {}) };
}

/** Every outstanding error as one sentence each, rows named by their number. */
export function issueMessages(
  { errors, lineItemErrors }: IssuanceIssues,
  say: (message: string) => string,
  onRow: (row: number, message: string) => string,
): string[] {
  const rows = Object.entries(lineItemErrors).flatMap(([index, found]) =>
    Object.values(found).map((message) => onRow(Number(index) + 1, say(message))),
  );
  return [...Object.values(errors).map(say), ...rows];
}

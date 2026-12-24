import type { LineItem } from "./line-items";
import type { InvoiceFormState, IssuanceIssues, LineItemErrors, LineItemRowErrors } from "./validation";

/**
 * Marks which stored row an editor row came from. Object spread keeps a symbol key through edits
 * and removals, and JSON leaves it out of the submitted rows.
 */
const STORED_ROW = Symbol("storedRow");
type TrackedRow = LineItem & { [STORED_ROW]?: number };

export function trackStoredRows(rows: readonly LineItem[]): LineItem[] {
  return rows.map((row, index) => ({ ...row, [STORED_ROW]: index }));
}

/** Row errors by editor position: the stored draft's follow their row, and the last save's win. */
function rowErrors(rows: readonly TrackedRow[], stored: LineItemErrors, saved: LineItemErrors): LineItemErrors {
  const shown: Record<number, LineItemRowErrors> = {};
  rows.forEach((row, index) => {
    const from = row[STORED_ROW];
    const errors = { ...(from === undefined ? undefined : stored[from]), ...saved[index] };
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
  const saved = state?.lineItemErrors ?? {};
  const errors: IssuanceIssues["errors"] = { ...issues?.errors, ...state?.errors };
  if (Object.keys(saved).length > 0) {
    delete errors.lineItems;
  }
  return { errors, lineItemErrors: rowErrors(rows, issues?.lineItemErrors ?? {}, saved) };
}

/** Every outstanding error as one sentence each, rows named by their number. */
export function issueMessages({ errors, lineItemErrors }: IssuanceIssues): string[] {
  const rows = Object.entries(lineItemErrors).flatMap(([index, found]) =>
    Object.values(found).map((message) => `Line item ${Number(index) + 1}: ${message}`),
  );
  return [...Object.values(errors), ...rows];
}

import { ObjectId } from "mongodb";
import { duplicateWarnings } from "./duplicates";
import type { ImportRow } from "./import";
import { FIELD_ERRORS } from "./messages/field-errors";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { englishText } from "./problem";
import type { CustomerDoc, CustomerStore } from "./store";
import { validateCustomer, type FieldErrors, type FieldValues } from "./validation";

/** Row reasons are stored, and go into the CSV report, so they are English. */
const reasonsOf = (errors: FieldErrors) => Object.values(errors).map((problem) => englishText(FIELD_ERRORS, problem));

const LIMIT_REASON = englishText(IMPORT_ERRORS, { key: "limitReached" });

/** Marks a row that passed every check as refused by the plan limit. */
export const overLimit = (item: ImportRow): ImportRow => ({ ...item, status: "limit", reasons: [LIMIT_REASON] });

/**
 * Applies the manual entry rules to each row: `validateCustomer`, then `duplicateWarnings` against
 * the owner's customers and the rows already accepted from this file, so a repeat in the file or a
 * retry of the same file is a duplicate.
 */
export async function classify(
  store: CustomerStore,
  ownerId: string,
  rows: readonly FieldValues[],
  at: Date,
  /** How many more customers the plan allows. Valid rows past it are "limit". */
  capacity = Infinity,
) {
  const known = await store.listOwned(ownerId);
  const accepted: CustomerDoc[] = [];
  const items = rows.map((raw, index): ImportRow => {
    const base = { row: index + 2, name: raw.name.trim(), billingEmail: raw.billingEmail.trim() };
    const checked = validateCustomer(raw);
    if (!checked.ok) {
      return { ...base, status: "invalid", reasons: reasonsOf(checked.errors) };
    }
    const warnings = duplicateWarnings(known, checked.value);
    if (Object.keys(warnings).length > 0) {
      return { ...base, status: "duplicate", reasons: reasonsOf(warnings) };
    }
    if (accepted.length >= capacity) {
      return overLimit({ ...base, status: "valid", reasons: [] });
    }
    const doc = { ...checked.value, _id: new ObjectId(), ownerId, createdAt: at, updatedAt: at };
    known.push(doc);
    accepted.push(doc);
    return { ...base, status: "valid", reasons: [] };
  });
  return { items, accepted };
}

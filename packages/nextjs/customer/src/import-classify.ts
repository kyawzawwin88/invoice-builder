import { ObjectId } from "mongodb";
import { duplicateWarnings } from "./duplicates";
import type { ImportRow } from "./import";
import type { CustomerDoc, CustomerStore } from "./store";
import { validateCustomer, type FieldValues } from "./validation";

/**
 * Applies the manual entry rules to each row: `validateCustomer`, then `duplicateWarnings` against
 * the owner's customers and the rows already accepted from this file, so a repeat in the file or a
 * retry of the same file is a duplicate.
 */
export async function classify(store: CustomerStore, ownerId: string, rows: readonly FieldValues[], at: Date) {
  const known = await store.listOwned(ownerId);
  const accepted: CustomerDoc[] = [];
  const items = rows.map((raw, index): ImportRow => {
    const base = { row: index + 2, name: raw.name.trim(), billingEmail: raw.billingEmail.trim() };
    const checked = validateCustomer(raw);
    if (!checked.ok) {
      return { ...base, status: "invalid", reasons: Object.values(checked.errors) };
    }
    const warnings = duplicateWarnings(known, checked.value);
    if (Object.keys(warnings).length > 0) {
      return { ...base, status: "duplicate", reasons: Object.values(warnings) };
    }
    const doc = { ...checked.value, _id: new ObjectId(), ownerId, createdAt: at, updatedAt: at };
    known.push(doc);
    accepted.push(doc);
    return { ...base, status: "valid", reasons: [] };
  });
  return { items, accepted };
}

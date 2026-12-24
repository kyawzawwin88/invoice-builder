import { checkIssuance, type IssuanceCheck, type OwnsCustomer } from "./issuance";
import type { Assignment } from "./number-store";
import { dueDateOf } from "./status";
import type { InvoiceStore } from "./store";

export type AssignmentResult = ({ ok: true } & Assignment) | Exclude<IssuanceCheck, { ok: true }>;

/** Writes tried before giving up on a draft that keeps changing underneath the check. */
const MAX_WRITES = 3;

export function formatNumber(sequence: number): string {
  return `INV-${String(sequence).padStart(4, "0")}`;
}

/**
 * Gives the owner's ready draft its number, issue date and due date, or returns the ones it
 * already has. A refused draft consumes no number; a request that loses a race may leave a gap.
 */
export async function assignNumber(
  store: InvoiceStore,
  ownsCustomer: OwnsCustomer,
  now: () => Date,
  ownerId: string,
  id: string,
): Promise<AssignmentResult> {
  let number: string | undefined;
  for (let writes = 0; ; writes += 1) {
    // Read before the check: a write conditional on this version can only number checked content.
    const doc = await store.findOwned(id, ownerId);
    const check = await checkIssuance(store, ownsCustomer, ownerId, id);
    if (!check.ok) {
      return check;
    }
    const { number: assigned, issuedAt, dueDate, paymentTerms, updatedAt } = doc!;
    if (assigned) {
      return { ok: true, number: assigned, issuedAt: issuedAt!, dueDate: dueDate! };
    }
    if (writes === MAX_WRITES) {
      throw new Error("The invoice kept changing while a number was being assigned");
    }
    number ??= formatNumber(await store.nextSequence(ownerId));
    const at = now();
    const assignment = { number, issuedAt: at, dueDate: dueDateOf(at, paymentTerms) };
    if (await store.writeAssignment(id, ownerId, updatedAt, assignment)) {
      return { ok: true, ...assignment };
    }
  }
}

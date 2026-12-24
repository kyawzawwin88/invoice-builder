import { checkStoredDraft, type IssuanceCheck, type OwnsCustomer } from "./issuance";
import type { Assignment } from "./number-store";
import { dueDateOf } from "./status";
import type { InvoiceDoc, InvoiceStore } from "./store";

export type Refusal = Exclude<IssuanceCheck, { ok: true }>;
export type AssignmentResult = ({ ok: true } & Assignment) | Refusal;

/** Writes tried before giving up on a draft that keeps changing underneath the check. */
const MAX_WRITES = 3;

export function formatNumber(sequence: number): string {
  return `INV-${String(sequence).padStart(4, "0")}`;
}

/**
 * The values a checked draft is written with: those it already has, else a new number and dates.
 * One sequence is taken per request, however often the write is retried.
 */
export function numbering(store: InvoiceStore, now: () => Date, ownerId: string) {
  let taken: string | undefined;
  return async ({ number, issuedAt, dueDate, paymentTerms }: InvoiceDoc): Promise<Assignment> => {
    if (number) {
      return { number, issuedAt: issuedAt!, dueDate: dueDate! };
    }
    taken ??= formatNumber(await store.nextSequence(ownerId));
    const at = now();
    return { number: taken, issuedAt: at, dueDate: dueDateOf(at, paymentTerms) };
  };
}

/**
 * Checks the stored draft and hands that same version to `write`, which calls `claimWrite` before
 * writing and returns undefined when the draft had changed, to read and check it again.
 * `settled` answers for an invoice that needs no check.
 */
export async function withCheckedDraft<Result>(
  { store, ownsCustomer }: { store: InvoiceStore; ownsCustomer: OwnsCustomer },
  ownerId: string,
  id: string,
  write: (doc: InvoiceDoc, claimWrite: () => void) => Promise<Result | undefined>,
  settled: (doc: InvoiceDoc) => Result | undefined = () => undefined,
): Promise<Result | Refusal> {
  let writes = 0;
  const claimWrite = () => {
    if (writes === MAX_WRITES) {
      throw new Error("The invoice kept changing while it was being written");
    }
    writes += 1;
  };
  for (;;) {
    const doc = await store.findOwned(id, ownerId);
    const done = doc ? settled(doc) : undefined;
    if (done) {
      return done;
    }
    const check = await checkStoredDraft(doc, ownsCustomer);
    if (!check.ok) {
      return check;
    }
    const result = await write(doc!, claimWrite);
    if (result) {
      return result;
    }
  }
}

/**
 * Gives the owner's ready draft its number, issue date and due date, or returns the ones it
 * already has. A refused draft consumes no number; a request that loses a race may leave a gap.
 */
export function assignNumber(
  store: InvoiceStore,
  ownsCustomer: OwnsCustomer,
  now: () => Date,
  ownerId: string,
  id: string,
): Promise<AssignmentResult> {
  const assignmentFor = numbering(store, now, ownerId);
  return withCheckedDraft<AssignmentResult>({ store, ownsCustomer }, ownerId, id, async (doc, claimWrite) => {
    if (!doc.number) {
      claimWrite();
    }
    const assignment = await assignmentFor(doc);
    const written = doc.number || (await store.writeAssignment(id, ownerId, doc.updatedAt, assignment));
    return written ? { ok: true, ...assignment } : undefined;
  });
}

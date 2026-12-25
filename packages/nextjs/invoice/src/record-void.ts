import type { ErrorMessage } from "./error-text";
import type { InvoiceStore } from "./store";
import { validateVoidReason, voidRefusalOf, type VoidRefusal } from "./void-rules";

export type VoidResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | VoidRefusal }
  | { ok: false; reason: "invalid"; error: ErrorMessage };

/** Voids the owner's invoice. The owner is the signed-in user, so is stored as the actor. */
export async function voidInvoice(
  store: InvoiceStore,
  now: () => Date,
  ownerId: string,
  id: string,
  reason: string,
): Promise<VoidResult> {
  const doc = await store.findOwned(id, ownerId);
  if (!doc) {
    return { ok: false, reason: "not-found" };
  }
  const refused = voidRefusalOf(doc);
  if (refused) {
    return { ok: false, reason: refused };
  }
  const checked = validateVoidReason(reason);
  if (!checked.ok) {
    return { ok: false, reason: "invalid", error: checked.error };
  }
  if (await store.writeVoid(doc._id, ownerId, { reason: checked.value, by: ownerId, at: now() })) {
    return { ok: true };
  }
  // Something changed between the read and the write; say what, from the invoice as it is now.
  const current = await store.findOwned(id, ownerId);
  if (!current) {
    return { ok: false, reason: "not-found" };
  }
  const why = voidRefusalOf(current);
  if (!why) {
    throw new Error("The invoice could not be voided");
  }
  return { ok: false, reason: why };
}

import type { Db, ObjectId } from "mongodb";
import { OPEN_STATUSES } from "./status";

/** Who voided the invoice, when and why. Written once, with the status. */
export interface VoidRecord {
  reason: string;
  /** The signed-in user's id. */
  by: string;
  at: Date;
}

export function createVoidStore(db: Db) {
  const invoices = db.collection("invoices");
  return {
    /**
     * Voids in one write, which also releases the billed sources, only the owner's open invoice
     * without any payment. The payment write
     * requires an open status, so of a void and a payment at once only one succeeds. False, with
     * nothing written, otherwise.
     */
    async writeVoid(_id: ObjectId, ownerId: string, voided: VoidRecord): Promise<boolean> {
      const result = await invoices.updateOne(
        // `payments.0` is missing both without the array and on an empty one.
        { _id, ownerId, status: { $in: [...OPEN_STATUSES] }, "payments.0": { $exists: false } },
        { $set: { status: "void", voided, updatedAt: voided.at }, $unset: { billedSourceIds: "" } },
      );
      return result.matchedCount === 1;
    },
  };
}

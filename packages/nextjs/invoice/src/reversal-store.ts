import type { Db } from "mongodb";
import { balanceOf, type Payment, type PaymentTarget, type Reversal } from "./payment-store";

export function createReversalStore(db: Db) {
  const invoices = db.collection("invoices");
  return {
    /**
     * Adds the reversal in one write, only to the owner's invoice that has the payment and no
     * reversal of it, so concurrent submissions store one. An invoice paid by payments that covered
     * the total becomes issued again; one marked paid without them stays paid. False, with nothing
     * written, otherwise.
     */
    async writeReversal(
      { _id, ownerId, total }: PaymentTarget,
      { amount, date, reference }: Payment,
      reason: string,
      at: Date,
    ): Promise<boolean> {
      const reversal: Reversal = { amount: -amount, date, reference, reason, at };
      // Both read the stored invoice as it was before this reversal.
      const reopens = { $and: [{ $eq: ["$status", "paid"] }, { $lte: [balanceOf(total), 0] }] };
      const result = await invoices.updateOne(
        {
          _id,
          ownerId,
          $and: [
            { payments: { $elemMatch: { amount, date, reference } } },
            { payments: { $not: { $elemMatch: { amount: -amount, date, reference } } } },
          ],
        },
        [
          {
            $set: {
              status: { $cond: [reopens, "issued", "$status"] },
              paidAt: { $cond: [reopens, "$$REMOVE", "$paidAt"] },
              // `$literal`: a reason such as "$total" is stored as text, not read as a field.
              payments: { $concatArrays: ["$payments", { $literal: [reversal] }] },
              updatedAt: at,
            },
          },
        ],
      );
      return result.matchedCount === 1;
    },
  };
}

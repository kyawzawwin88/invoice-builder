import type { Db, ObjectId } from "mongodb";
import { OPEN_STATUSES } from "./status";

/** One manual payment, as stored on its invoice. */
export interface Payment {
  /** In the invoice currency's minor units. */
  amount: number;
  /** UTC midnight of the calendar day the money was received. */
  date: Date;
  reference: string;
}

/**
 * Takes back one payment without touching it. `date` and `reference` are copied from that payment
 * and `amount` is its opposite, so the three identify it.
 */
export interface Reversal extends Payment {
  reason: string;
  /** When the reversal was made. */
  at: Date;
}

/** One stored line of `payments`: a payment, or a reversal with a negative amount. */
export type PaymentEntry = Payment | Reversal;

/** The invoice to pay, as read. The stored total, when there is one, wins over `total`. */
export interface PaymentTarget {
  _id: ObjectId;
  ownerId: string;
  total: number;
}

/** Total minus payments, both read from the stored document at the time of the write. */
export function balanceOf(total: number) {
  const issued = { $ifNull: ["$snapshot.totals.total", "$totals.total", total] };
  return { $subtract: [issued, { $sum: "$payments.amount" }] };
}

/** The latest date among the payments that have no reversal beside them. */
const PAID_ON = {
  $max: {
    $map: {
      input: {
        $filter: {
          input: "$payments",
          as: "paid",
          cond: {
            $and: [
              { $gt: ["$$paid.amount", 0] },
              {
                $not: {
                  $anyElementTrue: {
                    $map: {
                      input: "$payments",
                      as: "other",
                      in: {
                        $and: [
                          { $eq: ["$$other.amount", { $multiply: ["$$paid.amount", -1] }] },
                          { $eq: ["$$other.date", "$$paid.date"] },
                          { $eq: ["$$other.reference", "$$paid.reference"] },
                        ],
                      },
                    },
                  },
                },
              },
            ],
          },
        },
      },
      as: "paid",
      in: "$$paid.date",
    },
  },
};

export function createPaymentStore(db: Db) {
  const invoices = db.collection("invoices");
  return {
    /**
     * Adds the payment in one write, only to the owner's payable invoice, only if it fits the
     * balance and is not already there. At a zero balance the same write marks the invoice paid.
     * False, with nothing written, otherwise.
     */
    async writePayment({ _id, ownerId, total }: PaymentTarget, payment: Payment, at: Date): Promise<boolean> {
      const settled = { $eq: [balanceOf(total), 0] };
      const result = await invoices.updateOne(
        {
          _id,
          ownerId,
          status: { $in: [...OPEN_STATUSES] },
          payments: { $not: { $elemMatch: { ...payment } } },
          $expr: { $lte: [payment.amount, balanceOf(total)] },
        },
        [
          // `$literal`: a reference such as "$total" is stored as text, not read as a field.
          { $set: { payments: { $concatArrays: [{ $ifNull: ["$payments", []] }, { $literal: [payment] }] }, updatedAt: at } },
          {
            $set: {
              status: { $cond: [settled, "paid", "$status"] },
              paidAt: { $cond: [settled, PAID_ON, "$paidAt"] },
            },
          },
        ],
      );
      return result.matchedCount === 1;
    },
  };
}

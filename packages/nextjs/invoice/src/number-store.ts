import { ObjectId, type Db, type Document } from "mongodb";
import { BILLED_SOURCE_INDEX } from "./billed-source";
import { RECURRING_SOURCE_INDEX } from "./recurring-store";
import { DAY_MS } from "./status";

/** The values assigned to a draft together, and never one without the others. */
export interface Assignment {
  number: string;
  issuedAt: Date;
  dueDate: Date;
}

/**
 * Persistence of invoice numbers. MongoDB may be standalone, so each step is a single-document
 * write: the counter hands out sequences with an atomic `$inc`, and the assignment is one
 * conditional update of the invoice.
 */
export function createNumberStore(db: Db) {
  const invoices = db.collection("invoices");
  const counters = db.collection<{ _id: string; last: number }>("invoice_number_counters");

  return {
    /**
     * Unique per owner: the number, the invoice of one recurring series and period, and the
     * billing of one source. Invoices without the indexed value are outside an index.
     */
    async ensureIndexes(): Promise<void> {
      await invoices.createIndexes([
        { key: { ownerId: 1, number: 1 }, unique: true, partialFilterExpression: { number: { $type: "string" } } },
        RECURRING_SOURCE_INDEX,
        BILLED_SOURCE_INDEX,
      ]);
    },

    /** The owner's next sequence, from 1. It is never handed out again, even if it goes unused. */
    async nextSequence(ownerId: string): Promise<number> {
      const counter = await counters.findOneAndUpdate(
        { _id: ownerId },
        { $inc: { last: 1 } },
        { upsert: true, returnDocument: "after" },
      );
      return counter!.last;
    },

    /**
     * Writes all three values only onto the owner's unnumbered draft as it was at `version`
     * (its `updatedAt`). False, with nothing written, when it no longer is.
     */
    async writeAssignment(id: string, ownerId: string, version: Date, assignment: Assignment): Promise<boolean> {
      const result = await invoices.updateOne(
        { _id: new ObjectId(id), ownerId, status: "draft", number: null, updatedAt: version },
        { $set: { ...assignment } },
      );
      return result.matchedCount === 1;
    },
  };
}

/**
 * The update pipeline of a draft edit. Submitted values are `$literal`, so text starting with `$`
 * is not evaluated and objects are replaced, not merged. A numbered draft's due date follows the
 * saved terms in the same write. `updatedAt` always advances, so it identifies the content.
 * A null `settlement` removes the field instead of storing null.
 */
export function draftEditPipeline(details: { paymentTerms: number }, at: Date): Document[] {
  const literals = Object.fromEntries(
    Object.entries(details).map(([key, value]) => [key, key === "settlement" && value === null ? "$$REMOVE" : { $literal: value }]),
  );
  const numberedDraft = {
    $and: [
      { $eq: ["$status", "draft"] },
      { $eq: [{ $type: "$number" }, "string"] },
      { $eq: [{ $type: "$issuedAt" }, "date"] },
    ],
  };
  return [
    {
      $set: {
        ...literals,
        updatedAt: { $max: [at, { $add: ["$updatedAt", 1] }] },
        dueDate: { $cond: [numberedDraft, { $add: ["$issuedAt", details.paymentTerms * DAY_MS] }, "$dueDate"] },
      },
    },
  ];
}

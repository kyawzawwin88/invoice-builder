import { MongoServerError, type Collection, type Db, type Document, type ObjectId } from "mongodb";
import { sourceIdsOf } from "./billed-source";
import type { StoredLineItem } from "./line-items";
import type { Assignment } from "./number-store";

/** Only an invoice matching this may be issued, edited or deleted. */
export const DRAFT = { status: "draft" as const, snapshot: { $exists: false } };

/** What the issue write reads of the checked draft. */
interface CheckedDraft {
  _id: ObjectId;
  ownerId: string;
  updatedAt: Date;
  number?: string | null;
  lineItems?: StoredLineItem[];
}

const DUPLICATE_KEY = 11000;

/** The claim index refused the write, not the invoice number or any other unique index. */
function isBilledDuplicate(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === DUPLICATE_KEY && Object.keys(Object(error.keyPattern)).includes("billedSourceIds");
}

/**
 * Invoices that bill one of the sources: those holding a claim on it, and those issued without a
 * claim, which have left draft, are not void and still carry it on a line.
 */
function billing(ids: readonly string[]): Document[] {
  const left = [{ status: { $ne: "draft" } }, { snapshot: { $exists: true } }];
  return [
    { billedSourceIds: { $in: ids } },
    { "lineItems.sourceId": { $in: ids }, status: { $ne: "void" }, $or: left },
  ];
}

function billedRead(invoices: Collection) {
  return {
    /**
     * Which of the sources the owner has already billed, each with the number of the invoice that
     * did. `except` is the invoice being checked. Another owner's invoices never match.
     */
    async findBilled(ownerId: string, ids: readonly string[], except?: ObjectId): Promise<Map<string, string | undefined>> {
      const billed = new Map<string, string | undefined>();
      if (ids.length === 0) {
        return billed;
      }
      const found = await invoices
        .find(
          { ownerId, ...(except && { _id: { $ne: except } }), $or: billing(ids) },
          { projection: { number: 1, billedSourceIds: 1, "lineItems.sourceId": 1 } },
        )
        .toArray();
      for (const { number, billedSourceIds, lineItems } of found) {
        const held: string[] = billedSourceIds ?? sourceIdsOf(lineItems);
        for (const id of held.filter((source) => ids.includes(source))) {
          billed.set(id, number);
        }
      }
      return billed;
    },
  };
}

function issueWrite(invoices: Collection) {
  return {
    /**
     * Issues the draft only as it was checked: same version, same number state and no snapshot
     * yet. The same write claims the lines' sources. Values in a `$set` document are stored as
     * written. False, with nothing written, otherwise, also when another invoice holds a source.
     */
    async writeIssue(
      { _id, ownerId, updatedAt, number, lineItems }: CheckedDraft,
      assignment: Assignment,
      snapshot: object,
      at: Date,
    ): Promise<boolean> {
      const sources = sourceIdsOf(lineItems);
      try {
        const result = await invoices.updateOne(
          { _id, ownerId, ...DRAFT, number: number ?? null, updatedAt },
          {
            $set: {
              status: "issued",
              ...assignment,
              snapshot,
              ...(sources.length > 0 && { billedSourceIds: sources }),
              updatedAt: new Date(Math.max(at.getTime(), updatedAt.getTime() + 1)),
            },
          },
        );
        return result.matchedCount === 1;
      } catch (error) {
        if (isBilledDuplicate(error)) {
          return false;
        }
        throw error;
      }
    },
  };
}

export function createIssueStore(db: Db) {
  const invoices = db.collection("invoices");
  return { ...billedRead(invoices), ...issueWrite(invoices) };
}

import { MongoServerError, type Db, type IndexDescription } from "mongodb";

/** The recurring series and billing period (such as `2026-03`) an invoice was made for. */
export interface RecurringSource {
  seriesId: string;
  period: string;
}

/** One invoice per owner, series and period; invoices made by hand are outside the index. */
export const RECURRING_SOURCE_INDEX: IndexDescription = {
  key: { ownerId: 1, "recurringSource.seriesId": 1, "recurringSource.period": 1 },
  unique: true,
  partialFilterExpression: { "recurringSource.seriesId": { $type: "string" } },
};

const DUPLICATE_KEY = 11000;

export function createRecurringStore(db: Db) {
  const invoices = db.collection("invoices");

  async function findBySource(ownerId: string, { seriesId, period }: RecurringSource): Promise<string | null> {
    const filter = { ownerId, "recurringSource.seriesId": seriesId, "recurringSource.period": period };
    const found = await invoices.findOne(filter, { projection: { _id: 1 } });
    return found ? found._id.toHexString() : null;
  }

  return {
    findBySource,

    /** Inserts the invoice, or returns the one another run stored first, without changing it. */
    async insertForSource(
      doc: { ownerId: string },
      source: RecurringSource,
    ): Promise<{ id: string; created: boolean }> {
      try {
        const { insertedId } = await invoices.insertOne({ ...doc, recurringSource: source });
        return { id: insertedId.toHexString(), created: true };
      } catch (error) {
        const duplicate = error instanceof MongoServerError && error.code === DUPLICATE_KEY;
        const id = duplicate ? await findBySource(doc.ownerId, source) : null;
        if (!id) {
          throw error;
        }
        return { id, created: false };
      }
    },
  };
}

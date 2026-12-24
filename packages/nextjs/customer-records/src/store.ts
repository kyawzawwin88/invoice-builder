import { ObjectId, type Collection, type Db, type Document } from "mongodb";
import type { CustomerRecord, RecordValues } from "./definition";

const OBJECT_ID = /^[0-9a-f]{24}$/;

interface Across {
  ownerId: string;
  customerIds: readonly string[];
  kind: string;
}

async function across(records: Collection<Document>, { ownerId, customerIds, kind }: Across, filter: Document = {}) {
  const docs = await records
    .find({ ownerId, kind, customerId: { $in: [...customerIds] }, ...filter })
    .sort({ _id: 1 })
    .toArray();
  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    kind,
    customerId: doc.customerId as string,
    values: doc.values as RecordValues,
  }));
}

/** Records live in the app's own database; every access is scoped to the owner and the customer. */
export function createRecordStore(db: Db) {
  const records = db.collection("customer_records");
  const scope = (ownerId: string, customerId: string, kind: string) => ({ ownerId, customerId, kind });
  return {
    async list(ownerId: string, customerId: string, kind: string): Promise<CustomerRecord[]> {
      const docs = await records.find(scope(ownerId, customerId, kind)).sort({ _id: 1 }).toArray();
      return docs.map((doc) => ({ id: doc._id.toHexString(), kind, values: doc.values as RecordValues }));
    },

    /** One query for the records of several of the owner's customers whose `field` holds `value`. */
    listMatching: (ownerId: string, customerIds: readonly string[], kind: string, field: string, value: string) =>
      across(records, { ownerId, customerIds, kind }, { [`values.${field}`]: value }),

    /** One query for every record of a kind of several of the owner's customers. */
    listAcross: (ownerId: string, customerIds: readonly string[], kind: string) =>
      across(records, { ownerId, customerIds, kind }),

    async add(ownerId: string, customerId: string, kind: string, values: RecordValues): Promise<string> {
      const { insertedId } = await records.insertOne({ ...scope(ownerId, customerId, kind), values });
      return insertedId.toHexString();
    },

    async update(ownerId: string, customerId: string, kind: string, id: string, values: RecordValues): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await records.updateOne({ _id: new ObjectId(id), ...scope(ownerId, customerId, kind) }, { $set: { values } });
      return result.matchedCount === 1;
    },

    async remove(ownerId: string, customerId: string, kind: string, id: string): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await records.deleteOne({ _id: new ObjectId(id), ...scope(ownerId, customerId, kind) });
      return result.deletedCount === 1;
    },

    /** Empties a reference field wherever it points at a record that no longer exists. */
    async clearReference(ownerId: string, customerId: string, kind: string, field: string, id: string): Promise<void> {
      await records.updateMany({ ...scope(ownerId, customerId, kind), [`values.${field}`]: id }, { $set: { [`values.${field}`]: "" } });
    },
  };
}

export type RecordStore = ReturnType<typeof createRecordStore>;

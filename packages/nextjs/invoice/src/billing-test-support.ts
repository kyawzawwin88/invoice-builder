import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { createInvoiceStore, type InvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

export const FIELDS: FieldValues = {
  sellerName: "Seller",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "30",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};

/** One row per source; an empty source is a typed line. */
export const rowsFor = (...sources: string[]) =>
  sources.map((sourceId) => ({ description: "Work", quantity: "2", unitPrice: "10", ...(sourceId && { sourceId }) }));

/** A real database per test, with the indexes, and helpers on it. */
export function billingDatabase(name: string) {
  let server: MongoMemoryServer;
  let client: MongoClient;
  let databases = 0;
  const context = {} as { db: Db };

  beforeAll(async () => {
    server = await startMongo();
    client = await new MongoClient(server.getUri()).connect();
  });
  afterAll(async () => {
    await client.close();
    await server.stop();
  });
  beforeEach(async () => {
    context.db = client.db(`${name}_${(databases += 1)}`);
    await createInvoiceStore(context.db).ensureIndexes();
  });

  const service = (store: InvoiceStore = createInvoiceStore(context.db)) =>
    createInvoiceService(store, async () => true, undefined, undefined, async () => "Acme");

  return {
    context,
    service,
    async draft(sources: string[], ownerId = "u1") {
      const result = await service().create(ownerId, FIELDS, rowsFor(...sources));
      return (result as { id: string }).id;
    },
    stored: (id: string) => context.db.collection("invoices").findOne({ _id: new ObjectId(id) }),
    async numbersTaken() {
      const counters = context.db.collection<{ _id: string; last: number }>("invoice_number_counters");
      return (await counters.findOne({ _id: "u1" }))?.last ?? 0;
    },
    /** An invoice as the previous version issued it: sources on the lines only, and no claim. */
    async issuedWithoutClaim(id: string) {
      await context.db
        .collection("invoices")
        .updateOne({ _id: new ObjectId(id) }, { $unset: { billedSourceIds: "", "snapshot.lineItems.0.sourceId": "" } });
    },
  };
}

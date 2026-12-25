// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { filterInvoices, parseInvoiceQuery } from "./list";
import { createInvoiceService } from "./service";
import { openInvoicesOf, totalsOf } from "./status";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let databases = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(() => {
  db = client.db(`snapshot_${(databases += 1)}`);
});

const fields: FieldValues = {
  sellerName: "Ada Studio",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "30",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};
const rows = [{ description: "Design", quantity: "1", unitPrice: "10" }];
let customerName = "Acme";
const service = () =>
  createInvoiceService(createInvoiceStore(db), async () => true, undefined, undefined, async () => customerName);

async function issued() {
  const result = await service().create("u1", fields, rows);
  const id = result.ok ? result.id : "";
  await service().issue("u1", id);
  return id;
}

/** A write to every live field a later edit could reach. */
const overwrite = (id: string) =>
  db.collection("invoices").updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        customerId: "c2",
        sellerName: "Other",
        sellerBillingAddress: "Elsewhere",
        billingAddress: "2 New Rd",
        currency: "USD",
        paymentTerms: 7,
        taxRate: 50,
        lineItems: [],
        totals: { subtotal: 1, tax: 1, total: 2 },
      },
    },
  );

const reads = async (id: string) => ({
  snapshot: (await db.collection("invoices").findOne({ _id: new ObjectId(id) }))?.snapshot,
  detail: await service().detail("u1", id),
  list: await service().list("u1"),
});

describe("reading an issued invoice", () => {
  beforeEach(() => {
    customerName = "Acme";
  });

  it("is unchanged by a renamed customer and by writes to the live fields", async () => {
    const id = await issued();
    const before = await reads(id);
    expect(before.detail).toMatchObject({ customerName: "Acme", customerId: "c1", sellerName: "Ada Studio" });
    expect(before.list[0]).toMatchObject({ customerName: "Acme", currency: "EUR", status: "issued" });
    customerName = "Renamed";
    await overwrite(id);
    expect(await reads(id)).toEqual(before);
  });

  it("stays with the customer it was issued to", async () => {
    const id = await issued();
    await overwrite(id);
    const on = service();
    expect(await on.listForCustomer("u1", "c1")).toMatchObject([{ id, status: "issued" }]);
    expect(await on.listForCustomer("u1", "c2")).toEqual([]);
    expect([...(await on.lastInvoiceDates("u1")).keys()]).toEqual(["c1"]);
    expect(await on.hasInvoicesForCustomer("u1", "c1")).toBe(true);
    expect(await on.hasInvoicesForCustomer("u1", "c2")).toBe(true);
    const store = createInvoiceStore(db);
    expect(await store.paymentRecords("u1", "c1")).toMatchObject([{ customerId: "c1" }]);
    expect(await store.paymentRecords("u1", "c2")).toEqual([]);
    expect(await store.paymentRecordsByCustomer("u1")).toMatchObject([{ customerId: "c1" }]);
  });

  it("is filtered by status and searched by the name it shows", async () => {
    const id = await issued();
    const shown = (await service().list("u1")).map((row) => ({ ...row, customerName: row.customerName! }));
    const query = parseInvoiceQuery({ q: "acme", status: "unpaid" });
    expect(filterInvoices(shown, query).map((row) => row.id)).toEqual([id]);
  });

  it("is open, like due-soon and overdue invoices", async () => {
    await issued();
    const open = await service().listForCustomer("u1", "c1");
    expect(openInvoicesOf(open)).toHaveLength(1);
    expect(totalsOf(open, "USD")).toMatchObject({ outstanding: [{ currency: open[0]!.currency, amount: open[0]!.balance }] });
  });

  it("reads an invoice without a snapshot from its own fields, with no stored name", async () => {
    const result = await service().create("u1", fields, rows);
    const id = result.ok ? result.id : "";
    await service().setStatus("u1", id, "due-soon");
    await overwrite(id);
    const { detail, list } = await reads(id);
    expect(detail).toMatchObject({ customerId: "c2", sellerName: "Other", currency: "USD", paymentTerms: 7 });
    expect(list[0]).toMatchObject({ customerId: "c2", totals: { total: 2 } });
    expect(detail).not.toHaveProperty("customerName");
    expect(list[0]).not.toHaveProperty("customerName");
    expect(await service().listForCustomer("u1", "c2")).toHaveLength(1);
  });
});

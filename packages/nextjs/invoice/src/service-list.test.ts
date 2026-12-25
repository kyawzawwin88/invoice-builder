// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { openInvoicesOf } from "./status";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import { invoiceDbName } from "./runtime";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const service = (target: Db = db) => createInvoiceService(createInvoiceStore(target), async () => true);

function seed(rows: Record<string, unknown>[], target: Db = db) {
  return target.collection("invoices").insertMany(
    rows.map((row) => ({
      ownerId: "user-1",
      customerId: "c1",
      status: "draft",
      currency: "USD",
      taxRate: null,
      createdAt: day("2026-01-01"),
      updatedAt: day("2026-01-01"),
      ...row,
    })),
  );
}

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db(invoiceDbName("freelancers", {}));
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  await db.collection("invoices").deleteMany({});
  await client.db(invoiceDbName("subcontractors", {})).collection("invoices").deleteMany({});
});

describe("invoice list", () => {
  it("is empty for an owner without invoices", async () => {
    expect(await service().list("user-1")).toEqual([]);
  });

  it("lists customer, number, date, status and stored totals of each invoice", async () => {
    await seed([
      {
        number: "INV-7",
        status: "paid",
        currency: "EUR",
        createdAt: day("2026-02-01"),
        issuedAt: day("2026-02-03"),
        totals: { subtotal: 1000, tax: 80, total: 1080 },
      },
    ]);
    const [row] = await service().list("user-1");
    expect(row).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      customerId: "c1",
      number: "INV-7",
      date: day("2026-02-03"),
      status: "paid",
      paymentStatus: "paid",
      currency: "EUR",
      totals: { subtotal: 1000, tax: 80, total: 1080 },
    });
  });

  it("leaves the number out until one is assigned and uses the creation date without an issue date", async () => {
    await seed([{ createdAt: day("2026-03-05"), totals: { subtotal: 0, tax: 0, total: 0 } }]);
    const [row] = await service().list("user-1");
    expect(row).not.toHaveProperty("number");
    expect(row.date).toEqual(day("2026-03-05"));
  });

  it("recomputes the totals of an invoice saved before totals were stored, from its own rows", async () => {
    await seed([
      { lineItems: [{ description: "Work", quantity: 2, unitPrice: 10 }], taxRate: 10 },
      { customerId: "c2" },
    ]);
    const rows = await service().list("user-1");
    expect(rows.find((row) => row.customerId === "c1")?.totals).toEqual({ subtotal: 2000, tax: 200, total: 2200 });
    expect(rows.find((row) => row.customerId === "c2")?.totals).toEqual({ subtotal: 0, tax: 0, total: 0 });
  });

  it("sorts by the shown date, newest first", async () => {
    await seed([
      { customerId: "old", createdAt: day("2026-01-01") },
      { customerId: "issued-late", createdAt: day("2026-01-02"), issuedAt: day("2026-05-01") },
      { customerId: "mid", createdAt: day("2026-03-01") },
    ]);
    expect((await service().list("user-1")).map((row) => row.customerId)).toEqual(["issued-late", "mid", "old"]);
  });

  it("keeps newest-created first when dates are equal", async () => {
    await seed([{ customerId: "first" }, { customerId: "second" }]);
    expect((await service().list("user-1")).map((row) => row.customerId)).toEqual(["second", "first"]);
  });

  it("shows only the owner's invoices, never another owner's", async () => {
    await seed([{ customerId: "mine" }, { ownerId: "user-2", customerId: "theirs" }]);
    expect((await service().list("user-1")).map((row) => row.customerId)).toEqual(["mine"]);
    expect((await service().list("user-2")).map((row) => row.customerId)).toEqual(["theirs"]);
    expect(await service().list("user-3")).toEqual([]);
  });

  it("shows only the current app's invoices, even for the same owner id", async () => {
    const other = client.db(invoiceDbName("subcontractors", {}));
    await seed([{ customerId: "freelancers-invoice" }]);
    await seed([{ customerId: "subcontractors-invoice" }], other);
    expect((await service().list("user-1")).map((row) => row.customerId)).toEqual(["freelancers-invoice"]);
    expect((await service(other).list("user-1")).map((row) => row.customerId)).toEqual(["subcontractors-invoice"]);
  });
});

describe("an issued invoice with a total of zero", () => {
  it("stays open in every read when its amount is unknown, and is paid when zero is known", async () => {
    const reads = createInvoiceService(createInvoiceStore(db), async () => true, () => day("2026-03-20"));
    const issued = { status: "issued", dueDate: day("2026-03-01") };
    const { insertedIds } = await seed([
      { ...issued, createdAt: day("2026-02-02") },
      { ...issued, createdAt: day("2026-02-01"), totals: { subtotal: 0, tax: 0, total: 0 } },
    ]);
    const unknown = { status: "overdue", paymentStatus: "unpaid" };
    const zero = { status: "paid", paymentStatus: "paid" };

    const rows = await reads.listForCustomer("user-1", "c1");
    expect(rows).toMatchObject([unknown, zero]);
    expect(openInvoicesOf(rows).map((row) => row.id)).toEqual([insertedIds[0].toHexString()]);
    expect(await reads.list("user-1")).toMatchObject([unknown, zero]);
    expect(await reads.detail("user-1", insertedIds[0].toHexString())).toMatchObject(unknown);
  });
});

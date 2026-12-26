// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { createInvoiceStore, type InvoiceStore } from "./store";
import { startMongo } from "./test-support";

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
  db = client.db(`record_void_${(databases += 1)}`);
});

const NOW = new Date("2026-03-20T12:00:00Z");
const service = (store: InvoiceStore = createInvoiceStore(db)) =>
  createInvoiceService(store, async () => true, () => NOW, undefined, async () => "Acme");

async function invoice(fields: object = {}) {
  const { insertedId } = await db.collection("invoices").insertOne({
    ownerId: "u1",
    status: "issued",
    number: "INV-0001",
    currency: "USD",
    taxRate: null,
    lineItems: [],
    paymentTerms: 30,
    billingAddress: "1 Main St",
    customerId: "c1",
    createdAt: new Date("2026-02-01T00:00:00Z"),
    updatedAt: new Date("2026-02-01T00:00:00Z"),
    issuedAt: new Date("2026-02-01T00:00:00Z"),
    dueDate: new Date("2026-03-03T00:00:00Z"),
    snapshot: { customerId: "c1", currency: "USD", totals: { subtotal: 10000, tax: 0, total: 10000 }, lineItems: [] },
    ...fields,
  });
  return insertedId.toHexString();
}

const voidIt = (id: string, reason = "Sent by mistake", owner = "u1") => service().voidInvoice(owner, id, reason);
const stored = async (id: string) => (await db.collection("invoices").findOne({ _id: new ObjectId(id) }))!;
const payment = { amount: "10", date: "2026-03-10", reference: "TX-1" };
const pay = (id: string, values = payment) => service().recordPayment("u1", id, values);
const voided = { reason: "Sent by mistake", by: "u1", at: NOW };

/** A store whose void or payment write first runs `change`, as another request would. */
function changedBefore(write: "writeVoid" | "writePayment", change: () => Promise<unknown>): InvoiceStore {
  const store = createInvoiceStore(db);
  const original = store[write] as (...args: unknown[]) => Promise<boolean>;
  return {
    ...store,
    [write]: async (...args: unknown[]) => {
      await change();
      return original(...args);
    },
  };
}

describe("voiding an invoice", () => {
  it.each([undefined, []])("stores reason, actor and time with the status, keeping the rest (payments %j)", async (payments) => {
    const id = await invoice(payments && { payments });
    const before = await stored(id);
    expect(await voidIt(id, "  Sent by mistake ")).toEqual({ ok: true });
    expect(await stored(id)).toEqual({ ...before, status: "void", voided, updatedAt: NOW });
  });

  it("reads as void everywhere, with no payment status, due flag or balance", async () => {
    const id = await invoice();
    await voidIt(id);
    const read = { status: "void" };
    const detail = await service().detail("u1", id);
    expect(detail).toMatchObject({ ...read, voided, voidable: false, draft: false, number: "INV-0001" });
    expect(detail).not.toHaveProperty("paymentStatus");
    expect(detail).not.toHaveProperty("balanceDue");
    for (const rows of [await service().list("u1"), await service().listForCustomer("u1", "c1")]) {
      expect(rows).toMatchObject([read]);
      expect(rows[0]).not.toHaveProperty("paymentStatus");
      expect(rows[0]).not.toHaveProperty("daysOverdue");
    }
  });

  it("counts in no payment insight or late-payer figure", async () => {
    const before = async () => [await service().paymentInsights("u1", "c1"), [...(await service().latePayerIds("u1"))]];
    const nothing = await before();
    await voidIt(await invoice());
    expect(await before()).toEqual(nothing);
    expect(await createInvoiceStore(db).paymentRecords("u1", "c1")).toEqual([]);
    expect(await createInvoiceStore(db).paymentRecordsByCustomer("u1")).toEqual([]);
  });

  it("finds nothing for an unknown, malformed or other owner's id, and changes nothing", async () => {
    const id = await invoice();
    const before = await stored(id);
    const notFound = { ok: false, reason: "not-found" };
    expect(await voidIt(id, "x", "u2")).toEqual(notFound);
    expect(await voidIt("0".repeat(24))).toEqual(notFound);
    expect(await voidIt("nope")).toEqual(notFound);
    expect(await createInvoiceStore(db).writeVoid(before._id, "u2", { ...voided, by: "u2" })).toBe(false);
    expect(await stored(id)).toEqual(before);
  });
});

describe("refusing to void an invoice", () => {
  it.each([
    ["draft", { status: "draft", snapshot: undefined }, "draft"],
    ["partially paid", { payments: [{ amount: 1, date: NOW, reference: "x" }] }, "has-payments"],
    ["marked paid", { status: "paid" }, "paid"],
  ])("refuses a %s invoice and leaves it unchanged", async (_name, fields, reason) => {
    const id = await invoice(fields);
    const before = await stored(id);
    expect(await voidIt(id)).toEqual({ ok: false, reason });
    expect(await createInvoiceStore(db).writeVoid(before._id, "u1", voided)).toBe(false);
    expect(await stored(id)).toEqual(before);
  });

  it("refuses an invalid reason and stores nothing", async () => {
    const id = await invoice();
    const before = await stored(id);
    expect(await voidIt(id, "  ")).toEqual({ ok: false, reason: "invalid", error: "reasonRequired" });
    expect(await stored(id)).toEqual(before);
  });

  it("keeps the first reason, actor and time when voided again", async () => {
    const id = await invoice();
    await voidIt(id);
    const first = await stored(id);
    expect(await voidIt(id, "Other")).toEqual({ ok: false, reason: "void" });
    expect(await stored(id)).toEqual(first);
  });
});

describe("a void invoice is final", () => {
  it("cannot be edited, deleted, issued again or moved to another status", async () => {
    const id = await invoice();
    await voidIt(id);
    const before = await stored(id);
    expect(await service().delete("u1", id)).toMatchObject({ ok: false });
    expect(await service().update("u1", id, {} as never)).toMatchObject({ ok: false, notDraft: true });
    await service().issue("u1", id);
    for (const status of ["draft", "issued", "due-soon", "overdue", "paid"] as const) {
      expect(await service().setStatus("u1", id, status)).toBe(false);
    }
    expect(await stored(id)).toEqual(before);
  });

  it("is never made by a status write, which would skip the reason and the payment rule", async () => {
    const id = await invoice();
    const before = await stored(id);
    expect(await service().setStatus("u1", id, "void")).toBe(false);
    expect(await stored(id)).toEqual(before);
  });

  it("keeps its number: the next invoice gets another", async () => {
    const issue = async () => {
      const fields = { sellerName: "S", sellerBillingAddress: "A", customerId: "c1", currency: "USD", paymentTerms: "30", billingAddress: "B", taxRate: "", language: "", reminderSchedule: "" };
      const created = await service().create("u1", fields, [{ description: "Work", quantity: "1", unitPrice: "5" }]);
      const id = created.ok ? created.id : "";
      const issued = await service().issue("u1", id);
      return { id, number: issued.ok ? issued.number : "" };
    };
    const first = await issue();
    const before = await stored(first.id);
    expect(await voidIt(first.id)).toEqual({ ok: true });
    const second = await issue();
    expect(second.number).not.toBe(first.number);
    expect(await stored(first.id)).toEqual({ ...before, status: "void", voided, updatedAt: NOW });
  });

  it.each([payment, { amount: "", date: "", reference: "" }])("refuses the payment %j as void", async (values) => {
    const id = await invoice();
    await voidIt(id);
    const before = await stored(id);
    expect(await pay(id, values)).toEqual({ ok: false, reason: "void" });
    expect(await stored(id)).toEqual(before);
  });
});

describe("void against concurrent changes", () => {
  it("lets only one of a void and a payment succeed", async () => {
    for (let round = 0; round < 10; round += 1) {
      const id = await invoice();
      const both = round % 2 ? [voidIt(id), pay(id)] : [pay(id), voidIt(id)];
      const results = await Promise.all(both);
      expect(results.filter((result) => result.ok)).toHaveLength(1);
      const doc = await stored(id);
      expect(doc.status === "void").toBe(doc.payments === undefined);
    }
  });

  it("refuses the void when a payment lands between the read and the write", async () => {
    const id = await invoice();
    const store = changedBefore("writeVoid", () => pay(id));
    expect(await service(store).voidInvoice("u1", id, "x")).toEqual({ ok: false, reason: "has-payments" });
    expect(await stored(id)).not.toHaveProperty("voided");
  });

  it("refuses the payment as void when the void lands between the read and the write", async () => {
    const id = await invoice();
    const store = changedBefore("writePayment", () => voidIt(id));
    expect(await service(store).recordPayment("u1", id, payment)).toEqual({ ok: false, reason: "void" });
    expect(await stored(id)).not.toHaveProperty("payments");
  });

  it("finds nothing when the invoice goes between the read and the write", async () => {
    const id = await invoice();
    const store = changedBefore("writeVoid", () => db.collection("invoices").deleteMany({}));
    expect(await service(store).voidInvoice("u1", id, "x")).toEqual({ ok: false, reason: "not-found" });
  });

  it("fails loudly when the write is refused for no visible reason", async () => {
    const id = await invoice();
    const store: InvoiceStore = { ...createInvoiceStore(db), writeVoid: async () => false };
    await expect(service(store).voidInvoice("u1", id, "x")).rejects.toThrow("could not be voided");
  });
});

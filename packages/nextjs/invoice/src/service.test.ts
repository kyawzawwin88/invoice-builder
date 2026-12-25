// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService, ownsNoCustomer } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const owns = async () => true;
const owed = { currency: "USD", total: 100, balance: 100 };

const input: FieldValues = {
  sellerName: "",
  sellerBillingAddress: "",
  customerId: "cust-1",
  currency: "SGD",
  paymentTerms: "14",
  billingAddress: "1 Main St\nSingapore",
  taxRate: "7.5",
  language: "en",
  reminderSchedule: "after-7",
};

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("invoice_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("invoice service", () => {
  it("creates a draft owned by the user and reads it back", async () => {
    const at = new Date("2026-01-02T03:04:05Z");
    const service = createInvoiceService(createInvoiceStore(db), owns, () => at);
    const created = await service.create("user-1", input);
    expect(created.ok).toBe(true);
    const id = created.ok ? created.id : "";

    expect(await service.get("user-1", id)).toEqual(input);
    expect(await db.collection("invoices").findOne({})).toMatchObject({
      ownerId: "user-1",
      status: "draft",
      customerId: "cust-1",
      paymentTerms: 14,
      createdAt: at,
      updatedAt: at,
    });
  });

  it("returns field errors and stores nothing for invalid input", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    const before = await db.collection("invoices").countDocuments();
    const bad = { ...input, customerId: "" };
    expect(await service.create("user-1", bad)).toEqual({
      ok: false,
      errors: { customerId: "Choose a customer" },
      lineItemErrors: {},
    });
    expect(await db.collection("invoices").countDocuments()).toBe(before);
    // No such invoice: the id is answered before the fields are looked at.
    expect(await service.update("user-1", "x", bad)).toEqual({ ok: false, notFound: true });
  });

  it("updates fields, keeping owner and creation time, without touching the customer", async () => {
    const created = new Date("2026-01-01T00:00:00Z");
    const edited = new Date("2026-02-01T00:00:00Z");
    let clock = created;
    const service = createInvoiceService(createInvoiceStore(db), owns, () => clock);
    const result = await service.create("user-2", input);
    const id = result.ok ? result.id : "";
    clock = edited;

    expect(await service.update("user-2", id, { ...input, currency: "EUR" })).toEqual({ ok: true });
    expect((await service.get("user-2", id))?.currency).toBe("EUR");
    expect(await db.collection("invoices").findOne({ ownerId: "user-2" })).toMatchObject({
      createdAt: created,
      updatedAt: edited,
    });
  });
});

describe("invoice service lookups", () => {
  it("treats another user's, unknown and malformed ids as not found", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    const result = await service.create("user-3", input);
    const id = result.ok ? result.id : "";

    expect(await service.get("someone-else", id)).toBeNull();
    expect(await service.update("someone-else", id, { ...input, currency: "EUR" })).toEqual({
      ok: false,
      notFound: true,
    });
    expect((await service.get("user-3", id))?.currency).toBe("SGD");

    const unknown = "0".repeat(24);
    expect(await service.get("user-3", unknown)).toBeNull();
    expect(await service.update("user-3", unknown, input)).toEqual({ ok: false, notFound: true });
    expect(await service.get("user-3", "not-an-id")).toBeNull();
    expect(await service.update("user-3", "not-an-id", input)).toEqual({
      ok: false,
      notFound: true,
    });
  });

  it("uses the current time by default", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    const before = Date.now();
    await service.create("user-4", input);
    const stored = await db.collection("invoices").findOne({ ownerId: "user-4" });
    expect(stored?.createdAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it("counts the owner's invoices of every status and no one else's", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    const first = await service.create("user-count", input);
    await service.create("user-count", input);
    await service.create("user-count-other", input);
    await service.setStatus("user-count", first.ok ? first.id : "", "paid");
    expect(await service.count("user-count")).toBe(2);
    expect(await service.count("nobody")).toBe(0);
  });
});

describe("invoice service customer ownership", () => {
  it("reports the newest invoice date per customer for the owner only", async () => {
    let clock = new Date("2026-01-01T00:00:00Z");
    const service = createInvoiceService(createInvoiceStore(db), owns, () => clock);
    await service.create("user-10", { ...input, customerId: "c1" });
    clock = new Date("2026-03-01T00:00:00Z");
    await service.create("user-10", { ...input, customerId: "c1" });
    clock = new Date("2026-02-01T00:00:00Z");
    await service.create("user-10", { ...input, customerId: "c2" });
    await service.create("user-11", { ...input, customerId: "c1" });

    expect(await service.lastInvoiceDates("user-10")).toEqual(
      new Map([
        ["c1", new Date("2026-03-01T00:00:00Z")],
        ["c2", new Date("2026-02-01T00:00:00Z")],
      ]),
    );
    expect((await service.lastInvoiceDates("nobody")).size).toBe(0);
  });

  it("rejects another user's customer on create and stores nothing", async () => {
    const ownsCustomer = vi.fn(async (ownerId: string, customerId: string) => {
      return ownerId === "user-20" && customerId === "mine";
    });
    const service = createInvoiceService(createInvoiceStore(db), ownsCustomer);
    const before = await db.collection("invoices").countDocuments();

    expect(await service.create("user-20", { ...input, customerId: "theirs" })).toEqual({
      ok: false,
      errors: { customerId: "Choose one of your customers" },
      lineItemErrors: {},
    });
    expect(ownsCustomer).toHaveBeenCalledWith("user-20", "theirs");
    expect(await db.collection("invoices").countDocuments()).toBe(before);
    expect((await service.create("user-20", { ...input, customerId: "mine" })).ok).toBe(true);
  });

  it("rejects another user's customer on update and keeps the stored draft", async () => {
    const ownsCustomer = async (ownerId: string, customerId: string) =>
      ownerId === "user-21" && customerId === "mine";
    const service = createInvoiceService(createInvoiceStore(db), ownsCustomer);
    const result = await service.create("user-21", { ...input, customerId: "mine" });
    const id = result.ok ? result.id : "";

    expect(await service.update("user-21", id, { ...input, customerId: "theirs" })).toEqual({
      ok: false,
      errors: { customerId: "Choose one of your customers" },
      lineItemErrors: {},
    });
    expect((await service.get("user-21", id))?.customerId).toBe("mine");
  });

  it("owns no customer by default", async () => {
    expect(await ownsNoCustomer("u", "c")).toBe(false);
  });
});

describe("invoice service listings", () => {
  it("lists one customer's invoices for the owner, newest first, with status and amounts", async () => {
    let clock = new Date("2026-01-01T00:00:00Z");
    const service = createInvoiceService(createInvoiceStore(db), owns, () => clock);
    const first = await service.create("user-20", { ...input, customerId: "d1" });
    clock = new Date("2026-03-01T00:00:00Z");
    const newest = await service.create("user-20", { ...input, customerId: "d1" });
    clock = new Date("2026-02-01T00:00:00Z");
    await service.create("user-20", { ...input, customerId: "d2" });
    await service.create("user-21", { ...input, customerId: "d1" });

    const rows = await service.listForCustomer("user-20", "d1");
    expect(rows).toEqual([
      { id: newest.ok ? newest.id : "", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), currency: "SGD", total: 0, balance: 0 },
      { id: first.ok ? first.id : "", status: "draft", createdAt: new Date("2026-01-01T00:00:00Z"), currency: "SGD", total: 0, balance: 0 },
    ]);
    expect(await service.listForCustomer("user-20", "none")).toEqual([]);
  });

  it("lists the issue and due dates it has, and how late an overdue invoice is", async () => {
    const at = (iso: string) => new Date(`${iso}T09:00:00Z`);
    const service = createInvoiceService(createInvoiceStore(db), owns, () => at("2026-03-13"));
    const dates = { issuedAt: at("2026-02-01"), dueDate: at("2026-03-01") };
    const base = { ownerId: "user-25", customerId: "late", currency: "USD", totals: { subtotal: 100, tax: 0, total: 100 } };
    await db.collection("invoices").insertMany([
      { ...base, status: "overdue", createdAt: at("2026-02-02"), ...dates },
      { ...base, status: "paid", createdAt: at("2026-02-01"), ...dates },
      { ...base, status: "overdue", createdAt: at("2026-01-01"), issuedAt: null, dueDate: null },
    ]);
    const rows = await service.listForCustomer("user-25", "late");
    const id = expect.any(String);
    expect(rows).toEqual([
      { id, status: "overdue", paymentStatus: "unpaid", createdAt: at("2026-02-02"), ...dates, daysOverdue: 12, ...owed },
      { id, status: "paid", paymentStatus: "paid", createdAt: at("2026-02-01"), ...dates, ...owed, balance: 0 },
      { id, status: "overdue", paymentStatus: "unpaid", createdAt: at("2026-01-01"), ...owed },
    ]);
  });
});

describe("invoice service listing statuses", () => {
  it("derives the same statuses for the list, the detail and the customer's rows", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns, () => new Date("2026-03-13T00:00:00Z"));
    const { insertedId } = await db.collection("invoices").insertOne({
      ownerId: "user-26",
      customerId: "c9",
      status: "issued",
      currency: "USD",
      createdAt: new Date("2026-02-01T00:00:00Z"),
      dueDate: new Date("2026-03-12T00:00:00Z"),
      totals: { subtotal: 100, tax: 0, total: 100 },
      payments: [{ amount: 40, date: new Date("2026-03-01T00:00:00Z"), reference: "r" }],
    });
    const read = { status: "overdue", paymentStatus: "partially-paid" };
    expect(await service.list("user-26")).toMatchObject([read]);
    expect(await service.detail("user-26", insertedId.toHexString())).toMatchObject(read);
    expect(await service.listForCustomer("user-26", "c9")).toMatchObject([{ ...read, daysOverdue: 1 }]);
    expect(await db.collection("invoices").findOne({ _id: insertedId })).toMatchObject({ status: "issued" });
  });

  it("reports whether the owner has any invoice for a customer", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    await service.create("user-30", { ...input, customerId: "e1" });
    expect(await service.hasInvoicesForCustomer("user-30", "e1")).toBe(true);
    expect(await service.hasInvoicesForCustomer("user-30", "e2")).toBe(false);
    expect(await service.hasInvoicesForCustomer("user-31", "e1")).toBe(false);
  });
});

describe("invoice service stored settings", () => {
  it("stores the tax rate, language and reminder schedule on the invoice, overridden per invoice", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    const first = await service.create("user-20", input);
    const second = await service.create("user-20", {
      ...input,
      taxRate: "0",
      language: "",
      reminderSchedule: "none",
    });
    expect(await db.collection("invoices").findOne({ ownerId: "user-20" })).toMatchObject({
      taxRate: 7.5,
      language: "en",
      reminderSchedule: "after-7",
    });
    expect(await service.get("user-20", second.ok ? second.id : "")).toMatchObject({
      taxRate: "0",
      language: "",
      reminderSchedule: "none",
    });
    expect(await service.get("user-20", first.ok ? first.id : "")).toMatchObject({ taxRate: "7.5" });
  });

  it("reads invoices saved before these fields existed as having none", async () => {
    const service = createInvoiceService(createInvoiceStore(db), owns);
    const { insertedId } = await db.collection("invoices").insertOne({
      ownerId: "user-21",
      status: "draft",
      customerId: "cust-1",
      currency: "SGD",
      paymentTerms: 14,
      billingAddress: "x",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(await service.get("user-21", insertedId.toHexString())).toMatchObject({
      taxRate: "",
      language: "",
      reminderSchedule: "",
    });
  });
});

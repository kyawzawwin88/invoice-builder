// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createReminderService, createReminderStore, reminderNoticeOf } from "./reminder-due";
import type { InvoiceDoc } from "./store";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

const NOW = new Date("2026-03-13T09:00:00Z");
const DUE = new Date("2026-03-10T14:30:00Z");

const invoice = (fields: Partial<InvoiceDoc> = {}): InvoiceDoc =>
  ({
    _id: new ObjectId(),
    ownerId: "u1",
    status: "issued",
    number: "INV-1",
    reminderSchedule: "after-3",
    dueDate: DUE,
    customerId: "live",
    currency: "EUR",
    sellerName: "Live seller",
    totals: { subtotal: 10000, tax: 0, total: 10000 },
    snapshot: {
      customerId: "c1",
      customerName: "Acme",
      sellerName: "Seller Ltd",
      currency: "USD",
      totals: { subtotal: 10000, tax: 700, total: 10700 },
      lineItems: [],
    },
    ...fields,
  }) as unknown as InvoiceDoc;
const paid = (amount: number) => [{ amount, date: DUE, reference: "r" }] as InvoiceDoc["payments"];

describe("reminderNoticeOf", () => {
  it("states the issued values and what is still owed after a partial payment", () => {
    expect(reminderNoticeOf(invoice({ payments: paid(700) }), NOW)).toEqual({
      day: new Date("2026-03-13T00:00:00Z"),
      number: "INV-1",
      dueDate: DUE,
      balance: 10000,
      currency: "USD",
      customerId: "c1",
      customerName: "Acme",
      sellerName: "Seller Ltd",
    });
  });

  it("reads the invoice's own fields when it was issued before snapshots", () => {
    const notice = reminderNoticeOf(invoice({ snapshot: undefined, sellerName: undefined }), NOW);
    expect(notice).toMatchObject({ customerId: "live", currency: "EUR", sellerName: "", balance: 10000 });
    expect(notice?.customerName).toBeUndefined();
  });

  it.each([
    ["a draft with a number", { status: "draft" }],
    ["a void invoice", { status: "void" }],
    ["a paid invoice", { status: "paid" }],
    ["a fully paid balance", { payments: paid(10700) }],
    ["no reminder", { reminderSchedule: "none" }],
    ["no schedule", { reminderSchedule: null }],
    ["no due date", { dueDate: null }],
    ["a day that is not today", { reminderSchedule: "after-7" }],
    ["no number", { number: null }],
  ] as const)("gives nothing for %s", (_, fields) => {
    expect(reminderNoticeOf(invoice(fields as Partial<InvoiceDoc>), NOW)).toBeNull();
  });

  it.each(["issued", "due-soon", "overdue"] as const)("reminds an invoice stored as %s", (status) => {
    expect(reminderNoticeOf(invoice({ status }), NOW)).not.toBeNull();
  });
});

describe("the reminder candidates and re-read", () => {
  let server: MongoMemoryServer;
  let client: MongoClient;
  let db: Db;

  beforeAll(async () => {
    server = await startMongo();
    client = await new MongoClient(server.getUri()).connect();
    db = client.db("reminders");
    await createReminderStore(db).ensureIndexes();
  });

  afterAll(async () => {
    await client.close();
    await server.stop();
  });

  beforeEach(() => db.collection("invoices").deleteMany({}));

  const insert = async (fields: Partial<InvoiceDoc> = {}) => {
    const doc = invoice(fields);
    await db.collection("invoices").insertOne(doc);
    return { ownerId: doc.ownerId, invoiceId: doc._id.toHexString() };
  };
  const service = () => createReminderService({ reminders: createReminderStore(db), invoices: createInvoiceStore(db), now: () => NOW });

  it("finds every owner's open invoices whose preset puts the reminder today", async () => {
    const day = (iso: string) => new Date(`${iso}T23:59:59.999Z`);
    const expected = [
      await insert({ reminderSchedule: "on-due", dueDate: day("2026-03-13") }),
      await insert({ reminderSchedule: "after-3", dueDate: day("2026-03-10"), ownerId: "u2" }),
      await insert({ reminderSchedule: "after-7", dueDate: day("2026-03-06") }),
      await insert({ reminderSchedule: "after-14", dueDate: day("2026-02-27") }),
    ];
    await insert({ reminderSchedule: "after-3", dueDate: day("2026-03-09") });
    await insert({ reminderSchedule: "after-3", dueDate: day("2026-03-11") });
    await insert({ reminderSchedule: "none", dueDate: day("2026-03-13") });
    for (const status of ["draft", "paid", "void"] as const) await insert({ status });
    const found = await service().candidates();
    expect(found).toHaveLength(expected.length);
    expect(found).toEqual(expect.arrayContaining(expected));
  });

  it("uses the reminder index for the candidate query", async () => {
    await insert();
    const indexes = await db.collection("invoices").indexes();
    expect(indexes).toContainEqual(expect.objectContaining({ key: { reminderSchedule: 1, dueDate: 1 } }));
    const plan = await db
      .collection("invoices")
      .find({ reminderSchedule: "after-3", dueDate: { $gte: DUE } })
      .explain("queryPlanner");
    expect(JSON.stringify(plan.queryPlanner.winningPlan)).toContain("IXSCAN");
  });

  it("judges the invoice as it is now, and only for its owner", async () => {
    const { ownerId, invoiceId } = await insert();
    expect(await service().notice(ownerId, invoiceId)).toMatchObject({ balance: 10700 });
    expect(await service().notice("u2", invoiceId)).toBeNull();
    await db.collection("invoices").updateOne({}, { $set: { status: "void" } });
    expect(await service().notice(ownerId, invoiceId)).toBeNull();
  });

  it("uses the current time when no clock is given", async () => {
    const { ownerId, invoiceId } = await insert({ reminderSchedule: "on-due", dueDate: new Date() });
    const live = createReminderService({ reminders: createReminderStore(db), invoices: createInvoiceStore(db) });
    expect(await live.candidates()).toEqual([{ ownerId, invoiceId }]);
    expect(await live.notice(ownerId, invoiceId)).not.toBeNull();
  });
});

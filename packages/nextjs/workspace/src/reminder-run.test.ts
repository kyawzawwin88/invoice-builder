// @vitest-environment node
import { createInvoiceRuntime, invoiceDbName } from "@invoice-builder/nextjs-invoice";
import { createNotifier, NotificationError, type EmailMessage } from "@invoice-builder/nextjs-notification";
import { MongoClient, ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createRetryInvoiceEmail } from "./customer-invoice-actions";
import { createReminderRun } from "./reminder-run";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));

const APP_ID = "freelancers";
const DAY = 24 * 60 * 60 * 1000;
const ann = { id: "k1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" };
const bob = { id: "k2", name: "Bob", email: "bob@acme.test", role: "CFO", recipient: "cc" };

let server: MongoMemoryServer;
let client: MongoClient;
let env: Record<string, string>;
let database = 0;
let runtime: ReturnType<typeof createInvoiceRuntime>;
const send = vi.fn<(message: EmailMessage) => Promise<void>>();
/** Each owner's own customers, as the customer domain scopes them. */
const customers = new Map<string, { name: string; billingEmail: string; contacts: (typeof ann)[] }>();
const getContacts = vi.fn(async (ownerId: string, id: string) => customers.get(`${ownerId}/${id}`) ?? null);
const getNotifier = vi.fn();

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  vi.resetAllMocks();
  getContacts.mockImplementation(async (ownerId, id) => customers.get(`${ownerId}/${id}`) ?? null);
  getNotifier.mockReturnValue({ send });
  customers.clear();
  customers.set("u1/c1", { name: "Acme", billingEmail: "ap@acme.test", contacts: [ann, bob] });
  env = { MONGODB_URI: server.getUri(), MONGODB_DB: `run_${database++}` };
  runtime = createInvoiceRuntime(APP_ID);
  await runtime.getReminderService(env);
});

afterEach(() => runtime.closeInvoiceRuntime());

const invoices = () => client.db(invoiceDbName(APP_ID, env)).collection("invoices");
const services = () =>
  ({
    getReminderService: () => runtime.getReminderService(env),
    getDeliveryService: () => runtime.getDeliveryService(env),
    getCustomerService: async () => ({ getContacts }),
    getInvoicePdfService: async () => ({ issuedEmail: async () => ({ ok: true, invoice: {}, pdf: Buffer.from(""), filename: "f" }) }),
    getNotifier,
  }) as unknown as Parameters<typeof createReminderRun>[0] & Parameters<typeof createRetryInvoiceEmail>[1];
const run = () => createReminderRun(services())();

/** An issued invoice whose reminder day is today. */
async function insert(fields: Record<string, unknown> = {}) {
  const _id = new ObjectId();
  await invoices().insertOne({
    _id,
    ownerId: "u1",
    status: "issued",
    number: "INV-1",
    customerId: "c1",
    currency: "USD",
    sellerName: "Seller Ltd",
    totals: { subtotal: 10000, tax: 700, total: 10700 },
    reminderSchedule: "on-due",
    dueDate: new Date(),
    ...fields,
  });
  return _id.toHexString();
}
const counts = (fields: Record<string, number> = {}) => ({ ok: true, sent: 0, failed: 0, unconfirmed: 0, skipped: 0, alreadyHandled: 0, busy: 0, errors: 0, ...fields });
const pay = (amount: number) => ({ payments: [{ amount, date: new Date(), reference: "r" }] });

describe("the reminder run", () => {
  it("emails the current balance, number and due date as text to the saved recipients", async () => {
    const dueDate = new Date();
    await insert({ dueDate, ...pay(700) });
    expect(await run()).toEqual(counts({ sent: 1 }));
    const day = dueDate.toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" });
    expect(send).toHaveBeenCalledWith({
      to: ["ann@acme.test"],
      cc: ["bob@acme.test"],
      subject: "Payment reminder for invoice INV-1",
      text: `Hello,\n\nThis is a reminder about invoice INV-1 for Acme.\nBalance due: USD 100.00\nDue date: ${day}\n\nSeller Ltd`,
      idempotencyKey: expect.stringMatching(/^invoice-delivery-[0-9a-f]{24}$/),
    });
  });

  it("names the customer as issued", async () => {
    await insert({ snapshot: { customerId: "c1", customerName: "Acme as issued", sellerName: "S", currency: "USD", totals: { total: 500 }, lineItems: [] } });
    await run();
    expect(send.mock.calls[0][0].text).toContain("for Acme as issued.");
  });

  it.each([
    ["paid", { status: "paid" }],
    ["void", { status: "void" }],
    ["a numbered draft", { status: "draft" }],
    ["without a reminder", { reminderSchedule: "none" }],
    ["due for a reminder another day", { dueDate: new Date(Date.now() - DAY) }],
  ])("emails nothing for an invoice that is %s", async (_, fields) => {
    await insert(fields);
    expect(await run()).toEqual(counts());
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ["paid", { status: "paid" }],
    ["paid off", pay(10700)],
    ["voided", { status: "void" }],
  ])("emails nothing for an invoice %s after the candidate query", async (_, change) => {
    await insert();
    const reminders = await runtime.getReminderService(env);
    const stale = {
      ...services(),
      getReminderService: async () => ({
        ...reminders,
        candidates: async () => {
          const found = await reminders.candidates();
          await invoices().updateMany({}, { $set: change });
          return found;
        },
      }),
    };
    expect(await createReminderRun(stale)()).toEqual(counts({ skipped: 1 }));
    expect(send).not.toHaveBeenCalled();
  });
});

describe("running the reminder again", () => {
  it("calls the provider once for two runs, concurrent runs and a redelivery", async () => {
    await insert();
    const [first, second] = await Promise.all([run(), run()]);
    expect(first.sent + second.sent).toBe(1);
    expect(first.alreadyHandled + second.alreadyHandled).toBe(1);
    expect(await run()).toEqual(counts({ alreadyHandled: 1 }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["failed", new NotificationError("rejected", true)],
    ["unconfirmed", new NotificationError("unreachable", false)],
    ["unconfirmed", new Error("provider text for ann@acme.test")],
  ] as const)("counts a %s reminder once and never resends it", async (outcome, error) => {
    await insert();
    send.mockRejectedValueOnce(error);
    expect(await run()).toEqual(counts({ [outcome]: 1 }));
    expect(await run()).toEqual(counts({ alreadyHandled: 1 }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("refuses a forged retry of the reminder", async () => {
    const invoiceId = await insert();
    send.mockRejectedValueOnce(new NotificationError("rejected", true));
    await run();
    const [delivery] = await (await runtime.getDeliveryService(env)).list("u1", invoiceId);
    const form = new FormData();
    form.set("deliveryId", delivery.id);
    const auth = { requireSession: async () => ({ userId: "u1" }) } as unknown as Parameters<typeof createRetryInvoiceEmail>[0];
    expect(await createRetryInvoiceEmail(auth, services(), "customer")(invoiceId, undefined, form)).toEqual({
      error: "A payment reminder cannot be retried.",
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("counts a reminder held back by another email as busy, and sends it later", async () => {
    const invoiceId = await insert();
    const deliveries = await runtime.getDeliveryService(env);
    let release!: () => void;
    let called!: () => void;
    const calling = new Promise<void>((resolve) => (called = resolve));
    const other = deliveries.send("u1", invoiceId, { key: "form-key", to: ["a@x.test"], cc: [] }, () => {
      called();
      return new Promise((resolve) => (release = () => resolve({ outcome: "sent" })));
    });
    await calling;
    expect(await run()).toEqual(counts({ busy: 1 }));
    release();
    await other;
    expect(await run()).toEqual(counts({ sent: 1 }));
  });
});

describe("owners and failures", () => {
  it("uses only the invoice owner's customer and carries on past one that cannot be emailed", async () => {
    customers.set("u2/c1", { name: "Other", billingEmail: "other@two.test", contacts: [] });
    await insert({ ownerId: "u3" });
    await insert({ ownerId: "u2", number: "INV-2" });
    await insert();
    customers.set("u4/c1", { name: "Nobody", billingEmail: "", contacts: [] });
    await insert({ ownerId: "u4" });
    expect(await run()).toEqual(counts({ sent: 2, skipped: 2 }));
    const sent = new Map(send.mock.calls.map(([message]) => [message.subject, message.to]));
    expect(sent).toEqual(
      new Map([
        ["Payment reminder for invoice INV-1", ["ann@acme.test"]],
        ["Payment reminder for invoice INV-2", ["other@two.test"]],
      ]),
    );
  });

  it("reports an invoice that threw before its reminder was stored, without its details", async () => {
    await insert();
    await insert({ number: "INV-2" });
    getContacts.mockRejectedValueOnce(new Error("secret ann@acme.test"));
    const summary = await run();
    expect(summary).toEqual(counts({ ok: false as never, sent: 1, errors: 1 }));
    expect(JSON.stringify(summary)).not.toContain("acme");
    expect(await run()).toEqual(counts({ sent: 1, alreadyHandled: 1 }));
  });

  it("stores nothing when email is not configured, so a later run can still send", async () => {
    const invoiceId = await insert();
    getNotifier.mockImplementationOnce(() => createNotifier({ NOTIFICATION_TRANSPORT: "smtp" }));
    expect(await run()).toMatchObject({ ok: false, errors: 1 });
    expect(await (await runtime.getDeliveryService(env)).list("u1", invoiceId)).toEqual([]);
    expect(await run()).toEqual(counts({ sent: 1 }));
  });
});

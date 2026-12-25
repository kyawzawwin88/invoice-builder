// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceRuntime, invoiceDbName } from "./runtime";
import { OWNER, seed } from "./pdf-test-support";
import { startMongo } from "./test-support";

const APP_ID = "small-business";
const LIST = async () => new Map([["c1", [{ id: "a", label: "A", detail: "" }]]]);
const { closeInvoiceRuntime, getDeliveryService, getInvoicePdfService, getInvoiceService, getReminderService } = createInvoiceRuntime(APP_ID);
const DRAFT = {
  sellerName: "",
  sellerBillingAddress: "",
  customerId: "c1",
  currency: "USD",
  paymentTerms: "30",
  billingAddress: "x",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await closeInvoiceRuntime();
  await server.stop();
});

describe("invoiceDbName", () => {
  it("is scoped to the app and honours MONGODB_DB", () => {
    expect(invoiceDbName(APP_ID, {})).toBe(`invoice_builder_${APP_ID.replaceAll("-", "_")}`);
    expect(invoiceDbName(APP_ID, { MONGODB_DB: "prod" })).toBe(`prod_${APP_ID.replaceAll("-", "_")}`);
  });
});

describe("getInvoiceService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getInvoiceService({})).rejects.toThrow("MONGODB_URI");
    const service = await getInvoiceService({ MONGODB_URI: server.getUri(), MONGODB_DB: "rt" });
    expect(typeof service.create).toBe("function");
  });

  it("reuses the connection and stores in the app's own database", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const first = await createInvoiceRuntime(APP_ID, async () => true).getInvoiceService(env);
    await expect(getInvoiceService({})).resolves.toBeDefined();
    await first.create("u", DRAFT);
    const client = await new MongoClient(server.getUri()).connect();
    const count = await client
      .db(invoiceDbName(APP_ID, { MONGODB_DB: "rt" }))
      .collection("invoices")
      .countDocuments();
    await client.close();
    expect(count).toBe(1);
  });

});

describe("getInvoiceService ownership", () => {
  it("rejects every customer until an ownership check is wired in", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const service = await getInvoiceService(env);
    const result = await service.create("u", DRAFT);
    expect(result).toEqual({
      ok: false,
      errors: { customerId: "Choose one of your customers" },
      lineItemErrors: {},
    });
  });

  it("uses the ownership check given by the page layer", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const service = await createInvoiceRuntime(APP_ID, async () => true).getInvoiceService(env);
    await expect(
      service.create("u", DRAFT),
    ).resolves.toMatchObject({ ok: true });
    await closeInvoiceRuntime();
  });

  it("close is safe when nothing is open", async () => {
    await closeInvoiceRuntime();
    await expect(closeInvoiceRuntime()).resolves.toBeUndefined();
  });

  it("defaults to process.env", async () => {
    await expect(getInvoiceService()).rejects.toThrow("MONGODB_URI");
  });
});

describe("getDeliveryService", () => {
  it("fails on missing config, then stores deliveries with their indexes", async () => {
    await closeInvoiceRuntime();
    await expect(getDeliveryService({})).rejects.toThrow("MONGODB_URI");
    await expect(getDeliveryService()).rejects.toThrow("MONGODB_URI");
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    await expect((await getDeliveryService(env)).list(OWNER, "i1")).resolves.toEqual([]);
    const client = await new MongoClient(server.getUri()).connect();
    const indexes = await client.db(invoiceDbName(APP_ID, env)).collection("invoiceDeliveries").indexes();
    await client.close();
    expect(indexes.map((index) => index.name)).toContain("oneSending");
  });
});

describe("getInvoicePdfService", () => {
  it("fails on missing config, then indexes one job per owner and invoice", async () => {
    await closeInvoiceRuntime();
    await expect(getInvoicePdfService({})).rejects.toThrow("MONGODB_URI");
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const service = await getInvoicePdfService(env);
    await expect(service.view("u", "nope")).resolves.toBeNull();
    const client = await new MongoClient(server.getUri()).connect();
    const indexes = await client.db(invoiceDbName(APP_ID, env)).collection("invoicePdfJobs").indexes();
    await client.close();
    expect(indexes).toContainEqual(expect.objectContaining({ key: { ownerId: 1, invoiceId: 1 }, unique: true }));
  });

  it("reads queue and worker settings only when used, from process.env by default", async () => {
    await closeInvoiceRuntime();
    await expect(getInvoicePdfService()).rejects.toThrow("MONGODB_URI");
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const client = await new MongoClient(server.getUri()).connect();
    const db = client.db(invoiceDbName(APP_ID, env));
    const id = await seed(db);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const complete = {
      ...env,
      INVOICE_PDF_WORKER_URL: "https://worker.test/invoices/pdf",
      INVOICE_PDF_CALLBACK_BASE_URL: "https://app.test",
      QSTASH_URL: "http://127.0.0.1:1",
      QSTASH_TOKEN: "t",
    };
    const queued = { ok: false, error: "The PDF could not be queued." };
    await expect((await getInvoicePdfService(env)).request(OWNER, id)).resolves.toEqual(queued);
    await expect((await getInvoicePdfService(complete)).request(OWNER, id)).resolves.toEqual(queued);
    await client.close();
    vi.restoreAllMocks();
  });
});

describe("getReminderService", () => {
  it("fails on missing config, then finds candidates through an indexed query", async () => {
    await closeInvoiceRuntime();
    await expect(getReminderService({})).rejects.toThrow("MONGODB_URI");
    await expect(getReminderService()).rejects.toThrow("MONGODB_URI");
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt_reminders" };
    await expect((await getReminderService(env)).candidates()).resolves.toEqual([]);
    const client = await new MongoClient(server.getUri()).connect();
    const indexes = await client.db(invoiceDbName(APP_ID, env)).collection("invoices").indexes();
    await client.close();
    expect(indexes).toContainEqual(expect.objectContaining({ key: { reminderSchedule: 1, dueDate: 1 } }));
  });
});

describe("listSelectable", () => {
  it("is absent without a selection, and filtered through the app's store with one", async () => {
    await closeInvoiceRuntime();
    expect(createInvoiceRuntime(APP_ID).listSelectable).toBeUndefined();
    const list = createInvoiceRuntime(APP_ID, undefined, LIST).listSelectable!;
    await expect(list("u", ["c1"])).rejects.toThrow("MONGODB_URI");
    vi.stubEnv("MONGODB_URI", server.getUri());
    await expect(list("u", ["c1"])).resolves.toEqual(await LIST());
    vi.unstubAllEnvs();
  });
});

describe("when the billing index cannot be built", () => {
  it("starts no service, so nothing is issued without it", async () => {
    await closeInvoiceRuntime();
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt_no_index" };
    const client = await new MongoClient(server.getUri()).connect();
    await client.db(invoiceDbName(APP_ID, env)).collection("invoices").createIndex({ ownerId: 1, billedSourceIds: 1 });
    await client.close();
    await expect(getInvoiceService(env)).rejects.toThrow(/index/i);
    await expect(getInvoiceService(env)).rejects.toThrow(/index/i);
  });
});

// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceRuntime, invoiceDbName } from "./runtime";
import { startMongo } from "./test-support";

const APP_ID = "small-business";
const { closeInvoiceRuntime, getInvoiceService } = createInvoiceRuntime(APP_ID);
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
    await first.create("u", {
      customerId: "c1",
      currency: "USD",
      paymentTerms: "30",
      billingAddress: "x",
      taxRate: "",
      language: "",
      reminderSchedule: "",
    });
    const client = await new MongoClient(server.getUri()).connect();
    const count = await client
      .db(invoiceDbName(APP_ID, { MONGODB_DB: "rt" }))
      .collection("invoices")
      .countDocuments();
    await client.close();
    expect(count).toBe(1);
  });

  it("rejects every customer until an ownership check is wired in", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const service = await getInvoiceService(env);
    const result = await service.create("u", {
      customerId: "c1",
      currency: "USD",
      paymentTerms: "30",
      billingAddress: "x",
      taxRate: "",
      language: "",
      reminderSchedule: "",
    });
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
      service.create("u", {
        customerId: "c1",
        currency: "USD",
        paymentTerms: "30",
        billingAddress: "x",
        taxRate: "",
        language: "",
        reminderSchedule: "",
      }),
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

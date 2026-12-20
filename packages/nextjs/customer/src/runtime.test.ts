// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerRuntime, customerDbName } from "./runtime";
import { startMongo } from "./test-support";

const APP_ID = "small-business";
const { closeCustomerRuntime, getCustomerService, getSyncService } = createCustomerRuntime(APP_ID);
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await closeCustomerRuntime();
  await server.stop();
});

describe("customerDbName", () => {
  it("is scoped to the app and honours MONGODB_DB", () => {
    expect(customerDbName(APP_ID, {})).toBe(`invoice_builder_${APP_ID.replaceAll("-", "_")}`);
    expect(customerDbName(APP_ID, { MONGODB_DB: "prod" })).toBe(`prod_${APP_ID.replaceAll("-", "_")}`);
  });
});

describe("getCustomerService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getCustomerService({})).rejects.toThrow("MONGODB_URI");
    const service = await getCustomerService({ MONGODB_URI: server.getUri(), MONGODB_DB: "rt" });
    expect(typeof service.create).toBe("function");
  });

  it("reuses the connection and stores in the app's own database", async () => {
    const first = await getCustomerService({ MONGODB_URI: server.getUri(), MONGODB_DB: "rt" });
    await expect(getCustomerService({})).resolves.toBe(first);
    await first.create("u", {
      name: "A",
      billingEmail: "a@b.co",
      line1: "x",
      line2: "",
      city: "",
      region: "",
      postalCode: "",
      country: "y",
      taxId: "",
      defaultCurrency: "USD",
      defaultPaymentTerms: "",
      defaultTaxRate: "",
      defaultLanguage: "",
      defaultReminderSchedule: "",
    });
    const client = await new MongoClient(server.getUri()).connect();
    const count = await client
      .db(customerDbName(APP_ID, { MONGODB_DB: "rt" }))
      .collection("customers")
      .countDocuments();
    await client.close();
    expect(count).toBe(1);
  });

  it("shares one connection with the sync service and creates its unique indexes", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rt" };
    const sync = await getSyncService(env);
    await expect(getSyncService({})).resolves.toBe(sync);
    const overview = await sync.overview("u");
    expect(overview.map((view) => [view.id, view.configured])).toEqual([["xero", false], ["quickbooks", false], ["hubspot", false]]);
    const client = await new MongoClient(server.getUri()).connect();
    const indexes = await client.db(customerDbName(APP_ID, env)).collection("customer_sync_links").indexes();
    await client.close();
    expect(indexes.some((index) => index.unique === true)).toBe(true);
  });

  it("close is safe when nothing is open", async () => {
    await closeCustomerRuntime();
    await expect(closeCustomerRuntime()).resolves.toBeUndefined();
  });

  it("defaults to process.env", async () => {
    await expect(getCustomerService()).rejects.toThrow("MONGODB_URI");
    await expect(getSyncService()).rejects.toThrow("MONGODB_URI");
  });
});

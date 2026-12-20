// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createPaymentsRuntime, paymentsDbName } from "./runtime";
import { startMongo } from "./test-support";

const APP_ID = "freelancers";
const { closePaymentsRuntime, getPaymentsService } = createPaymentsRuntime(APP_ID);
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await closePaymentsRuntime();
  await server.stop();
});

describe("paymentsDbName", () => {
  it("is scoped to the app and honours MONGODB_DB", () => {
    expect(paymentsDbName("small-business", {})).toBe("invoice_builder_small_business");
    expect(paymentsDbName(APP_ID, { MONGODB_DB: "prod" })).toBe("prod_freelancers");
  });
});

describe("getPaymentsService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getPaymentsService({})).rejects.toThrow("MONGODB_URI");
    const service = await getPaymentsService({ MONGODB_URI: server.getUri(), MONGODB_DB: "pay" });
    expect(typeof service.charge).toBe("function");
  });

  it("stores in the app's own database with the unique charge-key index", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "pay" };
    const own = await createPaymentsRuntime(APP_ID, async () => true).getPaymentsService(env);
    expect(await own.enable("u1", "c1", { setupToken: "tok_x", consent: "on" })).toEqual({ ok: true });
    expect(await (await getPaymentsService(env)).enable("u1", "c1", { setupToken: "tok_x", consent: "on" })).toEqual({
      ok: false,
      notFound: true,
    });
    const client = await new MongoClient(server.getUri()).connect();
    const indexes = await client.db("pay_freelancers").collection("autopay_charges").indexes();
    expect(indexes.some((index) => index.unique && "chargeKey" in index.key)).toBe(true);
    expect(await client.db("pay_other").listCollections().toArray()).toEqual([]);
    await client.close();
  });

  it("does not keep a runtime whose provider setting is invalid", async () => {
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: "pay", PAYMENT_PROVIDER: "stripe" };
    await expect(getPaymentsService(env)).rejects.toThrow("PAYMENT_PROVIDER");
    await expect(getPaymentsService({ MONGODB_URI: server.getUri(), MONGODB_DB: "pay" })).resolves.toBeDefined();
  });
});

describe("closePaymentsRuntime", () => {
  it("is safe with nothing open", async () => {
    await closePaymentsRuntime();
    await closePaymentsRuntime();
  });
});

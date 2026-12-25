// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createStatementStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let store: ReturnType<typeof createStatementStore>;

const T0 = new Date("2026-03-01T10:00:00Z");
const T1 = new Date("2026-03-01T10:01:00Z");
const LONG_AGO = new Date("2026-03-01T09:00:00Z");
const FUTURE = new Date("2026-03-01T11:00:00Z");
const content = { customerName: "Acme", balances: [{ currency: "USD", amount: 10 }], invoices: [] };
const pdf = Buffer.from("%PDF-1.4 test");

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  store = createStatementStore(client.db("statement_store_test"));
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const make = (ownerId = "u1", customerId = "c1") => store.insert({ ownerId, customerId, ...content }, T0);

describe("statement store", () => {
  it("inserts a requested statement and finds the latest per owner and customer", async () => {
    const first = await make("u-latest", "c-latest");
    const second = await store.insert({ ownerId: "u-latest", customerId: "c-latest", ...content }, T1);
    expect((await store.latest("u-latest", "c-latest"))?._id.toHexString()).toBe(second);
    expect((await store.findForCustomer(first, "u-latest", "c-latest"))?.status).toBe("requested");
    expect(await store.latest("other", "c-latest")).toBeNull();
    expect(await store.latest("u-latest", "other")).toBeNull();
  });

  it("only finds a statement through its own owner and customer", async () => {
    const id = await make("u-scope", "c-scope");
    expect(await store.findForCustomer(id, "intruder", "c-scope")).toBeNull();
    expect(await store.findForCustomer(id, "u-scope", "c-other")).toBeNull();
    expect(await store.findForCustomer("not-an-id", "u-scope", "c-scope")).toBeNull();
  });

  it("applies a generated answer once, for the right owner and only while requested", async () => {
    const id = await make("u-gen", "c-gen");
    expect(await store.completeGeneration(id, "intruder", pdf, T1)).toBeNull();
    expect(await store.completeGeneration("bad", "u-gen", pdf, T1)).toBeNull();
    const done = await store.completeGeneration(id, "u-gen", pdf, T1);
    expect(done).toMatchObject({ status: "generated", generatedAt: T1 });
    expect(done?.pdf?.buffer.subarray(0, done.pdf.length()).toString()).toBe("%PDF-1.4 test");
    expect(await store.completeGeneration(id, "u-gen", pdf, T1)).toBeNull();
    expect(await store.failGeneration(id, "u-gen", "late failure", T1)).toBeNull();
  });

  it("records a generation failure and lets a retry reset it with fresh content", async () => {
    const id = await make("u-fail", "c-fail");
    const failed = await store.failGeneration(id, "u-fail", "Could not render", T1);
    expect(failed).toMatchObject({ status: "failed", failureStage: "generation", failureMessage: "Could not render" });
    expect(await store.resetForRetry(id, "intruder", "c-fail", { ...content }, FUTURE, FUTURE)).toBeNull();
    expect(await store.resetForRetry(id, "u-fail", "c-other", { ...content }, FUTURE, FUTURE)).toBeNull();
    const reset = await store.resetForRetry(id, "u-fail", "c-fail", { ...content, balances: [{ currency: "USD", amount: 99 }] }, LONG_AGO, FUTURE);
    expect(reset).toMatchObject({ status: "requested", balances: [{ currency: "USD", amount: 99 }], requestedAt: FUTURE });
    expect(reset).not.toHaveProperty("failureStage");
    expect(await store.resetForRetry(id, "u-fail", "c-fail", { ...content }, LONG_AGO, FUTURE)).toBeNull();
  });

  it("resets a request that is still requested only once it is stale", async () => {
    const id = await make("u-stale", "c-stale");
    expect(await store.resetForRetry(id, "u-stale", "c-stale", { ...content }, LONG_AGO, FUTURE)).toBeNull();
    expect(await store.resetForRetry(id, "u-stale", "c-stale", { ...content }, FUTURE, FUTURE)).not.toBeNull();
  });
});

describe("statement store sending", () => {
  it("claims a generated statement for sending once and records the outcome", async () => {
    const id = await make("u-send", "c-send");
    expect(await store.beginSending(id, "u-send", "c-send", FUTURE, T1)).toBeNull();
    await store.completeGeneration(id, "u-send", pdf, T1);
    expect(await store.beginSending(id, "intruder", "c-send", FUTURE, T1)).toBeNull();
    expect(await store.beginSending(id, "u-send", "c-send", LONG_AGO, T1)).toMatchObject({ status: "sending" });
    expect(await store.beginSending(id, "u-send", "c-send", LONG_AGO, T1)).toBeNull();
    expect(await store.markSent(id, "intruder", "ap@acme.test", T1)).toBeNull();
    expect(await store.markSent(id, "u-send", "ap@acme.test", FUTURE)).toMatchObject({
      status: "sent",
      sentTo: "ap@acme.test",
      sentAt: FUTURE,
    });
    expect(await store.markSent(id, "u-send", "ap@acme.test", FUTURE)).toBeNull();
    expect(await store.beginSending(id, "u-send", "c-send", LONG_AGO, T1)).toMatchObject({ status: "sending" });
  });

  it("keeps the PDF when sending fails and allows sending again", async () => {
    const id = await make("u-resend", "c-resend");
    await store.completeGeneration(id, "u-resend", pdf, T1);
    await store.beginSending(id, "u-resend", "c-resend", LONG_AGO, T1);
    const failed = await store.failSending(id, "u-resend", "The email could not be sent", T1);
    expect(failed).toMatchObject({ status: "failed", failureStage: "sending" });
    expect(failed?.pdf).toBeDefined();
    expect(await store.failSending(id, "u-resend", "again", T1)).toBeNull();
    expect(await store.beginSending(id, "u-resend", "c-resend", LONG_AGO, T1)).toMatchObject({ status: "sending" });
  });

  it("takes over a send that never finished only after it is stale", async () => {
    const id = await make("u-hung", "c-hung");
    await store.completeGeneration(id, "u-hung", pdf, T1);
    await store.beginSending(id, "u-hung", "c-hung", LONG_AGO, T1);
    expect(await store.beginSending(id, "u-hung", "c-hung", LONG_AGO, T1)).toBeNull();
    expect(await store.beginSending(id, "u-hung", "c-hung", FUTURE, FUTURE)).toMatchObject({ status: "sending" });
  });

  it("does not allow sending a statement whose generation failed", async () => {
    const id = await make("u-nogen", "c-nogen");
    await store.failGeneration(id, "u-nogen", "boom", T1);
    expect(await store.beginSending(id, "u-nogen", "c-nogen", FUTURE, T1)).toBeNull();
  });
});

describe("statement store and earlier statements", () => {
  it("drops the single currency and balance when a retry replaces them", async () => {
    const id = await make("u-old", "c-old");
    const statements = client.db("statement_store_test").collection("statements");
    await statements.updateOne({ ownerId: "u-old" }, { $set: { currency: "USD", balance: 10 } });
    await store.failGeneration(id, "u-old", "boom", T1);
    const reset = await store.resetForRetry(id, "u-old", "c-old", content, LONG_AGO, FUTURE);
    expect(reset).not.toHaveProperty("currency");
    expect(reset).not.toHaveProperty("balance");
  });
});

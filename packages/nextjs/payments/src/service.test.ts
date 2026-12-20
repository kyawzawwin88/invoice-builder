// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import { createLocalPaymentProvider, DECLINE_TOKEN, type PaymentProvider } from "./provider";
import { createPaymentsService, ownsNoCustomer } from "./service";
import { createPaymentsStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let n = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

async function setup(provider: PaymentProvider = createLocalPaymentProvider(), owns = true) {
  const db = client.db(`svc_${n++}`);
  const store = createPaymentsStore(db);
  const notices = createInAppNotifications(db);
  await Promise.all([store.ensureIndexes(), notices.ensureIndexes()]);
  const service = createPaymentsService({
    store,
    provider,
    notices,
    ownsCustomer: async () => owns,
    now: () => new Date("2026-03-01T00:00:00Z"),
  });
  return { service, store, db };
}

const invoice = { customerId: "c1", invoiceId: "i1", period: "2026-03", amountMinor: 2500, currency: "USD" };
const consent = { setupToken: "tok_visa", consent: "on" };

describe("enable / disable / status", () => {
  it("fails closed without an ownership check", async () => {
    expect(await ownsNoCustomer("u", "c")).toBe(false);
  });

  it("saves only provider references and the consent record", async () => {
    const { service, db } = await setup();
    expect(await service.status("u1", "c1")).toEqual({ hasMethod: false, enabled: false, notices: [] });
    expect(await service.enable("u1", "c1", consent)).toEqual({ ok: true });
    expect(await service.status("u1", "c1")).toMatchObject({
      hasMethod: true,
      enabled: true,
      consentedAt: new Date("2026-03-01T00:00:00Z"),
    });
    const stored = await db.collection("autopay_settings").findOne({}, { projection: { _id: 0 } });
    expect(Object.keys(stored ?? {}).sort()).toEqual(
      ["autopay", "consent", "createdAt", "customerId", "customerRef", "methodRef", "ownerId", "updatedAt"],
    );
    expect(JSON.stringify(stored)).not.toContain("tok_visa");
    expect(stored?.consent).toMatchObject({ by: "u1", text: expect.stringContaining("charged automatically") });
  });

  it("refuses without consent, for a customer the owner lacks, and when the provider rejects", async () => {
    const { service } = await setup();
    const noConsent = await service.enable("u1", "c1", { setupToken: "tok_visa", consent: "" });
    expect(noConsent).toEqual({ ok: false, errors: { consent: expect.any(String) } });
    expect(await service.status("u1", "c1")).toMatchObject({ hasMethod: false });

    const stranger = await setup(undefined, false);
    expect(await stranger.service.enable("u1", "c9", consent)).toEqual({ ok: false, notFound: true });

    const refusing = await setup({
      savePaymentMethod: async () => {
        throw new Error("secret provider detail");
      },
      charge: async () => ({ ok: true, chargeRef: "x" }),
    });
    const refused = await refusing.service.enable("u1", "c1", consent);
    expect(refused).toEqual({ ok: false, errors: { setupToken: expect.not.stringContaining("secret") } });
  });

  it("turns autopay off and keeps the saved method", async () => {
    const { service } = await setup();
    expect(await service.disable("u1", "c1")).toBe(false);
    await service.enable("u1", "c1", consent);
    expect(await service.disable("u1", "c1")).toBe(true);
    expect(await service.status("u1", "c1")).toMatchObject({ hasMethod: true, enabled: false });
    expect((await service.status("u1", "c1")).consentedAt).toBeInstanceOf(Date);
  });
});

describe("charge", () => {
  it("rejects an amount that is not a positive whole number of minor units", async () => {
    const { service } = await setup();
    for (const amountMinor of [0, -1, 1.5, Number.NaN]) {
      await expect(service.charge("u1", { ...invoice, amountMinor })).rejects.toThrow(RangeError);
    }
  });

  it("skips when autopay was never set up or is off", async () => {
    const provider = createLocalPaymentProvider();
    const { service } = await setup(provider);
    expect(await service.charge("u1", invoice)).toEqual({ status: "skipped", reason: "autopay-off" });
    await service.enable("u1", "c1", consent);
    await service.disable("u1", "c1");
    expect(await service.charge("u1", invoice)).toEqual({ status: "skipped", reason: "autopay-off" });
    expect(provider.charged).toHaveLength(0);
  });

  it("charges an invoice once however often the run is retried, even concurrently", async () => {
    const provider = createLocalPaymentProvider();
    const { service, store } = await setup(provider);
    await service.enable("u1", "c1", consent);
    const results = await Promise.all(Array.from({ length: 6 }, () => service.charge("u1", invoice)));
    expect(provider.charged).toHaveLength(1);
    expect(provider.charged[0].idempotencyKey).toBe("i1:2026-03");
    expect(results.every((result) => result.status === "succeeded" || result.status === "pending")).toBe(true);
    const again = await service.charge("u1", invoice);
    expect(again).toEqual({ status: "succeeded", chargeRef: expect.any(String), duplicate: true });
    expect(provider.charged).toHaveLength(1);
    await service.charge("u1", { ...invoice, period: "2026-04" });
    expect(provider.charged).toHaveLength(2);
    expect(await store.beginCharge({ ownerId: "u1", customerId: "c1", chargeKey: "i1:2026-03" } as never)).toMatchObject({
      claimed: false,
      existing: { status: "succeeded" },
    });
  });

  it("notifies once on a failed charge and does not charge again on retry", async () => {
    const provider = createLocalPaymentProvider();
    const { service } = await setup(provider);
    await service.enable("u1", "c1", { setupToken: DECLINE_TOKEN, consent: "on" });
    expect(await service.charge("u1", invoice)).toEqual({ status: "failed", reason: "card_declined", duplicate: false });
    expect(await service.charge("u1", invoice)).toEqual({ status: "failed", reason: "card_declined", duplicate: true });
    expect(provider.charged).toHaveLength(1);
    const { notices } = await service.status("u1", "c1");
    expect(notices).toHaveLength(1);
    expect(notices[0]).toContain("card_declined");
  });

  it("finishes a charge left pending by a run that stopped, with the same idempotency key", async () => {
    const provider = createLocalPaymentProvider();
    const { service, store } = await setup(provider);
    await service.enable("u1", "c1", consent);
    await store.beginCharge({
      ownerId: "u1",
      customerId: "c1",
      chargeKey: "i1:2026-03",
      amountMinor: 2500,
      currency: "USD",
      status: "pending",
      createdAt: new Date(),
    });
    const result = await service.charge("u1", invoice);
    expect(result).toMatchObject({ status: "succeeded", duplicate: true });
    expect(provider.charged).toHaveLength(1);
  });

  it("leaves the charge pending when the provider call itself fails, then settles on retry", async () => {
    let calls = 0;
    const local = createLocalPaymentProvider();
    const flaky: PaymentProvider = {
      savePaymentMethod: local.savePaymentMethod,
      charge: async (request) => {
        if (calls++ === 0) {
          throw new Error("network");
        }
        return local.charge(request);
      },
    };
    const { service } = await setup(flaky);
    await service.enable("u1", "c1", consent);
    expect(await service.charge("u1", invoice)).toEqual({ status: "pending" });
    expect(await service.charge("u1", invoice)).toMatchObject({ status: "succeeded", duplicate: true });
    expect(local.charged).toHaveLength(1);
  });
});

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

describe("beginSetup", () => {
  it("returns the provider's token for a customer the owner has", async () => {
    const { service } = await setup();
    const result = await service.beginSetup("u1", "c1");
    expect(result).toEqual({ ok: true, setupToken: expect.stringMatching(/^tok_local_/) });
    expect(await service.enable("u1", "c1", { setupToken: (result as { setupToken: string }).setupToken, consent: "on" })).toEqual({ ok: true });
  });

  it("refuses a customer the owner does not have", async () => {
    const { service } = await setup(createLocalPaymentProvider(), false);
    expect(await service.beginSetup("u1", "c1")).toEqual({ ok: false, notFound: true });
  });

  it("reports a provider failure without echoing its message", async () => {
    const broken: PaymentProvider = {
      ...createLocalPaymentProvider(),
      createSetupToken: async () => {
        throw new Error("secret provider detail");
      },
    };
    const { service } = await setup(broken);
    const result = await service.beginSetup("u1", "c1");
    expect(result).toEqual({ ok: false, error: "The payment provider could not start a payment method setup" });
    expect(JSON.stringify(result)).not.toContain("secret");
  });
});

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
      createSetupToken: async () => ({ setupToken: "tok_x" }),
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
      customerRef: "cus_stored",
      methodRef: "pm_stored",
      amountMinor: 2500,
      currency: "USD",
      status: "pending",
      createdAt: new Date(),
    });
    const result = await service.charge("u1", invoice);
    expect(result).toMatchObject({ status: "succeeded", duplicate: true });
    expect(provider.charged).toHaveLength(1);
  });

  it("retries with the inputs stored on the first claim, not the current method or request", async () => {
    const provider = createLocalPaymentProvider();
    const { service, store } = await setup(provider);
    await service.enable("u1", "c1", { setupToken: DECLINE_TOKEN, consent: "on" });
    await store.beginCharge({
      ownerId: "u1",
      customerId: "c1",
      chargeKey: "i1:2026-03",
      customerRef: "cus_first",
      methodRef: "pm_local_decline",
      amountMinor: 900,
      currency: "EUR",
      status: "pending",
      createdAt: new Date(),
    });
    await service.enable("u1", "c1", consent); // the customer's method is replaced meanwhile
    const result = await service.charge("u1", invoice);
    expect(result).toMatchObject({ status: "failed", reason: "card_declined" });
    expect(provider.charged).toEqual([
      { idempotencyKey: "i1:2026-03", customerRef: "cus_first", methodRef: "pm_local_decline", amountMinor: 900, currency: "EUR" },
    ]);
  });

  it("records the claim inputs on the charge", async () => {
    const { service, db } = await setup();
    await service.enable("u1", "c1", consent);
    await service.charge("u1", invoice);
    expect(await db.collection("autopay_charges").findOne({}, { projection: { _id: 0 } })).toMatchObject({
      customerRef: expect.stringMatching(/^cus_local_/),
      methodRef: expect.stringMatching(/^pm_local_/),
      amountMinor: 2500,
      currency: "USD",
      status: "succeeded",
    });
  });

  it("settles after a restart between the provider's success and the database settlement, without charging twice", async () => {
    const db = client.db(`svc_${n++}`);
    const notices = createInAppNotifications(db);
    const store = createPaymentsStore(db);
    await Promise.all([store.ensureIndexes(), notices.ensureIndexes()]);
    const build = (provider: PaymentProvider, paymentsStore: typeof store) =>
      createPaymentsService({ store: paymentsStore, provider, notices, ownsCustomer: async () => true });

    const before = createLocalPaymentProvider();
    const crashing = { ...store, settleCharge: async () => Promise.reject(new Error("process died")) };
    await build(before, store).enable("u1", "c1", consent);
    await expect(build(before, crashing as never).charge("u1", invoice)).rejects.toThrow("process died");
    expect(before.charged).toHaveLength(1);
    expect(await db.collection("autopay_charges").countDocuments({ status: "pending" })).toBe(1);

    // New process: fresh provider and service instances; nothing in memory survives.
    const after = createLocalPaymentProvider();
    const settled = await build(after, createPaymentsStore(db)).charge("u1", invoice);
    const original = await before.charge(before.charged[0]);
    expect(settled).toEqual({ status: "succeeded", chargeRef: (original as { chargeRef: string }).chargeRef, duplicate: true });
    expect(await db.collection("autopay_charges").countDocuments({ status: "succeeded" })).toBe(1);
    expect(await db.collection("autopay_charges").countDocuments({})).toBe(1);
    expect(after.charged[0]).toEqual(before.charged[0]);
  });

  it("leaves the charge pending when the provider call itself fails, then settles on retry", async () => {
    let calls = 0;
    const local = createLocalPaymentProvider();
    const flaky: PaymentProvider = {
      createSetupToken: local.createSetupToken,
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

describe("payInvoice", () => {
  const pay = { customerId: "c1", invoiceId: "i1", amountMinor: 2500, currency: "USD", setupToken: "tok_visa" };

  it("rejects an amount that is not a positive whole number of minor units", async () => {
    const { service } = await setup();
    await expect(service.payInvoice("u1", { ...pay, amountMinor: 0 })).rejects.toThrow(RangeError);
  });

  it("refuses a customer the owner does not have, before the provider is called", async () => {
    const provider = createLocalPaymentProvider();
    const { service } = await setup(provider, false);
    expect(await service.payInvoice("u1", pay)).toEqual({ status: "notFound" });
    expect(provider.charged).toHaveLength(0);
  });

  it("rejects something that is not a provider token", async () => {
    const provider = createLocalPaymentProvider();
    const { service } = await setup(provider);
    expect(await service.payInvoice("u1", { ...pay, setupToken: "4242424242424242" })).toMatchObject({ status: "rejected" });
    expect(provider.charged).toHaveLength(0);
  });

  it("rejects a token the provider refuses to save, without echoing its message", async () => {
    const provider = createLocalPaymentProvider();
    provider.savePaymentMethod = async () => {
      throw new Error("secret provider text");
    };
    const { service } = await setup(provider);
    const result = await service.payInvoice("u1", pay);
    expect(result).toEqual({ status: "rejected", error: "The payment provider could not use this payment method" });
  });

  it("charges once whether or not autopay is on, saves nothing, and replays a token without charging again", async () => {
    const provider = createLocalPaymentProvider();
    const { service, store } = await setup(provider);
    const first = await service.payInvoice("u1", pay);
    expect(first).toMatchObject({ status: "succeeded", duplicate: false });
    expect(await service.payInvoice("u1", pay)).toMatchObject({ status: "succeeded", duplicate: true });
    expect(provider.charged).toHaveLength(1);
    expect(provider.charged[0]).toMatchObject({ idempotencyKey: "i1:portal:tok_visa", amountMinor: 2500, currency: "USD" });
    expect(await store.findSetting("u1", "c1")).toBeNull();
  });

  it("notes a decline for the owner and allows a retry with a new token", async () => {
    const provider = createLocalPaymentProvider();
    const { service } = await setup(provider);
    const declined = await service.payInvoice("u1", { ...pay, setupToken: DECLINE_TOKEN });
    expect(declined).toMatchObject({ status: "failed", reason: "card_declined", duplicate: false });
    expect(await service.status("u1", "c1")).toMatchObject({
      notices: ["A payment of invoice i1 from the client portal failed (card_declined)."],
    });
    expect(await service.payInvoice("u1", pay)).toMatchObject({ status: "succeeded" });
  });
});

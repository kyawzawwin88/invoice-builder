// @vitest-environment node
import { createInAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import { createLocalPaymentProvider, DECLINE_TOKEN, type PaymentProvider } from "./provider";
import { createPaymentsService } from "./service";
import { consent, setupPayments } from "./service-test-support";
import { createPaymentsStore } from "./store";

const { setup, freshDb } = setupPayments();

const invoice = { customerId: "c1", invoiceId: "i1", period: "2026-03", amountMinor: 2500, currency: "USD" };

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
    const db = freshDb();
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

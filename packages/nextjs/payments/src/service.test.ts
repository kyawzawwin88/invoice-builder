// @vitest-environment node
import { createLocalPaymentProvider, DECLINE_TOKEN, type PaymentProvider } from "./provider";
import { ownsNoCustomer } from "./service";
import { consent, setupPayments } from "./service-test-support";

const { setup } = setupPayments();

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
    expect(await service.resume("u1", "c1")).toBe(false);
    await service.enable("u1", "c1", consent);
    expect(await service.disable("u1", "c1")).toBe(true);
    expect(await service.status("u1", "c1")).toMatchObject({ hasMethod: true, enabled: false });
    expect((await service.status("u1", "c1")).consentedAt).toBeInstanceOf(Date);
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

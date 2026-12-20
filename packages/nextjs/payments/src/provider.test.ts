import {
  createLocalPaymentProvider,
  createPaymentProvider,
  DECLINE_TOKEN,
  localCharges,
} from "./provider";

const request = {
  idempotencyKey: "i1:2026-03",
  customerRef: "cus",
  methodRef: "pm",
  amountMinor: 1000,
  currency: "USD",
};

describe("local payment provider", () => {
  it("saves a method as references only and is deterministic", async () => {
    const provider = createLocalPaymentProvider();
    const a = await provider.savePaymentMethod({ setupToken: "tok_visa", customerKey: "u1:c1" });
    const b = await provider.savePaymentMethod({ setupToken: "tok_visa", customerKey: "u1:c1" });
    expect(a).toEqual(b);
    expect(a.customerRef).toMatch(/^cus_local_/);
    expect(a.methodRef).toMatch(/^pm_local_/);
  });

  it("rejects anything that is not a provider token, such as a card number", async () => {
    const provider = createLocalPaymentProvider();
    await expect(
      provider.savePaymentMethod({ setupToken: "4242424242424242", customerKey: "u1:c1" }),
    ).rejects.toThrow("rejected");
  });

  it("issues a setup token the provider accepts, the same for the same customer", async () => {
    const provider = createLocalPaymentProvider();
    const { setupToken } = await provider.createSetupToken({ customerKey: "u1:c1" });
    expect(setupToken).toMatch(/^tok_local_/);
    expect(await provider.createSetupToken({ customerKey: "u1:c1" })).toEqual({ setupToken });
    expect((await provider.createSetupToken({ customerKey: "u1:c2" })).setupToken).not.toBe(setupToken);
    expect((await provider.savePaymentMethod({ setupToken, customerKey: "u1:c1" })).methodRef).toMatch(/^pm_local_/);
  });

  it("answers a replayed key the same after a restart, with no memory of the first call", async () => {
    const first = await createLocalPaymentProvider().charge(request);
    const restarted = createLocalPaymentProvider();
    expect(await restarted.charge(request)).toEqual(first);
    expect(await restarted.charge({ ...request, methodRef: "pm_local_decline" })).toEqual({
      ok: false,
      reason: "card_declined",
    });
  });

  it("charges once per idempotency key and returns the same outcome after", async () => {
    const provider = createLocalPaymentProvider();
    const first = await provider.charge(request);
    const second = await provider.charge(request);
    expect(first).toEqual({ ok: true, chargeRef: expect.stringMatching(/^ch_local_/) });
    expect(second).toEqual(first);
    expect(provider.charged).toHaveLength(1);
    await provider.charge({ ...request, idempotencyKey: "i1:2026-04" });
    expect(provider.charged).toHaveLength(2);
  });

  it("declines charges to the decline method", async () => {
    const provider = createLocalPaymentProvider();
    const saved = await provider.savePaymentMethod({ setupToken: DECLINE_TOKEN, customerKey: "k" });
    expect(await provider.charge({ ...request, methodRef: saved.methodRef })).toEqual({
      ok: false,
      reason: "card_declined",
    });
  });
});

describe("createPaymentProvider", () => {
  it("uses the shared local provider by default and names the variable for an unsupported one", async () => {
    expect(localCharges()).toEqual([]);
    const provider = createPaymentProvider({});
    expect(createPaymentProvider({ PAYMENT_PROVIDER: "local" })).toBe(provider);
    await provider.charge({ ...request, idempotencyKey: "shared" });
    expect(localCharges().map((charge) => charge.idempotencyKey)).toEqual(["shared"]);
    expect(() => createPaymentProvider({ PAYMENT_PROVIDER: "stripe" })).toThrow("PAYMENT_PROVIDER");
  });
});

// @vitest-environment node
import { row, setupPortalService } from "./service-test-support";

const setup = setupPortalService();

describe("remaining balances", () => {
  const mine = { ownerId: "u1", customerId: "c1" };
  const partial = { ...row("i-part", "issued", 6000), total: 10000 };
  const loadSubject = async () => ({ customerName: "Acme", currency: "SGD", recipient: "ap@acme.test", invoices: [partial] });

  it("shows total and balance, with a statement balance in the invoice's currency", async () => {
    const { service } = await setup({ loadSubject });
    const overview = await service.overview(mine);
    expect(overview).toMatchObject({ paymentAvailable: true, invoices: [{ total: 10000, balance: 6000, currency: "USD" }] });
    expect(overview?.statement.balances).toEqual([{ currency: "USD", amount: 6000 }]);
  });

  it("charges what is left in the invoice's currency when a payment port is supplied", async () => {
    const { service, payInvoice } = await setup({ loadSubject });
    await service.pay(mine, "i-part", "tok_visa");
    expect(payInvoice).toHaveBeenCalledWith("u1", expect.objectContaining({ amountMinor: 6000, currency: "USD" }));
  });
});

describe("without a payment port", () => {
  const mine = { ownerId: "u1", customerId: "c1" };

  it("offers no payment and refuses a submitted one, charging and changing nothing", async () => {
    const { service, payInvoice, paid } = await setup({ payment: undefined });
    expect((await service.overview(mine))?.paymentAvailable).toBe(false);
    expect(await service.pay(mine, "i-open", "tok_visa")).toEqual({ ok: false, error: "Online payment is not available" });
    expect(await service.pay(mine, "i-u2", "tok_visa")).toEqual({ ok: false, notFound: true });
    expect(payInvoice).not.toHaveBeenCalled();
    expect(paid).toEqual([]);
  });

  it("does not ask the customer to pay in the link email", async () => {
    const without = await setup({ payment: undefined });
    await without.service.sendLink("u1", "c1");
    expect(without.sent[0]?.text).not.toContain("pay");
    const withPort = await setup();
    await withPort.service.sendLink("u1", "c1");
    expect(withPort.sent[0]?.text).toContain("and to pay what is open");
  });
});

import { STATEMENT_EVENTS, callbackEventSchema, requestedEventSchema } from "./contracts";

const requested = {
  event: STATEMENT_EVENTS.requested,
  statementId: "s1",
  ownerId: "u1",
  callbackUrl: "https://app.test/api/webhooks/statements",
  customerName: "Acme",
  generatedAt: "2026-03-01",
  balances: [{ currency: "USD", amount: 10 }],
  invoices: [{ id: "i1", createdAt: "2026-02-01", status: "overdue", currency: "USD", amount: 10 }],
};

describe("requestedEventSchema", () => {
  it("accepts a statement request", () => {
    expect(requestedEventSchema.safeParse(requested).success).toBe(true);
  });

  it("accepts an issued invoice", () => {
    const invoices = [{ ...requested.invoices[0], status: "issued" }];
    expect(requestedEventSchema.safeParse({ ...requested, invoices }).success).toBe(true);
  });

  it.each([
    ["a wrong event name", { ...requested, event: "statement.pdf.other" }],
    ["a missing owner", { ...requested, ownerId: "" }],
    ["a callback that is not a URL", { ...requested, callbackUrl: "nope" }],
    ["a negative balance", { ...requested, balances: [{ currency: "USD", amount: -1 }] }],
    ["no balance", { ...requested, balances: [] }],
    ["a balance that is not whole minor units", { ...requested, balances: [{ currency: "USD", amount: 0.5 }] }],
    ["a line without a currency", { ...requested, invoices: [{ ...requested.invoices[0], currency: "" }] }],
    ["a non-open invoice", { ...requested, invoices: [{ ...requested.invoices[0], status: "paid" }] }],
  ])("rejects %s", (_name, payload) => {
    expect(requestedEventSchema.safeParse(payload).success).toBe(false);
  });
});

describe("callbackEventSchema", () => {
  const generated = { event: STATEMENT_EVENTS.generated, statementId: "s1", ownerId: "u1", pdfBase64: "JVBERg==" };
  const failed = { event: STATEMENT_EVENTS.failed, statementId: "s1", ownerId: "u1", reason: "Could not render" };

  it("accepts the worker's generated and failed answers", () => {
    expect(callbackEventSchema.safeParse(generated).success).toBe(true);
    expect(callbackEventSchema.safeParse(failed).success).toBe(true);
  });

  it.each([
    ["the request event", requested],
    ["an unknown event", { ...generated, event: "statement.pdf.unknown" }],
    ["a missing statement id", { ...generated, statementId: undefined }],
    ["a PDF that is not base64", { ...generated, pdfBase64: "not base64!" }],
    ["an empty PDF", { ...generated, pdfBase64: "" }],
    ["a failure without a reason", { ...failed, reason: "" }],
    ["a failure reason that is too long", { ...failed, reason: "x".repeat(201) }],
    ["a non-object", "text"],
    ["null", null],
  ])("rejects %s", (_name, payload) => {
    expect(callbackEventSchema.safeParse(payload).success).toBe(false);
  });
});

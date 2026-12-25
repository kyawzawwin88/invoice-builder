// @vitest-environment node
import { readScheduleForm } from "./schedule-form";
import { toTemplateInput } from "./template-input";
import { TEMPLATE_ROWS, templateForm } from "./template-test-support";

const CUSTOMER = "b".repeat(24);
const parse = (data: FormData) => toTemplateInput(CUSTOMER, readScheduleForm(data), data, { language: "en", term: "client" });
const row = (quantity: string, unitPrice: string) => [{ description: "Work", quantity, unitPrice }];

describe("toTemplateInput", () => {
  it("words the invoice rules in the reader's language", () => {
    const data = templateForm({ billingAddress: "" }, row("0", "1"));
    const result = toTemplateInput(CUSTOMER, readScheduleForm(data), data, { language: "my", term: "client" });
    expect(result).toMatchObject({
      ok: false,
      errors: { billingAddress: expect.stringMatching(/[\u1000-\u109f]/) },
      lineItemErrors: { 0: { quantity: expect.stringMatching(/[\u1000-\u109f]/) } },
    });
  });

  it("computes the amount from the line items and tax, ignoring a posted amount", () => {
    expect(parse(templateForm({ amount: "1.00", customerId: "f".repeat(24) }))).toEqual({
      ok: true,
      input: {
        customerId: CUSTOMER,
        name: "Retainer",
        intervalMonths: 1,
        nextDueAt: new Date("2026-03-15T00:00:00Z"),
        currency: "USD",
        amountMinor: 8614,
        defaults: {
          sellerName: "Kim Studio",
          sellerBillingAddress: "1 Main St",
          paymentTerms: 14,
          billingAddress: "2 Side Rd\nBangkok",
          taxRate: 7,
          language: "en",
          reminderSchedule: "after-3",
          lineItems: [
            { description: "Hosting", quantity: 2, unitPrice: 10.25 },
            { description: "Support", quantity: 1.5, unitPrice: 40 },
          ],
        },
      },
    });
  });
});

describe("toTemplateInput currencies and errors", () => {
  it("keeps JPY in whole yen", () => {
    const data = templateForm({ currency: "JPY", taxRate: "10" }, row("1", "1000"));
    expect(parse(data)).toMatchObject({ ok: true, input: { currency: "JPY", amountMinor: 1100 } });
  });

  it("returns every schedule, defaults and row error at once", () => {
    const fields = {
      name: "x".repeat(81),
      intervalMonths: "13",
      nextDue: "2026-02-31",
      currency: "ZZZ",
      paymentTerms: "-1",
      billingAddress: "",
      taxRate: "101",
    };
    const result = parse(templateForm(fields, row("0", "abc")));
    expect(result).toMatchObject({
      ok: false,
      lineItemErrors: { 0: { quantity: expect.any(String), unitPrice: expect.any(String) } },
    });
    const errors = (result as { errors: object }).errors;
    expect(Object.keys(errors).sort()).toEqual(
      ["billingAddress", "currency", "intervalMonths", "name", "nextDue", "paymentTerms", "taxRate"],
    );
  });

});

describe("toTemplateInput refusals", () => {
  it("refuses a due date that is missing, not a date or would roll over", () => {
    for (const nextDue of ["", "soon", "2026-13-01", "2026-02-31"]) {
      expect(parse(templateForm({ nextDue }))).toMatchObject({ errors: { nextDue: "Choose a real due date" } });
    }
  });

  it("needs a line item and a usable total", () => {
    const refused: [unknown, RegExp][] = [
      [[], /at least one/],
      [[{ description: "", quantity: "", unitPrice: "" }], /at least one/],
      [row("1", "0"), /more than zero/],
      [row("1", "9".repeat(20)), /too large/],
      [row("9".repeat(400), "1"), /too large/],
      [row("1", "9".repeat(400)), /too large/],
    ];
    for (const [rows, message] of refused) {
      expect(parse(templateForm({}, rows))).toMatchObject({ ok: false, errors: { lineItems: expect.stringMatching(message) } });
    }
    expect(parse(templateForm({ name: "x".repeat(81) }, row("1", "0")))).toMatchObject({
      errors: { name: expect.any(String), lineItems: expect.any(String) },
    });
    expect(parse(templateForm({}, TEMPLATE_ROWS))).toMatchObject({ ok: true });
  });
});

import { ObjectId } from "mongodb";
import type { InvoiceDoc } from "./store";
import { MAX_VOID_REASON_LENGTH, validateVoidReason, voidRefusalOf } from "./void-rules";

const doc = (fields: Partial<InvoiceDoc> = {}) =>
  ({
    _id: new ObjectId(),
    status: "issued",
    currency: "USD",
    taxRate: null,
    totals: { subtotal: 100, tax: 0, total: 100 },
    ...fields,
  }) as InvoiceDoc;

const paid = { amount: 1, date: new Date("2026-03-10T00:00:00Z"), reference: "x" };

describe("voidRefusalOf", () => {
  it.each(["issued", "due-soon", "overdue"] as const)("allows an unpaid %s invoice", (status) => {
    expect(voidRefusalOf(doc({ status }))).toBeUndefined();
    expect(voidRefusalOf(doc({ status, payments: [] }))).toBeUndefined();
  });

  it("allows an issued invoice saved without amounts, whose total is unknown", () => {
    expect(voidRefusalOf(doc({ totals: undefined }))).toBeUndefined();
  });

  it.each([
    ["draft", "draft", { status: "draft" }],
    ["void invoice", "void", { status: "void" }],
    ["partially paid invoice", "has-payments", { payments: [paid] }],
    ["invoice paid by payments", "has-payments", { status: "paid", payments: [{ ...paid, amount: 100 }] }],
    ["invoice marked paid without payments", "paid", { status: "paid" }],
    ["known total of zero, which shows as paid", "paid", { totals: { subtotal: 0, tax: 0, total: 0 } }],
  ] as const)("refuses a %s as %s", (_name, refusal, fields) => {
    expect(voidRefusalOf(doc(fields as Partial<InvoiceDoc>))).toBe(refusal);
  });
});

describe("validateVoidReason", () => {
  it("trims and counts a line break once", () => {
    expect(validateVoidReason("  Wrong\r\ncustomer  ")).toEqual({ ok: true, value: "Wrong\ncustomer" });
    const longest = `${"a".repeat(MAX_VOID_REASON_LENGTH - 2)}\r\nb`;
    expect(validateVoidReason(longest).ok).toBe(true);
  });

  it("requires a reason", () => {
    expect(validateVoidReason(" \r\n ")).toEqual({ ok: false, error: "reasonRequired" });
  });

  it("limits the length", () => {
    expect(validateVoidReason("a".repeat(MAX_VOID_REASON_LENGTH + 1))).toEqual({
      ok: false,
      error: { key: "reasonLong", values: { max: 500 } },
    });
  });
});

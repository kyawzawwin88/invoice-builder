import { ObjectId } from "mongodb";
import {
  invoiceStatusOf,
  issuedTotalOf,
  MAX_REFERENCE_LENGTH,
  parseMinorUnits,
  readPayment,
  remainingBalanceOf,
  validatePayment,
  type PaymentValues,
} from "./payment-rules";
import type { InvoiceDoc } from "./store";

const NOW = new Date("2026-03-20T12:00:00Z");

const invoice = (fields: Partial<InvoiceDoc> = {}) =>
  ({
    _id: new ObjectId(),
    status: "issued",
    currency: "USD",
    taxRate: null,
    createdAt: new Date("2026-03-01T00:00:00Z"),
    issuedAt: new Date("2026-03-04T23:30:00Z"),
    totals: { subtotal: 10000, tax: 0, total: 10000 },
    ...fields,
  }) as InvoiceDoc;

const valid: PaymentValues = { amount: "40", date: "2026-03-10", reference: " TX-1 " };
const errorsOf = (values: Partial<PaymentValues>, doc = invoice(), now = NOW) => {
  const result = validatePayment({ ...valid, ...values }, doc, now);
  return result.ok ? {} : result.errors;
};

describe("parseMinorUnits", () => {
  it.each([
    ["1050", 0, 1050],
    ["10", 2, 1000],
    ["10.5", 2, 1050],
    [" 10.05 ", 2, 1005],
    ["0.29", 2, 29],
    ["1.005", 3, 1005],
    ["90071992547409.91", 2, Number.MAX_SAFE_INTEGER],
  ])("reads %j with %i decimals exactly", (text, digits, units) => {
    expect(parseMinorUnits(text, digits)).toBe(units);
  });

  it.each([
    ["90071992547409.92", 2],
    ["9007199254740993", 0],
    ["9".repeat(400), 2],
  ])("reads %j, too large to hold exactly, as infinite", (text, digits) => {
    expect(parseMinorUnits(text, digits)).toBe(Infinity);
  });

  it.each([
    ["10.50", 0],
    ["10.", 0],
    ["10.505", 2],
    ["10.500", 2],
    ["1.0005", 3],
    ["-1", 2],
    ["+1", 2],
    ["1e3", 2],
    ["1,000", 2],
    ["1,5", 2],
    ["1 000", 2],
    [".5", 2],
    ["5.", 2],
    ["0x10", 2],
    ["", 2],
    ["   ", 2],
    ["abc", 2],
  ])("refuses %j with %i decimals", (text, digits) => {
    expect(parseMinorUnits(text, digits)).toBeNull();
  });
});

describe("balance", () => {
  const payments = [
    { amount: 2500, date: NOW, reference: "a" },
    { amount: 1500, date: NOW, reference: "b" },
  ];

  it("is the issued total less the payments", () => {
    expect(remainingBalanceOf(invoice())).toBe(10000);
    expect(remainingBalanceOf(invoice({ payments }))).toBe(6000);
  });

  it("is nothing on an invoice marked paid without payments", () => {
    expect(remainingBalanceOf(invoice({ status: "paid" }))).toBe(0);
  });

  it("takes the snapshot's total, then the stored one, then that of the rows", () => {
    const snapshot = { totals: { subtotal: 700, tax: 0, total: 700 }, currency: "USD" } as InvoiceDoc["snapshot"];
    expect(issuedTotalOf(invoice({ snapshot }))).toBe(700);
    expect(issuedTotalOf(invoice())).toBe(10000);
    const lineItems = [{ description: "Work", quantity: 2, unitPrice: 3 }];
    expect(issuedTotalOf(invoice({ totals: undefined, lineItems }))).toBe(600);
  });
});

describe("readPayment", () => {
  it("reads the three fields, blank when absent", () => {
    const data = new FormData();
    data.set("amount", "5");
    expect(readPayment(data)).toEqual({ amount: "5", date: "", reference: "" });
  });
});

describe("validatePayment", () => {
  it("returns minor units, the UTC day and the trimmed reference", () => {
    expect(validatePayment(valid, invoice(), NOW)).toEqual({
      ok: true,
      value: { amount: 4000, date: new Date("2026-03-10T00:00:00Z"), reference: "TX-1" },
    });
  });

  it.each(["", "0", "0.00", "-5", "1e2", "10.505"])("refuses the amount %j", (amount) => {
    expect(errorsOf({ amount })).toEqual({ amount: "Enter an amount greater than 0 with at most 2 decimals" });
  });

  it("allows no decimals in a zero-decimal currency, the snapshot's", () => {
    const snapshot = { currency: "JPY", totals: { subtotal: 100, tax: 0, total: 100 } } as InvoiceDoc["snapshot"];
    expect(errorsOf({ amount: "10.50" }, invoice({ snapshot }))).toEqual({
      amount: "Enter an amount greater than 0 with no decimals",
    });
  });

  it.each(["", "2026-02-30", "2026-13-01", "10/03/2026", "2026-3-10"])("refuses the date %j", (date) => {
    expect(errorsOf({ date })).toEqual({ date: "Enter a valid date" });
  });

  it("accepts from the UTC issue day, whatever the time of issue", () => {
    expect(errorsOf({ date: "2026-03-04" })).toEqual({});
    expect(errorsOf({ date: "2026-03-03" })).toEqual({ date: "The date cannot be before the issue date" });
  });

  it("uses the creation day when no issue date was recorded", () => {
    const doc = invoice({ issuedAt: undefined });
    expect(errorsOf({ date: "2026-03-01" }, doc)).toEqual({});
    expect(errorsOf({ date: "2026-02-28" }, doc)).toHaveProperty("date");
  });

  it.each([
    ["2026-03-20T09:59:59Z", "2026-03-20"],
    ["2026-03-20T10:00:00Z", "2026-03-21"],
  ])("at %s accepts up to %s, today at UTC+14", (now, last) => {
    const after = new Date(new Date(`${last}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
    expect(errorsOf({ date: last }, invoice(), new Date(now))).toEqual({});
    expect(errorsOf({ date: after }, invoice(), new Date(now))).toEqual({ date: "The date cannot be in the future" });
  });

  it("needs a reference of 1 to 100 characters after trimming", () => {
    expect(errorsOf({ reference: "   " })).toEqual({ reference: "Reference is required" });
    expect(errorsOf({ reference: ` ${"x".repeat(MAX_REFERENCE_LENGTH)} ` })).toEqual({});
    expect(errorsOf({ reference: "x".repeat(MAX_REFERENCE_LENGTH + 1) })).toEqual({
      reference: "Reference must be at most 100 characters",
    });
  });

  it("leaves an amount above the balance to the write, unless another field is wrong", () => {
    expect(errorsOf({ amount: "100.01" })).toEqual({});
    expect(errorsOf({ amount: "100.01", reference: "" })).toEqual({
      amount: "The amount is more than the remaining balance of $100.00",
      reference: "Reference is required",
    });
  });

  it.each(["99999999999999999", "9".repeat(400)])("calls the amount %j above the balance and never accepts it", (amount) => {
    expect(validatePayment({ ...valid, amount }, invoice(), NOW)).toEqual({
      ok: false,
      errors: { amount: "The amount is more than the remaining balance of $100.00" },
    });
  });

  it("shows every field's own error at once", () => {
    expect(Object.keys(errorsOf({ amount: "", date: "", reference: "" }))).toEqual(["amount", "date", "reference"]);
  });
});

describe("invoiceStatusOf", () => {
  const due = (iso: string) => new Date(`${iso}T00:00:00Z`);
  const paying = (...amounts: number[]) => amounts.map((amount) => ({ amount, date: due("2026-03-10"), reference: "r" }));
  const read = (fields: Partial<InvoiceDoc>, now = NOW) => invoiceStatusOf(invoice(fields), now);

  it("gives a draft no payment status or flag, whatever its due date", () => {
    expect(read({ status: "draft", dueDate: due("2026-01-01") })).toEqual({ status: "draft" });
  });

  it.each([
    ["no payments", [], "unpaid"],
    ["a partial payment", [1], "partially-paid"],
    ["one unit left", [9999], "partially-paid"],
  ])("reads %s as %s", (_name, amounts, paymentStatus) => {
    expect(read({ payments: paying(...amounts) })).toEqual({ status: "issued", paymentStatus });
  });

  it.each<[string, Partial<InvoiceDoc>]>([
    ["paid in full", { payments: paying(4000, 6000) }],
    ["stored as paid without payments", { status: "paid" }],
    ["with a stored total of zero", { totals: { subtotal: 0, tax: 0, total: 0 } }],
    ["with rows that add up to zero", { totals: undefined, lineItems: [{ description: "free", quantity: 1, unitPrice: 0 }] }],
    ["of unknown amount but stored as paid", { status: "paid", totals: undefined }],
  ])("reads an invoice %s as paid, without a flag after its due date", (_name, fields) => {
    expect(read({ dueDate: due("2026-01-01"), ...fields })).toEqual({ status: "paid", paymentStatus: "paid" });
  });

  it.each<[string, Partial<InvoiceDoc>]>([
    ["no rows", { totals: undefined }],
    ["an empty row list", { totals: undefined, lineItems: [] }],
  ])("keeps an invoice of unknown amount, with %s, open and unpaid", (_name, fields) => {
    expect(read(fields)).toEqual({ status: "issued", paymentStatus: "unpaid" });
    expect(read({ ...fields, dueDate: due("2026-03-20") })).toEqual({ status: "due-soon", paymentStatus: "unpaid" });
    expect(read({ ...fields, dueDate: due("2026-03-19") })).toEqual({ status: "overdue", paymentStatus: "unpaid" });
  });

  it.each([
    ["2026-03-28", "issued"],
    ["2026-03-27", "due-soon"],
    ["2026-03-20", "due-soon"],
    ["2026-03-19", "overdue"],
  ])("flags a partially paid invoice due %s as %s", (day, status) => {
    expect(read({ dueDate: due(day), payments: paying(1) })).toEqual({ status, paymentStatus: "partially-paid" });
  });

  it("follows the current date and due date over a stored flag, without changing the invoice", () => {
    const doc = invoice({ status: "overdue", dueDate: due("2026-04-30") });
    expect(invoiceStatusOf(doc, NOW).status).toBe("issued");
    expect(invoiceStatusOf(doc, due("2026-05-01")).status).toBe("overdue");
    expect(doc.status).toBe("overdue");
  });

  it.each(["due-soon", "overdue", "issued"] as const)("keeps a stored %s status without a due date", (status) => {
    expect(read({ status, dueDate: null })).toEqual({ status, paymentStatus: "unpaid" });
  });
});

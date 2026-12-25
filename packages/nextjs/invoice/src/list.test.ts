import { filterInvoices, invoiceListHref, isFiltered, newestFirst, parseInvoiceQuery } from "./list";

describe("newestFirst", () => {
  it("orders later dates before earlier ones and ties as equal", () => {
    const early = { date: new Date("2026-01-01T00:00:00Z") };
    const late = { date: new Date("2026-02-01T00:00:00Z") };
    expect([early, late].sort(newestFirst)).toEqual([late, early]);
    expect(newestFirst(early, { ...early })).toBe(0);
  });
});

describe("parseInvoiceQuery", () => {
  it("reads a trimmed search and a known status", () => {
    expect(parseInvoiceQuery({ q: "  Acme  ", status: "overdue" })).toEqual({ q: "Acme", status: "overdue" });
  });

  it("uses the first value of a repeated parameter", () => {
    expect(parseInvoiceQuery({ q: ["a", "b"], status: ["paid", "draft"] })).toEqual({ q: "a", status: "paid" });
  });

  it("ignores a missing or unknown status, including object keys", () => {
    for (const status of [undefined, "", "voided", "toString"]) {
      expect(parseInvoiceQuery({ status })).toEqual({ q: "", status: undefined });
    }
  });

  it("filters by void", () => {
    const query = parseInvoiceQuery({ status: "void" });
    expect(query.status).toBe("void");
    const rows = [{ customerName: "A", status: "void" }, { customerName: "B", status: "overdue" }] as const;
    expect(filterInvoices(rows, query)).toEqual([rows[0]]);
  });

  it("limits the search to 100 characters", () => {
    expect(parseInvoiceQuery({ q: "x".repeat(150) }).q).toHaveLength(100);
  });
});

describe("filterInvoices", () => {
  const rows = [
    { customerName: "Acme Ltd", number: "INV-001", status: "overdue" },
    { customerName: "Beta", number: "INV-002", status: "overdue" },
    { customerName: "ACME East", status: "paid" },
    { customerName: "Unknown customer", status: "draft" },
  ] as const;
  const names = (q: string, status?: "overdue" | "paid") =>
    filterInvoices(rows, { q, status }).map((row) => row.customerName);

  it("keeps everything for an empty query", () => {
    expect(filterInvoices(rows, { q: "" })).toEqual(rows);
  });

  it("matches part of the customer name in any case", () => {
    expect(names("aCmE")).toEqual(["Acme Ltd", "ACME East"]);
    expect(names("unknown")).toEqual(["Unknown customer"]);
  });

  it("matches part of the invoice number, and unnumbered invoices only by name", () => {
    expect(names("v-00")).toEqual(["Acme Ltd", "Beta"]);
    expect(names("002")).toEqual(["Beta"]);
    expect(names("undefined")).toEqual([]);
  });

  it("filters by status in the order given and combines it with the search", () => {
    expect(names("", "overdue")).toEqual(["Acme Ltd", "Beta"]);
    expect(names("acme", "overdue")).toEqual(["Acme Ltd"]);
    expect(names("beta", "paid")).toEqual([]);
  });
});

describe("status filter", () => {
  const rows = [
    { customerName: "draft", status: "draft" },
    { customerName: "unpaid", status: "issued", paymentStatus: "unpaid" },
    { customerName: "unpaid late", status: "overdue", paymentStatus: "unpaid" },
    { customerName: "partial soon", status: "due-soon", paymentStatus: "partially-paid" },
    { customerName: "partial late", status: "overdue", paymentStatus: "partially-paid" },
    { customerName: "paid", status: "paid", paymentStatus: "paid" },
  ] as const;

  it.each([
    ["draft", ["draft"]],
    ["unpaid", ["unpaid", "unpaid late"]],
    ["partially-paid", ["partial soon", "partial late"]],
    ["paid", ["paid"]],
    ["due-soon", ["partial soon"]],
    ["overdue", ["unpaid late", "partial late"]],
  ])("matches %s against the payment status or the due-date flag", (status, names) => {
    const query = parseInvoiceQuery({ status });
    expect(query.status).toBe(status);
    expect(filterInvoices(rows, query).map((row) => row.customerName)).toEqual(names);
  });

  it("ignores issued, which is no longer offered", () => {
    expect(parseInvoiceQuery({ status: "issued" }).status).toBeUndefined();
  });
});

describe("isFiltered and invoiceListHref", () => {
  it("omits inactive values", () => {
    expect(isFiltered({ q: "" })).toBe(false);
    expect(invoiceListHref({ q: "" })).toBe("/invoices");
    expect(invoiceListHref({ q: "a&b" })).toBe("/invoices?q=a%26b");
    expect(invoiceListHref({ q: "", status: "paid" })).toBe("/invoices?status=paid");
    expect(invoiceListHref({ q: "a", status: "paid" })).toBe("/invoices?q=a&status=paid");
    expect(isFiltered({ q: "a" })).toBe(true);
    expect(isFiltered({ q: "", status: "paid" })).toBe(true);
  });
});

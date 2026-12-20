import { customersCsv, exportFilename } from "./export";
import type { CustomerRow } from "./list";

const row = (overrides: Partial<CustomerRow> = {}): CustomerRow => ({
  id: "1",
  name: "Acme",
  billingEmail: "billing@acme.test",
  currency: "SGD",
  outstanding: 0,
  lastInvoiceAt: null,
  latePayer: false,
  ...overrides,
});

describe("customersCsv", () => {
  it("writes a header and one CRLF-terminated line per customer in the given order", () => {
    const csv = customersCsv([
      row({
        address: "1 Main St\nSingapore",
        taxId: "GST-1",
        tags: ["vip", "retainer"],
        createdAt: new Date("2026-01-02T03:04:05Z"),
      }),
      row({ name: "Beta", archived: true }),
    ]);
    expect(csv).toBe(
      "Name,Email,Address,Tax ID,Currency,Tags,Status,Created\r\n" +
        'Acme,billing@acme.test,"1 Main St\nSingapore",GST-1,SGD,vip; retainer,Active,2026-01-02\r\n' +
        "Beta,billing@acme.test,,,SGD,,Archived,\r\n",
    );
  });

  it("writes only the header when there are no customers", () => {
    expect(customersCsv([])).toBe("Name,Email,Address,Tax ID,Currency,Tags,Status,Created\r\n");
  });

  it("quotes commas, quotes and line breaks", () => {
    const csv = customersCsv([row({ name: 'Acme, "Best" Ltd', address: "a\r\nb" })]);
    expect(csv).toContain('"Acme, ""Best"" Ltd",billing@acme.test,"a\r\nb"');
  });

  it.each(["=SUM(A1)", "+1", "-1", "@cmd", "\tx", "\rx"])("neutralises a cell starting with %j", (value) => {
    const csv = customersCsv([row({ name: value, taxId: value, tags: [value] })]);
    const [, line] = csv.split("\r\n");
    const text = value.startsWith("\r") ? `"'${value}"` : `'${value}`;
    expect(line).toBe(`${text},billing@acme.test,,${text},SGD,${text},Active,`);
  });

  it("leaves a value that only contains a formula character alone", () => {
    expect(customersCsv([row({ name: "a=b" })])).toContain("\r\na=b,");
  });
});

describe("exportFilename", () => {
  it("is dated in UTC", () => {
    expect(exportFilename(new Date("2026-12-20T23:59:59Z"))).toBe("customers-2026-12-20.csv");
  });
});

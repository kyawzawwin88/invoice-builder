import { exportCustomers, exportFilename } from "./export";
import type { CustomerRow } from "./list";

const row = (overrides: Partial<CustomerRow> = {}): CustomerRow => ({
  id: "1",
  name: "Acme",
  billingEmail: "billing@acme.test",
  currency: "SGD",
  outstanding: [],
  lastInvoiceAt: null,
  latePayer: false,
  ...overrides,
});

describe("exportCustomers", () => {
  it("shapes each customer for the worker, in the order given", () => {
    expect(
      exportCustomers([
        row({
          address: "1 Main St\nSingapore",
          taxId: "GST-1",
          tags: ["vip", "retainer"],
          createdAt: new Date("2026-01-02T03:04:05Z"),
        }),
        row({ name: "Beta", archived: true }),
      ]),
    ).toEqual([
      {
        name: "Acme",
        billingEmail: "billing@acme.test",
        address: "1 Main St\nSingapore",
        taxId: "GST-1",
        currency: "SGD",
        tags: ["vip", "retainer"],
        archived: false,
        created: "2026-01-02",
      },
      { name: "Beta", billingEmail: "billing@acme.test", address: "", taxId: "", currency: "SGD", tags: [], archived: true, created: "" },
    ]);
  });

  it("is empty when there are no customers", () => {
    expect(exportCustomers([])).toEqual([]);
  });
});

describe("exportFilename", () => {
  it("is dated in UTC", () => {
    expect(exportFilename(new Date("2026-12-20T23:59:59Z"))).toBe("customers-2026-12-20.csv");
  });
});

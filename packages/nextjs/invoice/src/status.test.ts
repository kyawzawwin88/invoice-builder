import {
  daysPast,
  dueFlagOf,
  isDueFlag,
  PAYMENT_BADGES,
  currencyTotals,
  formatDay,
  formatMoney,
  openInvoicesOf,
  STATUS_BADGES,
  STATUS_MESSAGES,
  totalsOf,
  type InvoiceRow,
  type InvoiceStatus,
} from "./status";

function row(status: InvoiceStatus, balance: number, currency = "USD"): InvoiceRow {
  return { id: status, status, createdAt: new Date("2026-01-01T00:00:00Z"), currency, total: balance, balance };
}
const usd = (amount: number) => [{ currency: "USD", amount }];

describe("invoice status", () => {
  it("pairs each status with its DESIGN.md tone", () => {
    expect(STATUS_BADGES).toEqual({
      paid: { label: "Paid", tone: "success" },
      "due-soon": { label: "Due soon", tone: "warning" },
      overdue: { label: "Overdue", tone: "critical" },
      draft: { label: "Draft", tone: "neutral" },
      issued: { label: "Issued", tone: "neutral" },
      void: { label: "Void", tone: "neutral" },
    });
  });

  it("counts issued unpaid invoices as outstanding and past-due ones as overdue", () => {
    const rows = [row("due-soon", 10000), row("overdue", 4050), row("paid", 900), row("draft", 7), row("issued", 300)];
    expect(totalsOf(rows, "USD")).toEqual({ outstanding: usd(14350), overdue: usd(4050) });
  });

  it("keeps only issued, due-soon and overdue invoices as open, in the order given", () => {
    const rows = [row("paid", 9), row("overdue", 40.5), row("draft", 7), row("due-soon", 100)];
    expect(openInvoicesOf(rows).map((r) => r.status)).toEqual(["overdue", "due-soon"]);
  });

  it("counts void invoices as neither open, outstanding nor overdue", () => {
    expect(openInvoicesOf([row("void", 5)])).toEqual([]);
    expect(totalsOf([row("void", 5)], "USD")).toEqual({ outstanding: usd(0), overdue: usd(0) });
  });

  it("counts drafts toward neither total", () => {
    expect(totalsOf([row("draft", 50)], "USD")).toEqual({ outstanding: usd(0), overdue: usd(0) });
    expect(totalsOf([], "USD")).toEqual({ outstanding: usd(0), overdue: usd(0) });
  });

  it("formats money and UTC dates", () => {
    expect(formatMoney(0, "USD")).toBe("$0.00");
    expect(formatMoney(6000, "USD")).toBe("$60.00");
    expect(formatMoney(5000, "JPY")).toBe("¥5,000");
    expect(formatMoney(5000, "JPY", "code")).toBe("JPY\u00a05,000");
    expect(formatDay(new Date("2026-03-01T23:30:00Z"), "en")).toBe("Mar 1, 2026");
  });
});

describe("localized labels and days", () => {
  it("has a label for every status and payment status code", () => {
    const codes = [...Object.keys(STATUS_BADGES), ...Object.keys(PAYMENT_BADGES)];
    expect(Object.keys(STATUS_MESSAGES.my).sort()).toEqual([...new Set(codes)].sort());
  });

  it("formats a day in Burmese with Latin digits, the same UTC day", () => {
    const date = new Date("2026-03-01T23:30:00Z");
    expect(formatDay(date, "my")).toContain("2026");
    expect(formatDay(date, "my")).not.toBe(formatDay(date, "en"));
    expect(formatDay(date, "my")).not.toMatch(/[\u1040-\u1049]/);
  });
});

describe("daysPast", () => {
  it.each([
    ["2026-03-01T23:00:00Z", "2026-03-02T01:00:00Z", 1],
    ["2026-03-01T01:00:00Z", "2026-03-01T23:00:00Z", 0],
    ["2026-03-05T00:00:00Z", "2026-03-01T00:00:00Z", 0],
  ])("counts calendar days from %s to %s", (due, now, days) => {
    expect(daysPast(new Date(due), new Date(now))).toBe(days);
  });
});

describe("dueFlagOf", () => {
  const now = new Date("2026-03-10T12:00:00Z");

  it.each([
    ["2026-03-18T00:00:00Z", undefined],
    ["2026-03-17T23:59:59Z", "due-soon"],
    ["2026-03-17T00:00:00Z", "due-soon"],
    ["2026-03-10T00:00:00Z", "due-soon"],
    ["2026-03-09T23:59:59Z", "overdue"],
    ["2026-01-01T00:00:00Z", "overdue"],
  ])("flags a due date of %s by UTC calendar day as %s", (due, flag) => {
    expect(dueFlagOf(new Date(due), now)).toBe(flag);
  });
});

describe("payment statuses", () => {
  it("labels each, with Paid in the success tone", () => {
    expect(PAYMENT_BADGES).toEqual({
      unpaid: { label: "Unpaid", tone: "neutral" },
      "partially-paid": { label: "Partially paid", tone: "neutral" },
      paid: { label: "Paid", tone: "success" },
    });
  });

  it("tells a due-date flag from the other statuses", () => {
    expect((["draft", "issued", "due-soon", "overdue", "paid"] as const).filter(isDueFlag)).toEqual(["due-soon", "overdue"]);
  });
});

describe("currencyTotals", () => {
  it("keeps currencies apart, the default first and the others by code", () => {
    const rows = [row("issued", 500, "SGD"), row("issued", 5000, "JPY"), row("overdue", 2000, "USD"), row("issued", 4000, "USD"), row("issued", 100, "EUR")];
    expect(currencyTotals(rows, "USD")).toEqual([
      { currency: "USD", amount: 6000 },
      { currency: "EUR", amount: 100 },
      { currency: "JPY", amount: 5000 },
      { currency: "SGD", amount: 500 },
    ]);
  });

  it("leaves out currencies that owe nothing, and shows 0 in the default currency when none owes", () => {
    expect(currencyTotals([row("issued", 0, "EUR"), row("issued", 5, "JPY")], "USD")).toEqual([{ currency: "JPY", amount: 5 }]);
    expect(currencyTotals([row("issued", 0, "EUR")], "USD")).toEqual(usd(0));
  });
});

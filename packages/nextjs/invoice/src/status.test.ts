import {
  daysPast,
  dueFlagOf,
  isDueFlag,
  PAYMENT_BADGES,
  formatDay,
  formatMoney,
  openInvoicesOf,
  STATUS_BADGES,
  totalsOf,
  type InvoiceRow,
  type InvoiceStatus,
} from "./status";

function row(status: InvoiceStatus, amount: number): InvoiceRow {
  return { id: status, status, createdAt: new Date("2026-01-01T00:00:00Z"), amount };
}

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
    const rows = [row("due-soon", 100), row("overdue", 40.5), row("paid", 900), row("draft", 7), row("issued", 3)];
    expect(totalsOf(rows)).toEqual({ outstanding: 143.5, overdue: 40.5 });
  });

  it("keeps only issued, due-soon and overdue invoices as open, in the order given", () => {
    const rows = [row("paid", 9), row("overdue", 40.5), row("draft", 7), row("due-soon", 100)];
    expect(openInvoicesOf(rows).map((r) => r.status)).toEqual(["overdue", "due-soon"]);
  });

  it("counts void invoices as neither open, outstanding nor overdue", () => {
    expect(openInvoicesOf([row("void", 5)])).toEqual([]);
    expect(totalsOf([row("void", 5)])).toEqual({ outstanding: 0, overdue: 0 });
  });

  it("counts drafts toward neither total", () => {
    expect(totalsOf([row("draft", 50)])).toEqual({ outstanding: 0, overdue: 0 });
    expect(totalsOf([])).toEqual({ outstanding: 0, overdue: 0 });
  });

  it("formats money and UTC dates", () => {
    expect(formatMoney(0, "USD")).toBe("$0.00");
    expect(formatDay(new Date("2026-03-01T23:30:00Z"))).toBe("Mar 1, 2026");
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

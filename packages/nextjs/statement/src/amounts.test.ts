import { ObjectId } from "mongodb";
import { amountsOf, balancesText } from "./amounts";
import type { StatementDoc } from "./store";

const doc = (extra: Partial<StatementDoc>): StatementDoc => ({
  _id: new ObjectId(),
  ownerId: "u1",
  customerId: "c1",
  status: "generated",
  customerName: "Acme",
  invoices: [],
  requestedAt: new Date(),
  updatedAt: new Date(),
  ...extra,
});
const line = { id: "i1", createdAt: "2026-01-05", status: "overdue" as const };

describe("amountsOf", () => {
  it("returns the stored balances of a statement separated by currency", () => {
    const stored = { balances: [{ currency: "JPY", amount: 5 }], invoices: [{ ...line, currency: "JPY", amount: 5 }] };
    expect(amountsOf(doc(stored))).toEqual(stored);
  });

  it.each([
    ["USD", 60.5, 6050],
    ["JPY", 5000, 5000],
  ])("reads an earlier %s statement with the values it was generated with", (currency, stored, minor) => {
    const earlier = doc({ currency, balance: stored, invoices: [{ ...line, amount: stored }] });
    expect(amountsOf(earlier)).toEqual({ balances: [{ currency, amount: minor }], invoices: [{ ...line, currency, amount: minor }] });
  });

  it("reads an earlier statement without a balance as 0", () => {
    expect(amountsOf(doc({ currency: "USD" })).balances).toEqual([{ currency: "USD", amount: 0 }]);
  });
});

describe("balancesText", () => {
  it("words each currency with its own precision and no combined total", () => {
    const balances = [
      { currency: "USD", amount: 6000 },
      { currency: "JPY", amount: 5000 },
    ];
    expect(balancesText(balances)).toBe("USD 60.00 and JPY 5,000");
  });
});

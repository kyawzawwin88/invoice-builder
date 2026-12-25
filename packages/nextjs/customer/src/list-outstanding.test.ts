import { sortRows, toRows, type CustomerSummary, type OutstandingTotal } from "./list";

const customers: CustomerSummary[] = [
  { id: "1", name: "bravo Ltd", billingEmail: "ap@bravo.test", currency: "USD" },
  { id: "2", name: "Alpha Co", billingEmail: "Billing@Alpha.test", currency: "SGD" },
  { id: "3", name: "Charlie", billingEmail: "c@charlie.test", currency: "EUR" },
  { id: "4", name: "Delta", billingEmail: "d@delta.test", currency: "GBP" },
];
const names = (rows: { name: string }[]) => rows.map((row) => row.name);
const owes = (currency: string, amount: number): OutstandingTotal[] => [{ currency, amount, text: `${currency} ${amount}` }];

describe("sorting by outstanding across currencies", () => {
  const rows = toRows(
    customers.slice(0, 3),
    new Map(),
    new Set(),
    new Map([
      ["1", owes("USD", 10)],
      ["2", owes("EUR", 5)],
      ["3", [...owes("USD", 90), ...owes("EUR", 999)]],
    ]),
  );

  it("groups by the first total's currency and applies the direction to the amount", () => {
    expect(names(sortRows(rows, "outstanding", "desc"))).toEqual(["Alpha Co", "Charlie", "bravo Ltd"]);
    expect(names(sortRows(rows, "outstanding", "asc"))).toEqual(["Alpha Co", "bravo Ltd", "Charlie"]);
  });

  it("places a row without totals by its own currency at zero", () => {
    const [bare] = toRows([customers[3]!], new Map());
    expect(names(sortRows([...rows, bare!], "outstanding", "desc"))).toEqual(["Alpha Co", "Delta", "Charlie", "bravo Ltd"]);
    expect(names(sortRows([bare!, ...rows], "outstanding", "desc"))).toEqual(["Alpha Co", "Delta", "Charlie", "bravo Ltd"]);
  });
});

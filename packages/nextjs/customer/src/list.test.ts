import {
  buildCustomerList,
  clearFilters,
  countLatePayers,
  filterByTag,
  isFiltered,
  formatDate,
  listHref,
  parseListQuery,
  searchRows,
  visibleCustomers,
  sortHref,
  sortRows,
  toRows,
  type CustomerSummary,
  type OutstandingTotal,
} from "./list";

const customers: CustomerSummary[] = [
  { id: "1", name: "bravo Ltd", billingEmail: "ap@bravo.test", currency: "USD" },
  { id: "2", name: "Alpha Co", billingEmail: "Billing@Alpha.test", currency: "SGD" },
  { id: "3", name: "Charlie", billingEmail: "c@charlie.test", currency: "EUR" },
  { id: "4", name: "Delta", billingEmail: "d@delta.test", currency: "GBP" },
];
const lastInvoices = new Map([
  ["1", new Date("2026-03-01T00:00:00Z")],
  ["2", new Date("2026-05-01T00:00:00Z")],
  ["3", new Date("2026-03-01T00:00:00Z")],
]);
const names = (rows: { name: string }[]) => rows.map((row) => row.name);
const owes = (currency: string, amount: number): OutstandingTotal[] => [{ currency, amount, text: `${currency} ${amount}` }];

describe("parseListQuery", () => {
  it("defaults to no search, name, ascending", () => {
    expect(parseListQuery({})).toEqual({ q: "", sort: "name", dir: "asc", archived: false, tag: "", late: false });
  });

  it("reads valid values, trimming the search", () => {
    expect(parseListQuery({ q: "  acme ", sort: "lastInvoice", dir: "desc" })).toEqual({
      q: "acme",
      sort: "lastInvoice",
      dir: "desc",
      archived: false,
      tag: "",
      late: false,
    });
  });

  it("falls back on invalid values and uses the first of repeated values", () => {
    expect(parseListQuery({ sort: "bogus", dir: "sideways" })).toEqual({
      q: "",
      sort: "name",
      dir: "asc",
      archived: false,
      tag: "",
      late: false,
    });
    expect(parseListQuery({ q: ["a", "b"], sort: ["outstanding", "name"], dir: ["desc"] })).toEqual({
      q: "a",
      sort: "outstanding",
      dir: "desc",
      archived: false,
      tag: "",
      late: false,
    });
  });

  it("caps the search length", () => {
    expect(parseListQuery({ q: "x".repeat(500) }).q).toHaveLength(100);
  });
});

describe("rows", () => {
  it("adds outstanding totals by lowercase id and the last invoice date or null", () => {
    const rows = toRows(customers, lastInvoices, new Set(), new Map([["2", owes("SGD", 7)]]));
    expect(rows.map((row) => row.outstanding)).toEqual([[], owes("SGD", 7), [], []]);
    expect(rows[1].lastInvoiceAt).toEqual(new Date("2026-05-01T00:00:00Z"));
    expect(rows[3].lastInvoiceAt).toBeNull();
  });

  it("marks late payers by id, matching the lowercase ids the invoice domain reports", () => {
    const [first, second] = toRows(
      [{ ...customers[0], id: "ABC" }, { ...customers[1], id: "def" }],
      lastInvoices,
      new Set(["abc"]),
    );
    expect(first.latePayer).toBe(true);
    expect(second.latePayer).toBe(false);
    expect(toRows(customers, lastInvoices).some((row) => row.latePayer)).toBe(false);
  });

  it("searches name or email, ignoring case and surrounding spaces", () => {
    const rows = toRows(customers, lastInvoices);
    expect(names(searchRows(rows, "  BRAVO "))).toEqual(["bravo Ltd"]);
    expect(names(searchRows(rows, "billing@alpha"))).toEqual(["Alpha Co"]);
    expect(searchRows(rows, "zzz")).toEqual([]);
    const tagged = toRows(
      [
        { ...customers[0], tags: ["VIP", "Late"] },
        { ...customers[1], tags: ["vip"] },
        customers[2],
      ],
      lastInvoices,
    );
    expect(names(searchRows(tagged, "vip"))).toEqual(["bravo Ltd", "Alpha Co"]);
    expect(names(searchRows(tagged, " LATE "))).toEqual(["bravo Ltd"]);
    expect(searchRows(rows, "   ")).toHaveLength(4);
  });

  it("sorts by name in both directions, ignoring case", () => {
    const rows = toRows(customers, lastInvoices);
    expect(names(sortRows(rows, "name", "asc"))).toEqual(["Alpha Co", "bravo Ltd", "Charlie", "Delta"]);
    expect(names(sortRows(rows, "name", "desc"))).toEqual(["Delta", "Charlie", "bravo Ltd", "Alpha Co"]);
  });
});

describe("row sorting", () => {
  it("breaks equal names by id", () => {
    const twins = toRows(
      [
        { ...customers[0], id: "b" },
        { ...customers[0], id: "a" },
      ],
      new Map(),
    );
    expect(sortRows(twins, "name", "asc").map((row) => row.id)).toEqual(["a", "b"]);
  });

  it("sorts by outstanding with ties ordered by name", () => {
    const rows = toRows(customers, lastInvoices);
    const none = rows.map((row) => ({ ...row, outstanding: owes("USD", 0) }));
    const expected = ["Alpha Co", "bravo Ltd", "Charlie", "Delta"];
    expect(names(sortRows(none, "outstanding", "asc"))).toEqual(expected);
    expect(names(sortRows(none, "outstanding", "desc"))).toEqual(expected);
    const mixed = rows.map((row, i) => ({ ...row, outstanding: owes("USD", i === 2 ? 5 : 0) }));
    expect(names(sortRows(mixed, "outstanding", "desc"))[0]).toBe("Charlie");
    expect(names(sortRows(mixed, "outstanding", "asc")).at(-1)).toBe("Charlie");
  });

  it("sorts by last invoice with customers without one last in both directions", () => {
    const rows = toRows(customers, lastInvoices);
    expect(names(sortRows(rows, "lastInvoice", "asc"))).toEqual(["bravo Ltd", "Charlie", "Alpha Co", "Delta"]);
    expect(names(sortRows(rows, "lastInvoice", "desc"))).toEqual(["Alpha Co", "bravo Ltd", "Charlie", "Delta"]);
  });

  it("orders several customers without an invoice by name", () => {
    const rows = toRows(customers, new Map());
    expect(names(sortRows(rows, "lastInvoice", "desc"))).toEqual(["Alpha Co", "bravo Ltd", "Charlie", "Delta"]);
  });

  it("builds the list from query: search then sort", () => {
    const rows = buildCustomerList(customers, lastInvoices, { q: "a", sort: "lastInvoice", dir: "desc", archived: false });
    expect(names(rows)).toEqual(["Alpha Co", "bravo Ltd", "Charlie", "Delta"]);
    expect(names(buildCustomerList(customers, lastInvoices, { q: "charlie", sort: "name", dir: "asc", archived: false }))).toEqual(["Charlie"]);
  });
});

describe("archived customers", () => {
  const withArchived: CustomerSummary[] = [...customers, { ...customers[3], id: "5", name: "Echo", archived: true }];
  const base = { q: "", sort: "name", dir: "asc" } as const;

  it("reads archived=1 from the URL and nothing else", () => {
    expect(parseListQuery({ archived: "1" }).archived).toBe(true);
    expect(parseListQuery({ archived: ["1", "0"] }).archived).toBe(true);
    expect(parseListQuery({ archived: "true" }).archived).toBe(false);
  });

  it("hides archived customers unless asked, keeping search and sort", () => {
    expect(names(buildCustomerList(withArchived, new Map(), { ...base, archived: false }))).not.toContain("Echo");
    expect(visibleCustomers(withArchived, { ...base, archived: false })).toHaveLength(4);
    const shown = buildCustomerList(withArchived, new Map(), { ...base, archived: true });
    expect(names(shown)).toEqual(["Alpha Co", "bravo Ltd", "Charlie", "Delta", "Echo"]);
    expect(shown.at(-1)?.archived).toBe(true);
    expect(names(buildCustomerList(withArchived, new Map(), { ...base, q: "echo", archived: true }))).toEqual(["Echo"]);
    expect(names(buildCustomerList(withArchived, new Map(), { ...base, q: "echo", archived: false }))).toEqual([]);
  });

  it("keeps archived=1 in list links", () => {
    expect(listHref({ ...base, archived: true })).toBe("/customers?sort=name&dir=asc&archived=1");
  });
});

describe("formatting", () => {
  it("formats dates in UTC", () => {
    expect(formatDate(new Date("2026-03-01T23:30:00Z"))).toBe("Mar 1, 2026");
  });

  it("builds list links, omitting an empty search", () => {
    expect(listHref({ q: "", sort: "name", dir: "asc", archived: false })).toBe("/customers?sort=name&dir=asc");
    expect(listHref({ q: "a b", sort: "lastInvoice", dir: "desc", archived: false })).toBe(
      "/customers?q=a+b&sort=lastInvoice&dir=desc",
    );
  });
});

describe("tag filter", () => {
  const tagged: CustomerSummary[] = [
    { ...customers[0], tags: ["VIP", "late"] },
    { ...customers[1], tags: ["vip"] },
    { ...customers[2] },
    { ...customers[3], tags: ["late"], archived: true },
  ];
  const base = { q: "", sort: "name", dir: "asc", archived: false } as const;

  it("reads the tag from the URL, trimmed and capped", () => {
    expect(parseListQuery({ tag: "  VIP " }).tag).toBe("VIP");
    expect(parseListQuery({ tag: "t".repeat(60) }).tag).toHaveLength(40);
    expect(parseListQuery({}).tag).toBe("");
  });

  it("keeps customers with the tag in any case, and everyone with no tag", () => {
    expect(names(filterByTag(tagged, "Vip"))).toEqual(["bravo Ltd", "Alpha Co"]);
    expect(filterByTag(tagged, "")).toHaveLength(4);
    expect(filterByTag(tagged, "nothing")).toEqual([]);
  });

  it("combines with search and the archived toggle", () => {
    expect(names(buildCustomerList(tagged, lastInvoices, { ...base, tag: "vip" }))).toEqual(["Alpha Co", "bravo Ltd"]);
    expect(names(buildCustomerList(tagged, lastInvoices, { ...base, tag: "vip", q: "alpha" }))).toEqual(["Alpha Co"]);
    expect(names(buildCustomerList(tagged, lastInvoices, { ...base, tag: "late" }))).toEqual(["bravo Ltd"]);
    expect(names(buildCustomerList(tagged, lastInvoices, { ...base, tag: "late", archived: true }))).toEqual(["bravo Ltd", "Delta"]);
  });

  it("keeps the tag in list links", () => {
    expect(listHref({ ...base, tag: "VIP" })).toBe("/customers?sort=name&dir=asc&tag=VIP");
  });

  it("builds sort header links: first click ascending, the active column flips", () => {
    const base = { q: "a", sort: "name", dir: "asc", archived: false } as const;
    expect(sortHref(base, "name")).toBe("/customers?q=a&sort=name&dir=desc");
    expect(sortHref({ ...base, dir: "desc" }, "name")).toBe("/customers?q=a&sort=name&dir=asc");
    expect(sortHref(base, "outstanding")).toBe("/customers?q=a&sort=outstanding&dir=asc");
    expect(sortHref({ ...base, sort: "lastInvoice", dir: "desc" }, "outstanding")).toBe(
      "/customers?q=a&sort=outstanding&dir=asc",
    );
  });

  it("lists customers whose tag equals the search term", () => {
    const tagged = [
      { ...customers[0], tags: ["VIP"] },
      { ...customers[1], tags: ["Late"] },
      customers[2],
    ];
    const query = { q: "vip", sort: "name", dir: "asc", archived: false } as const;
    expect(names(buildCustomerList(tagged, new Map(), query))).toEqual(["bravo Ltd"]);
    expect(names(buildCustomerList(tagged, new Map(), { ...query, q: "alp" }))).toEqual(["Alpha Co"]);
  });
});

describe("late payer filter", () => {
  const base = { q: "", sort: "name", dir: "asc", archived: false } as const;
  const late = new Set([customers[0].id, customers[1].id]);

  it("reads late=1 from the URL and keeps it in list links", () => {
    expect(parseListQuery({ late: "1" }).late).toBe(true);
    expect(parseListQuery({ late: "yes" }).late).toBe(false);
    expect(listHref({ ...base, late: true })).toBe("/customers?sort=name&dir=asc&late=1");
  });

  it("keeps only late payers and combines with search", () => {
    expect(buildCustomerList(customers, lastInvoices, { ...base, late: true }, late)).toHaveLength(2);
    expect(names(buildCustomerList(customers, lastInvoices, { ...base, late: true, q: "alpha" }, late))).toEqual(["Alpha Co"]);
  });

  it("counts late payers among the visible customers, whatever the search", () => {
    const withArchived = [{ ...customers[0], archived: true }, ...customers.slice(1)];
    expect(countLatePayers(withArchived, { ...base, q: "zzz" }, late)).toBe(1);
    expect(countLatePayers(withArchived, { ...base, archived: true }, late)).toBe(2);
  });

  it("knows when the list is filtered and clears every filter but sort and archived", () => {
    expect(isFiltered(base)).toBe(false);
    for (const filter of [{ q: "a" }, { tag: "VIP" }, { late: true }]) {
      expect(isFiltered({ ...base, ...filter })).toBe(true);
    }
    const query = { q: "a", tag: "VIP", late: true, sort: "outstanding", dir: "desc", archived: true } as const;
    expect(clearFilters(query)).toEqual({ ...query, q: "", tag: "", late: false });
  });
});

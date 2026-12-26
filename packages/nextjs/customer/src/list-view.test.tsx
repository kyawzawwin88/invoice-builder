import { render, screen, within } from "@testing-library/react";
import { CustomerList } from "./list-view";
import type { CustomerRow } from "./list";
import { EN } from "./locale-test-support";

const rows: CustomerRow[] = [
  {
    id: "a1",
    name: "Alpha Co",
    billingEmail: "a@alpha.test",
    currency: "SGD",
    outstanding: [{ currency: "SGD", amount: 0, text: "SGD 0.00" }],
    lastInvoiceAt: new Date("2026-03-01T00:00:00Z"),
    latePayer: true,
  },
  {
    id: "b2",
    name: "Bravo",
    billingEmail: "b@bravo.test",
    currency: "USD",
    outstanding: [{ currency: "USD", amount: 0, text: "USD 0.00" }],
    lastInvoiceAt: null,
    latePayer: false,
  },
];
const query = { q: "", sort: "name", dir: "asc", archived: false } as const;

describe("CustomerList", () => {
  it("renders title, actions, search and table inside one bounded list-table container", () => {
    render(
      <CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={query} actions={<a href="/customers/new">New customer</a>} />,
    );
    const box = screen.getByRole("region", { name: "Customers" });
    expect(box.classList.contains("ib-list-table")).toBe(true);
    for (const el of [
      screen.getByRole("heading", { name: "Customers" }),
      screen.getByRole("link", { name: "New customer" }),
      screen.getByRole("search"),
      screen.getByRole("table"),
    ]) {
      expect(box.contains(el)).toBe(true);
    }
  });

  it("keeps the empty state inside the container", () => {
    render(<CustomerList locale={EN} rows={[]} total={0} archivedCount={0} query={query} />);
    expect(within(screen.getByRole("region", { name: "Customers" })).getByText("No customers yet")).toBeTruthy();
  });

  it("shows name, email, outstanding amount and last invoice for each customer", () => {
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={query} />);
    const cells = within(screen.getByRole("row", { name: /Alpha Co/ })).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent?.replaceAll("\u00a0", " "))).toEqual(["a@alpha.test", "SGD 0.00", "Mar 1, 2026"]);
    expect(screen.getByRole("link", { name: "Alpha Co" }).getAttribute("href")).toBe("/customers/a1");
    expect(within(screen.getByRole("row", { name: /Bravo/ })).getByText("No invoices")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Bravo/ })).getByText(/^USD\s0\.00$/)).toBeTruthy();
  });

  it("shows one outstanding total per currency, in the order given", () => {
    const outstanding = [
      { currency: "USD", amount: 6000, text: "USD 60.00" },
      { currency: "JPY", amount: 5000, text: "JPY 5,000" },
    ];
    render(<CustomerList locale={EN} rows={[{ ...rows[1]!, outstanding }]} total={1} archivedCount={0} query={query} />);
    const cell = screen.getByText("USD 60.00").parentElement;
    expect([...(cell?.children ?? [])].map((total) => total.textContent)).toEqual(["USD 60.00", "JPY 5,000"]);
  });

  it("flags only the late payers", () => {
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={query} />);
    expect(within(screen.getByRole("row", { name: /Alpha Co/ })).getByText("Late payer")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Bravo/ })).queryByText("Late payer")).toBeNull();
  });
});

describe("CustomerList search and sort", () => {
  it("keeps the search term and sort in the search form", () => {
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={{ q: "al", sort: "lastInvoice", dir: "desc", archived: false }} />);
    const search = screen.getByRole("searchbox", { name: "Search customers" }) as HTMLInputElement;
    expect(search.value).toBe("al");
    const form = search.closest("form");
    expect(form?.getAttribute("method")).toBe("get");
    expect(form?.querySelector<HTMLInputElement>("[name=sort]")?.value).toBe("lastInvoice");
    expect(form?.querySelector<HTMLInputElement>("[name=dir]")?.value).toBe("desc");
  });

  it("has no sort link bar and exactly one search input", () => {
    const { container } = render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={query} />);
    expect(container.querySelector(".ib-sort")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Sort customers" })).toBeNull();
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect((screen.getByRole("searchbox", { name: "Search customers" }) as HTMLInputElement).placeholder).toBe(
      "Search name, email or tag",
    );
    expect(container.querySelector("datalist")).toBeNull();
  });

  it("shows no visible Search customers label but keeps the accessible name", () => {
    const { container } = render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={query} />);
    expect(container.querySelector("label")).toBeNull();
    expect(screen.queryByText("Search customers")).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search customers" })).toBeTruthy();
  });

  it("links each sortable header, flipping the direction of the active one", () => {
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={{ q: "x", sort: "name", dir: "asc", archived: false }} />);
    expect(screen.getByRole("link", { name: /^Name/ }).getAttribute("href")).toBe("/customers?q=x&sort=name&dir=desc");
    expect(screen.getByRole("link", { name: "Outstanding" }).getAttribute("href")).toBe(
      "/customers?q=x&sort=outstanding&dir=asc",
    );
    expect(screen.getByRole("link", { name: "Last invoice" }).getAttribute("href")).toBe(
      "/customers?q=x&sort=lastInvoice&dir=asc",
    );
    expect(within(screen.getByRole("columnheader", { name: "Email" })).queryByRole("link")).toBeNull();
  });

  it("shows the direction icon in the active header only", () => {
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={{ q: "", sort: "lastInvoice", dir: "desc", archived: false }} />);
    const active = screen.getByRole("columnheader", { name: /^Last invoice/ });
    expect(active.getAttribute("aria-sort")).toBe("descending");
    expect(active.textContent).toBe("Last invoice↓, descending");
    expect(within(active).getByRole("link").getAttribute("href")).toBe("/customers?sort=lastInvoice&dir=asc");
    expect(screen.getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort")).toBeNull();
    expect(document.querySelectorAll(".ib-th-sort__icon")).toHaveLength(1);
  });

  it("marks an ascending column header", () => {
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={{ q: "", sort: "outstanding", dir: "asc", archived: false }} />);
    expect(screen.getByRole("columnheader", { name: /^Outstanding/ }).getAttribute("aria-sort")).toBe("ascending");
  });
});

describe("CustomerList empty states", () => {
  it("shows an empty state linking to the new-customer page", () => {
    render(<CustomerList locale={EN} rows={[]} total={0} archivedCount={0} query={query} />);
    expect(screen.getByRole("heading", { name: "No customers yet" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add your first customer" }).getAttribute("href")).toBe("/customers/new");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("shows a no-results state with a way to clear the search", () => {
    render(<CustomerList locale={EN} rows={[]} total={3} archivedCount={0} query={{ q: "zzz", sort: "outstanding", dir: "desc", archived: false }} />);
    expect(screen.getByRole("heading", { name: "No customers match your search" })).toBeTruthy();
    expect(screen.getByText(/zzz/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Clear search" }).getAttribute("href")).toBe(
      "/customers?sort=outstanding&dir=desc",
    );
    expect(screen.getByRole("searchbox")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("marks archived customers and offers to show them", () => {
    const archivedRow = { ...rows[1], id: "c3", name: "Charlie", archived: true };
    render(<CustomerList locale={EN} rows={[rows[0], archivedRow]} total={2} archivedCount={1} query={{ ...query, archived: true }} />);
    expect(within(screen.getByRole("row", { name: /Charlie/ })).getByText("Archived")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Alpha Co/ })).queryByText("Archived")).toBeNull();
    expect(screen.getByRole("link", { name: "Hide archived" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc");
    expect((screen.getByRole("searchbox").closest("form")?.querySelector('input[name="archived"]') as HTMLInputElement).value).toBe("1");
  });
});

describe("CustomerList archived customers and tags", () => {
  it("links to the archived view only when archived customers exist", () => {
    const { unmount } = render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={0} query={query} />);
    expect(screen.queryByRole("link", { name: /archived/i })).toBeNull();
    unmount();
    render(<CustomerList locale={EN} rows={rows} total={2} archivedCount={3} query={query} />);
    expect(screen.getByRole("link", { name: "Show archived" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc&archived=1");
    expect(screen.getByRole("searchbox").closest("form")?.querySelector('input[name="archived"]')).toBeNull();
  });

  it("still offers the archived view when every customer is archived", () => {
    render(<CustomerList locale={EN} rows={[]} total={0} archivedCount={2} query={query} />);
    expect(screen.getByRole("heading", { name: "No customers yet" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Show archived" })).toBeTruthy();
  });

  it("keeps the tag URL filter and shows each customer's tags as filter links", () => {
    const tagged = [{ ...rows[0], tags: ["VIP"] }, rows[1]];
    render(
      <CustomerList locale={EN} rows={tagged} total={2} archivedCount={0} query={{ ...query, tag: "vip" }} />,
    );
    expect(within(screen.getByRole("row", { name: /Alpha Co/ })).getByRole("link", { name: "VIP" }).getAttribute("href")).toBe(
      "/customers?sort=name&dir=asc&tag=VIP",
    );
  });

  it("names the tag when nothing matches and clears it with the search", () => {
    render(<CustomerList locale={EN} rows={[]} total={3} archivedCount={0} query={{ ...query, q: "zzz", tag: "VIP" }} />);
    expect(screen.getByText(/Nothing matches “zzz” with the tag “VIP”/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Clear search" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc");
  });

  it("names only the tag when nothing matches a tag filter alone", () => {
    render(<CustomerList locale={EN} rows={[]} total={3} archivedCount={0} query={{ ...query, tag: "VIP" }} />);
    expect(screen.getByText(/Nothing matches with the tag “VIP”/)).toBeTruthy();
  });
});

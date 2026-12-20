import { render, screen, within } from "@testing-library/react";
import { CustomerList } from "./list-view";
import type { CustomerRow } from "./list";

const rows: CustomerRow[] = [
  {
    id: "a1",
    name: "Alpha Co",
    billingEmail: "a@alpha.test",
    currency: "SGD",
    outstanding: 0,
    lastInvoiceAt: new Date("2026-03-01T00:00:00Z"),
    latePayer: true,
  },
  {
    id: "b2",
    name: "Bravo",
    billingEmail: "b@bravo.test",
    currency: "USD",
    outstanding: 0,
    lastInvoiceAt: null,
    latePayer: false,
  },
];
const query = { q: "", sort: "name", dir: "asc", archived: false } as const;

describe("CustomerList", () => {
  it("renders title, actions, search and table inside one bounded list-table container", () => {
    render(
      <CustomerList rows={rows} total={2} archivedCount={0} query={query} actions={<a href="/customers/new">New customer</a>} />,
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
    render(<CustomerList rows={[]} total={0} archivedCount={0} query={query} />);
    expect(within(screen.getByRole("region", { name: "Customers" })).getByText("No customers yet")).toBeTruthy();
  });

  it("shows name, email, outstanding amount and last invoice for each customer", () => {
    render(<CustomerList rows={rows} total={2} archivedCount={0} query={query} />);
    const cells = within(screen.getByRole("row", { name: /Alpha Co/ })).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent?.replaceAll("\u00a0", " "))).toEqual(["a@alpha.test", "SGD 0.00", "Mar 1, 2026"]);
    expect(screen.getByRole("link", { name: "Alpha Co" }).getAttribute("href")).toBe("/customers/a1");
    expect(within(screen.getByRole("row", { name: /Bravo/ })).getByText("No invoices")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Bravo/ })).getByText("$0.00")).toBeTruthy();
  });

  it("flags only the late payers", () => {
    render(<CustomerList rows={rows} total={2} archivedCount={0} query={query} />);
    expect(within(screen.getByRole("row", { name: /Alpha Co/ })).getByText("Late payer")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Bravo/ })).queryByText("Late payer")).toBeNull();
  });

  it("keeps the search term and sort in the search form", () => {
    render(<CustomerList rows={rows} total={2} archivedCount={0} query={{ q: "al", sort: "lastInvoice", dir: "desc", archived: false }} />);
    const search = screen.getByRole("searchbox", { name: "Search customers" }) as HTMLInputElement;
    expect(search.value).toBe("al");
    const form = search.closest("form");
    expect(form?.getAttribute("method")).toBe("get");
    expect(form?.querySelector<HTMLInputElement>("[name=sort]")?.value).toBe("lastInvoice");
    expect(form?.querySelector<HTMLInputElement>("[name=dir]")?.value).toBe("desc");
  });

  it("links each sort key, toggling the direction of the active one", () => {
    render(<CustomerList rows={rows} total={2} archivedCount={0} query={{ q: "x", sort: "name", dir: "asc", archived: false }} />);
    const sort = within(screen.getByRole("navigation", { name: "Sort customers" }));
    const active = sort.getByRole("link", { name: /^Name/ });
    expect(active.getAttribute("href")).toBe("/customers?q=x&sort=name&dir=desc");
    expect(active.getAttribute("aria-current")).toBe("true");
    expect(active.textContent).toContain(", ascending");
    expect(sort.getByRole("link", { name: "Outstanding amount" }).getAttribute("href")).toBe(
      "/customers?q=x&sort=outstanding&dir=asc",
    );
    expect(sort.getByRole("link", { name: "Last invoice" }).getAttribute("href")).toBe(
      "/customers?q=x&sort=lastInvoice&dir=asc",
    );
  });

  it("exposes the active sort on the column header and flips the arrow when descending", () => {
    render(<CustomerList rows={rows} total={2} archivedCount={0} query={{ q: "", sort: "lastInvoice", dir: "desc", archived: false }} />);
    expect(screen.getByRole("columnheader", { name: "Last invoice" }).getAttribute("aria-sort")).toBe("descending");
    expect(screen.getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort")).toBeNull();
    const active = screen.getByRole("link", { name: /^Last invoice/ });
    expect(active.textContent).toBe("Last invoice ↓, descending");
    expect(active.getAttribute("href")).toBe("/customers?sort=lastInvoice&dir=asc");
    expect(
      screen.getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort"),
    ).toBeNull();
  });

  it("marks an ascending column header", () => {
    render(<CustomerList rows={rows} total={2} archivedCount={0} query={{ q: "", sort: "outstanding", dir: "asc", archived: false }} />);
    expect(screen.getByRole("columnheader", { name: "Outstanding" }).getAttribute("aria-sort")).toBe("ascending");
  });

  it("shows an empty state linking to the new-customer page", () => {
    render(<CustomerList rows={[]} total={0} archivedCount={0} query={query} />);
    expect(screen.getByRole("heading", { name: "No customers yet" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add your first customer" }).getAttribute("href")).toBe("/customers/new");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("shows a no-results state with a way to clear the search", () => {
    render(<CustomerList rows={[]} total={3} archivedCount={0} query={{ q: "zzz", sort: "outstanding", dir: "desc", archived: false }} />);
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
    render(<CustomerList rows={[rows[0], archivedRow]} total={2} archivedCount={1} query={{ ...query, archived: true }} />);
    expect(within(screen.getByRole("row", { name: /Charlie/ })).getByText("Archived")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Alpha Co/ })).queryByText("Archived")).toBeNull();
    expect(screen.getByRole("link", { name: "Hide archived" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc");
    expect((screen.getByRole("searchbox").closest("form")?.querySelector('input[name="archived"]') as HTMLInputElement).value).toBe("1");
  });

  it("links to the archived view only when archived customers exist", () => {
    const { unmount } = render(<CustomerList rows={rows} total={2} archivedCount={0} query={query} />);
    expect(screen.queryByRole("link", { name: /archived/i })).toBeNull();
    unmount();
    render(<CustomerList rows={rows} total={2} archivedCount={3} query={query} />);
    expect(screen.getByRole("link", { name: "Show archived" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc&archived=1");
    expect(screen.getByRole("searchbox").closest("form")?.querySelector('input[name="archived"]')).toBeNull();
  });

  it("still offers the archived view when every customer is archived", () => {
    render(<CustomerList rows={[]} total={0} archivedCount={2} query={query} />);
    expect(screen.getByRole("heading", { name: "No customers yet" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Show archived" })).toBeTruthy();
  });

  it("filters by tag, shows each customer's tags as filter links, and offers known tags", () => {
    const tagged = [{ ...rows[0], tags: ["VIP"] }, rows[1]];
    const { container } = render(
      <CustomerList rows={tagged} total={2} archivedCount={0} query={{ ...query, tag: "vip" }} tags={["Late", "VIP"]} />,
    );
    expect((screen.getByLabelText("Tag") as HTMLInputElement).value).toBe("vip");
    expect(Array.from(container.querySelectorAll("datalist option")).map((o) => o.getAttribute("value"))).toEqual(["Late", "VIP"]);
    expect(within(screen.getByRole("row", { name: /Alpha Co/ })).getByRole("link", { name: "VIP" }).getAttribute("href")).toBe(
      "/customers?sort=name&dir=asc&tag=VIP",
    );
  });

  it("names the tag when nothing matches and clears it with the search", () => {
    render(<CustomerList rows={[]} total={3} archivedCount={0} query={{ ...query, q: "zzz", tag: "VIP" }} />);
    expect(screen.getByText(/Nothing matches “zzz” with the tag “VIP”/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Clear search" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc");
  });

  it("names only the tag when nothing matches a tag filter alone", () => {
    render(<CustomerList rows={[]} total={3} archivedCount={0} query={{ ...query, tag: "VIP" }} />);
    expect(screen.getByText(/Nothing matches with the tag “VIP”/)).toBeTruthy();
  });
});

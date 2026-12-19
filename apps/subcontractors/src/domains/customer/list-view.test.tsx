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
  },
  {
    id: "b2",
    name: "Bravo",
    billingEmail: "b@bravo.test",
    currency: "USD",
    outstanding: 0,
    lastInvoiceAt: null,
  },
];
const query = { q: "", sort: "name", dir: "asc" } as const;

describe("CustomerList", () => {
  it("shows name, email, outstanding amount and last invoice for each customer", () => {
    render(<CustomerList rows={rows} total={2} query={query} />);
    const cells = within(screen.getByRole("row", { name: /Alpha Co/ })).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent?.replaceAll("\u00a0", " "))).toEqual(["a@alpha.test", "SGD 0.00", "Mar 1, 2026"]);
    expect(screen.getByRole("link", { name: "Alpha Co" }).getAttribute("href")).toBe("/customers/a1/edit");
    expect(within(screen.getByRole("row", { name: /Bravo/ })).getByText("No invoices")).toBeTruthy();
    expect(within(screen.getByRole("row", { name: /Bravo/ })).getByText("$0.00")).toBeTruthy();
  });

  it("keeps the search term and sort in the search form", () => {
    render(<CustomerList rows={rows} total={2} query={{ q: "al", sort: "lastInvoice", dir: "desc" }} />);
    const search = screen.getByRole("searchbox", { name: "Search customers" }) as HTMLInputElement;
    expect(search.value).toBe("al");
    const form = search.closest("form");
    expect(form?.getAttribute("method")).toBe("get");
    expect(form?.querySelector<HTMLInputElement>("[name=sort]")?.value).toBe("lastInvoice");
    expect(form?.querySelector<HTMLInputElement>("[name=dir]")?.value).toBe("desc");
  });

  it("links each sort key, toggling the direction of the active one", () => {
    render(<CustomerList rows={rows} total={2} query={{ q: "x", sort: "name", dir: "asc" }} />);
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
    render(<CustomerList rows={rows} total={2} query={{ q: "", sort: "lastInvoice", dir: "desc" }} />);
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
    render(<CustomerList rows={rows} total={2} query={{ q: "", sort: "outstanding", dir: "asc" }} />);
    expect(screen.getByRole("columnheader", { name: "Outstanding" }).getAttribute("aria-sort")).toBe("ascending");
  });

  it("shows an empty state linking to the new-customer page", () => {
    render(<CustomerList rows={[]} total={0} query={query} />);
    expect(screen.getByRole("heading", { name: "No customers yet" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add your first customer" }).getAttribute("href")).toBe("/customers/new");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("shows a no-results state with a way to clear the search", () => {
    render(<CustomerList rows={[]} total={3} query={{ q: "zzz", sort: "outstanding", dir: "desc" }} />);
    expect(screen.getByRole("heading", { name: "No customers match your search" })).toBeTruthy();
    expect(screen.getByText(/zzz/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Clear search" }).getAttribute("href")).toBe(
      "/customers?sort=outstanding&dir=desc",
    );
    expect(screen.getByRole("searchbox")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

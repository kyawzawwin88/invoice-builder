import { render, screen, within } from "@testing-library/react";
import type { CustomerRow } from "./list";
import { CustomerList } from "./list-view";
import { EN } from "./locale-test-support";

const row: CustomerRow = {
  id: "a1",
  name: "Alpha Co",
  billingEmail: "a@alpha.test",
  currency: "SGD",
  outstanding: [],
  lastInvoiceAt: null,
  latePayer: true,
};
const query = { q: "", sort: "name", dir: "asc", archived: false } as const;
const list = { rows: [row], total: 5, archivedCount: 0, query };

describe("customer list filters", () => {
  it("offers late payers in one click, with counts, keeping the search", () => {
    render(<CustomerList locale={EN} {...list} lateCount={2} query={{ ...query, q: "al" }} />);
    const nav = within(screen.getByRole("navigation", { name: "Filter customers" }));
    expect(nav.getByRole("link", { name: "All (5)" }).getAttribute("aria-current")).toBe("page");
    const late = nav.getByRole("link", { name: "Late payers (2)" });
    expect(late.getAttribute("aria-current")).toBeNull();
    expect(late.getAttribute("href")).toBe("/customers?q=al&sort=name&dir=asc&late=1");
  });

  it("marks the late payer view and links back to everyone", () => {
    render(<CustomerList locale={EN} {...list} lateCount={0} query={{ ...query, late: true }} />);
    expect(screen.getByRole("link", { name: "Late payers (0)" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "All (5)" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc");
  });

  it("hides the filter when nobody pays late", () => {
    render(<CustomerList locale={EN} {...list} />);
    expect(screen.queryByRole("navigation", { name: "Filter customers" })).toBeNull();
  });

  it("keeps the tag and late filters when searching", () => {
    render(<CustomerList locale={EN} {...list} query={{ ...query, tag: "VIP", late: true }} />);
    const form = screen.getByRole("search");
    expect(form.querySelector<HTMLInputElement>("[name=tag]")?.value).toBe("VIP");
    expect(form.querySelector<HTMLInputElement>("[name=late]")?.value).toBe("1");
  });

  it("says what is shown and clears every filter with one link", () => {
    render(<CustomerList locale={EN} {...list} query={{ ...query, q: "al", tag: "VIP", late: true }} />);
    expect(screen.getByText(/Showing 1 of 5 · Late payers · Tag “VIP” · Search “al”/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe("/customers?sort=name&dir=asc");
  });

  it("shows no summary for the full list", () => {
    render(<CustomerList locale={EN} {...list} />);
    expect(screen.queryByText(/Showing/)).toBeNull();
  });

  it("names the late payer filter when nothing matches", () => {
    render(<CustomerList locale={EN} {...list} rows={[]} query={{ ...query, q: "zzz", late: true }} />);
    expect(screen.getByText(/Nothing matches “zzz” among late payers/)).toBeTruthy();
  });

  it("links the billing email, and says so when there is none", () => {
    render(<CustomerList locale={EN} {...list} rows={[row, { ...row, id: "b2", name: "Bravo", billingEmail: "" }]} />);
    expect(screen.getByRole("link", { name: "a@alpha.test" }).getAttribute("href")).toBe("mailto:a@alpha.test");
    expect(screen.getByText("No email")).toBeTruthy();
  });
});

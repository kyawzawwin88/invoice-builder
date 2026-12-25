import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { InvoiceList, type InvoiceListItem } from "./invoice-list-view";

const row = (extra: Partial<InvoiceListItem> = {}): InvoiceListItem => ({
  id: "a1",
  customerId: "c1",
  customerName: "Acme",
  date: new Date("2026-03-04T00:00:00Z"),
  status: "due-soon",
  currency: "USD",
  totals: { subtotal: 10000, tax: 800, total: 10800 },
  ...extra,
});

const cells = (el: HTMLElement) => within(el).getAllByRole("cell").map((cell) => cell.textContent);

describe("InvoiceList", () => {
  it("shows customer, number placeholder, date, total and status for each invoice, in the order given", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row(), row({ id: "b2", customerName: "Beta", number: "INV-9", status: "paid", currency: "JPY", totals: { subtotal: 500, tax: 0, total: 500 } })]} total={2} query={{ q: "" }} />);
    const [, first, second] = screen.getAllByRole("row");
    expect(within(first).getByRole("rowheader").textContent).toBe("Acme");
    expect(cells(first)).toEqual(["—", "Mar 4, 2026", "$108.00", "Due soon"]);
    expect(within(second).getByRole("rowheader").textContent).toBe("Beta");
    expect(cells(second)).toEqual(["INV-9", "Mar 4, 2026", "¥500", "Paid"]);
  });

  it("titles the list, labels its columns and opens each invoice from its customer name", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row()]} total={1} query={{ q: "" }} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Invoices");
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Customer",
      "Invoice number",
      "Date",
      "Total",
      "Status",
    ]);
    expect(screen.getByRole("link", { name: "Acme" }).getAttribute("href")).toBe("/invoices/a1");
  });

  it("badges each status with its own tone", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row({ status: "overdue" })]} total={1} query={{ q: "" }} />);
    expect(screen.getByText("Overdue").className).toContain("ib-badge--critical");
  });

  it("shows the payment status, then the due-date flag of an open invoice", () => {
    const rows = [
      row({ paymentStatus: "unpaid" }),
      row({ id: "b2", status: "overdue", paymentStatus: "partially-paid" }),
      row({ id: "c3", status: "issued", paymentStatus: "unpaid" }),
      row({ id: "d4", status: "paid", paymentStatus: "paid" }),
    ];
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={rows} total={4} query={{ q: "" }} />);
    const statuses = screen.getAllByRole("row").slice(1).map((el) => cells(el)[3]);
    expect(statuses).toEqual(["Unpaid Due soon", "Partially paid Overdue", "Unpaid", "Paid"]);
    expect(screen.getByText("Due soon").className).toContain("ib-badge--warning");
    expect(screen.getByText("Partially paid").className).toContain("ib-badge--neutral");
  });

  it("says there are no invoices and offers the new-invoice form", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[]} total={0} query={{ q: "acme" }} actions={<span>composed actions</span>} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("No invoices yet");
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe("/invoices/new");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("composed actions")).toBeTruthy();
    expect(screen.queryByRole("search")).toBeNull();
    expect(screen.queryByRole("link", { name: "Clear filters" })).toBeNull();
  });

});

const form = () => screen.getByRole("search") as HTMLFormElement;
const submitted = () => Object.fromEntries(new FormData(form()));

describe("InvoiceList search and status controls", () => {
  it("submits search and status together to /invoices and shows the URL's values", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row({ status: "overdue" })]} total={3} query={{ q: "acme", status: "overdue" }} />);
    expect(form().getAttribute("action")).toBe("/invoices");
    expect(form().getAttribute("method")).toBe("get");
    const search = screen.getByRole("searchbox", { name: "Search invoices" }) as HTMLInputElement;
    expect(search.value).toBe("acme");
    expect(search.maxLength).toBe(100);
    expect(screen.getByRole("combobox", { name: "Status" }).textContent).toContain("Overdue");
    expect(screen.getByRole("button", { name: "Search" }).getAttribute("type")).toBe("submit");
    expect(submitted()).toEqual({ q: "acme", status: "overdue" });
    fireEvent.change(search, { target: { value: "beta" } });
    expect(submitted()).toEqual({ q: "beta", status: "overdue" });
  });

  it("offers all statuses and each badge label, and keeps the search when the status changes", async () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row()]} total={1} query={{ q: "acme" }} />);
    const status = screen.getByRole("combobox", { name: "Status" });
    expect(status.textContent).toContain("All statuses");
    expect(submitted()).toEqual({ q: "acme", status: "" });
    fireEvent.click(status);
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["All statuses", "Draft", "Unpaid", "Partially paid", "Paid", "Due soon", "Overdue", "Void"]);
    await act(async () => {
      fireEvent.pointerEnter(options[4]);
      fireEvent.pointerMove(options[4]);
      fireEvent.pointerDown(options[4], { pointerType: "mouse" });
      fireEvent.mouseUp(options[4]);
      fireEvent.click(options[4], { detail: 1 });
    });
    await waitFor(() => expect(submitted()).toEqual({ q: "acme", status: "paid" }));
  });

  it("resets the controls when the URL's selection changes without a reload", () => {
    const { rerender } = render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row()]} total={1} query={{ q: "acme" }} />);
    rerender(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row()]} total={1} query={{ q: "" }} />);
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  });
});

describe("InvoiceList filtered results", () => {
  it("says how many are shown and which filters apply, with one link to clear them", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row()]} total={3} query={{ q: "acme", status: "due-soon" }} />);
    expect(screen.getByText(/Showing/).textContent).toBe("Showing 1 of 3 · Due soon · Search “acme” Clear filters");
    expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe("/invoices");
  });

  it("leaves the search out of the summary when only a status is active", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[row()]} total={2} query={{ q: "", status: "due-soon" }} />);
    expect(screen.getByText(/Showing/).textContent).toBe("Showing 1 of 2 · Due soon Clear filters");
  });

  it("says no invoices match and keeps the controls", () => {
    render(<InvoiceList locale={{ language: "en", term: "customer" }} rows={[]} total={3} query={{ q: "zzz" }} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("No invoices match");
    expect(screen.getByRole("search")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Status" })).toBeTruthy();
    expect(screen.getByText(/Showing/).textContent).toBe("Showing 0 of 3 · Search “zzz” Clear filters");
    expect(screen.getAllByRole("link", { name: "Clear filters" })).toHaveLength(1);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("No invoices yet")).toBeNull();
  });
});

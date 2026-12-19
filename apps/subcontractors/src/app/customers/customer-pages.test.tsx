import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import DashboardPage from "../dashboard/page";
import DetailPage from "./[id]/page";
import EditPage from "./[id]/edit/page";
import ListPage from "./page";
import NewPage from "./new/page";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  get: vi.fn(),
  getDetail: vi.fn(),
  update: vi.fn(),
  listSummaries: vi.fn(),
  lastInvoiceDates: vi.fn(),
  listForCustomer: vi.fn(),
}));

vi.mock("../../domains/identity/auth", () => ({ auth: { requireSession: mocks.requireSession } }));
vi.mock("../../domains/identity/actions", () => ({ signOut: vi.fn() }));
vi.mock("../../domains/customer/runtime", () => ({
  getCustomerService: async () => ({
    get: mocks.get,
    getDetail: mocks.getDetail,
    listSummaries: mocks.listSummaries,
  }),
}));
vi.mock("../../domains/invoice/runtime", () => ({
  getInvoiceService: async () => ({
    lastInvoiceDates: mocks.lastInvoiceDates,
    listForCustomer: mocks.listForCustomer,
  }),
}));
vi.mock("../../domains/customer/actions", () => ({
  createCustomer: vi.fn(),
  archiveCustomer: { bind: (_this: null, id: string) => `archive:${id}` },
  unarchiveCustomer: { bind: (_this: null, id: string) => `unarchive:${id}` },
  updateCustomer: { bind: (_this: null, id: string) => `update:${id}` },
}));
vi.mock("../../domains/customer/form", () => ({
  CustomerForm: ({
    action,
    initial,
    submitLabel,
  }: {
    action: unknown;
    initial: { name: string };
    submitLabel: string;
  }) => (
    <p>
      form {String(action)} {initial.name} {submitLabel}
    </p>
  ),
}));
vi.mock("./actions", () => ({
  deleteCustomer: { bind: (_this: null, id: string) => `delete:${id}` },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "ada@example.com" });
});

describe("subcontractors customer pages", () => {
  it("links to the new-customer page from the dashboard", async () => {
    render((await DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "New customer" }).getAttribute("href")).toBe(
      "/customers/new",
    );
  });

  it("links to the customer list from the dashboard", async () => {
    render((await DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "Customers" }).getAttribute("href")).toBe("/customers");
  });

  it("lists only the signed-in user's customers, searched and sorted from the URL", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "2", name: "Beta", billingEmail: "b@beta.test", currency: "EUR" },
      { id: "3", name: "Acre", billingEmail: "c@acre.test", currency: "GBP" },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map([["1", new Date("2026-03-01T00:00:00Z")]]));
    render(
      (await ListPage({
        searchParams: Promise.resolve({ q: "AC", sort: "lastInvoice", dir: "desc" }),
      })) as ReactNode,
    );
    expect(mocks.listSummaries).toHaveBeenCalledWith("u1");
    expect(mocks.lastInvoiceDates).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { name: "Customers" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "New customer" }).getAttribute("href")).toBe("/customers/new");
    const names = screen.getAllByRole("rowheader").map((cell) => cell.textContent);
    expect(names).toEqual(["Acme", "Acre"]);
    expect(screen.getByText("Mar 1, 2026")).toBeTruthy();
    expect(screen.getByText("No invoices")).toBeTruthy();
  });

  it("shows the empty state when the user has no customers", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await ListPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Add your first customer" })).toBeTruthy();
  });

  it("shows the customer's details and invoices, scoped to the signed-in user", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 0 },
    ]);
    render((await DetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.getDetail).toHaveBeenCalledWith("u1", "ABC");
    expect(mocks.listForCustomer).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Acme");
    expect(screen.getByRole("link", { name: "Edit" }).getAttribute("href")).toBe("/customers/ABC/edit");
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByText("Total outstanding").nextElementSibling?.textContent).toBe("$0.00");
    expect(screen.getByText("Status: Active")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete customer" })).toBeNull();
  });

  it("offers delete only for a customer with no invoices", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([]);
    render((await DetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("button", { name: "Delete customer" })).toBeTruthy();
  });

  it("shows an archived customer with its invoices and the refused-delete notice", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: true });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 0 },
    ]);
    render(
      (await DetailPage({
        params: Promise.resolve({ id: "abc" }),
        searchParams: Promise.resolve({ delete: "refused" }),
      })) as ReactNode,
    );
    expect(screen.getByText("Status: Archived")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unarchive customer" })).toBeTruthy();
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("passes the archived toggle through to the list", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "2", name: "Old", billingEmail: "o@old.test", currency: "USD", archived: true },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    const { unmount } = render((await ListPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(["Acme"]);
    expect(screen.getByRole("link", { name: "Show archived" })).toBeTruthy();
    unmount();
    render((await ListPage({ searchParams: Promise.resolve({ archived: "1" }) })) as ReactNode);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent.replace("Archived", ""))).toEqual(["Acme", "Old"]);
    expect(screen.getByText("Archived")).toBeTruthy();
  });

  it("responds 404 on the detail page without reading invoices", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(DetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.listForCustomer).not.toHaveBeenCalled();
  });

  it("renders the create form for a signed-in user", async () => {
    render((await NewPage()) as ReactNode);
    expect(screen.getByRole("heading").textContent).toBe("New customer");
    expect(screen.getByText(/form .* Create customer/)).toBeTruthy();
  });

  it("renders the edit form with the saved customer", async () => {
    mocks.get.mockResolvedValue({ name: "Acme" });
    render((await EditPage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.get).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("form update:abc Acme Save customer")).toBeTruthy();
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.get.mockResolvedValue(null);
    await expect(EditPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow("NOT_FOUND");
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(NewPage()).rejects.toThrow("REDIRECT:/login");
    await expect(ListPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.listSummaries).not.toHaveBeenCalled();
    await expect(EditPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
    await expect(
      DetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("REDIRECT:/login");
    expect(mocks.get).not.toHaveBeenCalled();
    expect(mocks.getDetail).not.toHaveBeenCalled();
  });
});

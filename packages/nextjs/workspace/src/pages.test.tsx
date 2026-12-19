import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  get: vi.fn(),
  getDetail: vi.fn(),
  list: vi.fn(),
  listSummaries: vi.fn(),
  lastInvoiceDates: vi.fn(),
  listForCustomer: vi.fn(),
  getInvoice: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("./services", () => ({
  createWorkspaceServices: () => ({
    getCustomerService: async () => ({
      get: mocks.get,
      getDetail: mocks.getDetail,
      list: mocks.list,
      listSummaries: mocks.listSummaries,
    }),
    getInvoiceService: async () => ({
      get: mocks.getInvoice,
      lastInvoiceDates: mocks.lastInvoiceDates,
      listForCustomer: mocks.listForCustomer,
    }),
  }),
}));
vi.mock("@invoice-builder/nextjs-customer/views", async (importOriginal) => ({
  ...(await importOriginal<object>()),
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
vi.mock("./invoice-editor", () => ({
  InvoiceEditorWithCustomers: ({
    action,
    initial,
    customers,
    submitLabel,
  }: {
    action: unknown;
    initial: { customerId: string };
    customers: { name: string }[];
    submitLabel: string;
  }) => (
    <p>
      editor {String(action)} [{initial.customerId}] {customers.map((c) => c.name).join(",")}{" "}
      {submitLabel}
    </p>
  ),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { createWorkspacePages } from "./pages";

const bind = (prefix: string) => ({ bind: (_this: null, id: string) => `${prefix}:${id}` });
const signOut = vi.fn();
const pages = createWorkspacePages({
  appId: "freelancers",
  signOut,
  actions: {
    createCustomer: "create-customer",
    addCustomerInline: "add-action",
    archiveCustomer: bind("archive"),
    unarchiveCustomer: bind("unarchive"),
    updateCustomer: bind("update"),
    deleteCustomer: bind("delete"),
    createInvoice: "create-action",
    updateInvoice: bind("update"),
  } as never,
});

const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };
const customers = [{ name: "Acme" }, { name: "Beta" }];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "ada@example.com" });
  mocks.list.mockResolvedValue(customers);
});

describe("workspace customer pages", () => {
  it("links to the new-customer page from the dashboard", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "New customer" }).getAttribute("href")).toBe(
      "/customers/new",
    );
  });

  it("links to the customer list from the dashboard", async () => {
    render((await pages.DashboardPage()) as ReactNode);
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
      (await pages.CustomersPage({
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
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Add your first customer" })).toBeTruthy();
  });

  it("shows the customer's details and invoices, scoped to the signed-in user", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 0 },
    ]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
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
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("button", { name: "Delete customer" })).toBeTruthy();
  });

  it("shows an archived customer with its invoices and the refused-delete notice", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: true });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 0 },
    ]);
    render(
      (await pages.CustomerDetailPage({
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
    const { unmount } = render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(["Acme"]);
    expect(screen.getByRole("link", { name: "Show archived" })).toBeTruthy();
    unmount();
    render((await pages.CustomersPage({ searchParams: Promise.resolve({ archived: "1" }) })) as ReactNode);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent.replace("Archived", ""))).toEqual(["Acme", "Old"]);
    expect(screen.getByText("Archived")).toBeTruthy();
  });

  it("responds 404 on the detail page without reading invoices", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.listForCustomer).not.toHaveBeenCalled();
  });

  it("renders the create form for a signed-in user", async () => {
    render((await pages.NewCustomerPage()) as ReactNode);
    expect(screen.getByRole("heading").textContent).toBe("New customer");
    expect(screen.getByText(/form .* Create customer/)).toBeTruthy();
  });

  it("renders the edit form with the saved customer", async () => {
    mocks.get.mockResolvedValue({ name: "Acme" });
    render((await pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.get).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("form update:abc Acme Save customer")).toBeTruthy();
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.get.mockResolvedValue(null);
    await expect(pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow("NOT_FOUND");
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.NewCustomerPage()).rejects.toThrow("REDIRECT:/login");
    await expect(pages.CustomersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.listSummaries).not.toHaveBeenCalled();
    await expect(pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
    await expect(
      pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("REDIRECT:/login");
    expect(mocks.get).not.toHaveBeenCalled();
    expect(mocks.getDetail).not.toHaveBeenCalled();
  });
});

describe("workspace invoice pages", () => {
  it("links to the new-invoice page from the dashboard", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe(
      "/invoices/new",
    );
  });

  it("renders an empty editor with the signed-in user's customers", async () => {
    render((await pages.NewInvoicePage()) as ReactNode);
    expect(mocks.list).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading").textContent).toBe("New invoice");
    expect(screen.getByText("editor create-action [] Acme,Beta Create draft")).toBeTruthy();
  });

  it("renders the saved draft with the customers", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getInvoice).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.list).toHaveBeenCalledWith("u1", "c1");
    expect(screen.getByText("editor update:abc [c1] Acme,Beta Save draft")).toBeTruthy();
  });

  it("responds 404 when the draft is missing or not owned", async () => {
    mocks.getInvoice.mockResolvedValue(null);
    await expect(pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.NewInvoicePage()).rejects.toThrow("REDIRECT:/login");
    await expect(pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
    expect(mocks.list).not.toHaveBeenCalled();
  });
});


describe("workspace dashboard", () => {
  it("greets the signed-in user and links to the workspace", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("heading").textContent).toContain("dashboard");
    expect(screen.getByText("Signed in as ada@example.com")).toBeTruthy();
  });

  it("does not render the dashboard when the session check redirects", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.DashboardPage()).rejects.toThrow("REDIRECT:/login");
  });
});

describe("workspace side navigation", () => {
  const navPages: Array<[string, () => Promise<unknown>, string | null]> = [
    ["dashboard", () => pages.DashboardPage(), null],
    ["customer list", () => pages.CustomersPage({ searchParams: Promise.resolve({}) }), "Customer"],
    ["new customer", () => pages.NewCustomerPage(), "Customer"],
    ["new invoice", () => pages.NewInvoicePage(), "Invoice"],
  ];

  it.each(navPages)("renders Customer, Invoice and Logout on the %s page", async (_n, page, current) => {
    render((await page()) as ReactNode);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    const marked = within(nav)
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
    expect(marked).toEqual(current ? [current] : []);
    expect(within(nav).getByRole("button", { name: "Logout" })).toBeTruthy();
  });
});

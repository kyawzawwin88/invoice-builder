import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import DashboardPage from "../dashboard/page";
import EditPage from "./[id]/edit/page";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import NewPage from "./new/page";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  list: vi.fn(),
  getInvoice: vi.fn(),
}));

vi.mock("../../domains/identity/auth", () => ({ auth: { requireSession: mocks.requireSession } }));
vi.mock("../../domains/identity/actions", () => ({ signOut: vi.fn() }));
vi.mock("../../domains/customer/runtime", () => ({
  getCustomerService: async () => ({ list: mocks.list }),
}));
vi.mock("../../domains/customer/actions", () => ({ addCustomerInline: "add-action" }));
vi.mock("../../domains/customer/form", () => ({
  CustomerForm: ({
    action,
    submitLabel,
    onCreated,
  }: {
    action: unknown;
    submitLabel: string;
    onCreated: (customer: unknown) => void;
  }) => (
    <button type="button" onClick={() => onCreated({ id: "new" })}>
      {String(action)} {submitLabel}
    </button>
  ),
}));
vi.mock("../../domains/invoice/runtime", () => ({
  getInvoiceService: async () => ({ get: mocks.getInvoice }),
}));
vi.mock("../../domains/invoice/actions", () => ({
  createInvoice: "create-action",
  updateInvoice: { bind: (_this: null, id: string) => `update:${id}` },
}));
vi.mock("../../domains/invoice/editor", () => ({
  InvoiceEditor: ({
    action,
    initial,
    customers,
    submitLabel,
    renderAddCustomer,
  }: {
    action: unknown;
    initial: { customerId: string };
    customers: { name: string }[];
    submitLabel: string;
    renderAddCustomer: (onAdded: (customer: unknown) => void) => ReactNode;
  }) => (
    <div>
      <p>
        editor {String(action)} [{initial.customerId}] {customers.map((c) => c.name).join(",")}{" "}
        {submitLabel}
      </p>
      {renderAddCustomer((customer) => document.title === "never" && customer)}
    </div>
  ),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const customers = [{ name: "Acme" }, { name: "Beta" }];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "ada@example.com" });
  mocks.list.mockResolvedValue(customers);
});

describe("small-business invoice pages", () => {
  it("links to the new-invoice page from the dashboard", async () => {
    render((await DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe(
      "/invoices/new",
    );
  });

  it("renders an empty editor with the signed-in user's customers", async () => {
    render((await NewPage()) as ReactNode);
    expect(mocks.list).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading").textContent).toBe("New invoice");
    expect(screen.getByText("editor create-action [] Acme,Beta Create draft")).toBeTruthy();
  });

  it("renders the saved draft with the customers", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    render((await EditPage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getInvoice).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.list).toHaveBeenCalledWith("u1");
    expect(screen.getByText("editor update:abc [c1] Acme,Beta Save draft")).toBeTruthy();
  });

  it("responds 404 when the draft is missing or not owned", async () => {
    mocks.getInvoice.mockResolvedValue(null);
    await expect(EditPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(NewPage()).rejects.toThrow("REDIRECT:/login");
    await expect(EditPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
    expect(mocks.list).not.toHaveBeenCalled();
  });
});

describe("InvoiceEditorWithCustomers", () => {
  it("plugs the inline customer form into the editor", () => {
    render(
      <InvoiceEditorWithCustomers
        action={async () => undefined}
        initial={{ customerId: "", currency: "USD", paymentTerms: "30", billingAddress: "" }}
        customers={[]}
        submitLabel="Go"
      />,
    );
    expect(screen.getByRole("button", { name: "add-action Add customer" })).toBeTruthy();
  });
});

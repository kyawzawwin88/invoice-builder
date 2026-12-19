import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import DashboardPage from "../dashboard/page";
import EditPage from "./[id]/edit/page";
import NewPage from "./new/page";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
}));

vi.mock("../../domains/identity/auth", () => ({ auth: { requireSession: mocks.requireSession } }));
vi.mock("../../domains/identity/actions", () => ({ signOut: vi.fn() }));
vi.mock("../../domains/customer/runtime", () => ({
  getCustomerService: async () => ({ get: mocks.get }),
}));
vi.mock("../../domains/customer/actions", () => ({
  createCustomer: vi.fn(),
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
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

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
    await expect(EditPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
  });
});

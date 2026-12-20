import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

describe("workspace customer intake pages", () => {
  it("renders the create form for a signed-in user", async () => {
    render((await pages.NewCustomerPage()) as ReactNode);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("New customer");
    expect(screen.getByText(/form .* Create customer/)).toBeTruthy();
  });

  it("renders the import upload for a signed-in user", async () => {
    render((await pages.ImportCustomersPage()) as ReactNode);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Import customers");
    expect(screen.getByLabelText("CSV file")).toBeTruthy();
  });

  it("renders the sync page for the signed-in user's providers and the outcome in the URL", async () => {
    mocks.syncOverview.mockResolvedValue([
      { id: "xero", label: "Xero", fields: {}, configured: true, connected: false, mapping: {}, run: null },
    ]);
    render(
      (await pages.SyncCustomersPage({
        searchParams: Promise.resolve({ provider: "xero", notice: "disconnected", problem: ["x", "y"] }),
      })) as ReactNode,
    );
    expect(mocks.syncOverview).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sync customers");
    expect(screen.getByRole("button", { name: "Connect Xero" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Xero disconnected");
  });
});

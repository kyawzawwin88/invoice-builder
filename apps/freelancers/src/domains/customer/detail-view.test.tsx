import { render, screen } from "@testing-library/react";
import { CustomerDetail } from "./detail-view";
import { EMPTY_VALUES } from "./validation";

const customer = {
  ...EMPTY_VALUES,
  name: "Acme Ltd",
  billingEmail: "ap@acme.test",
  line1: "1 Main St",
  city: "Leeds",
  postalCode: "LS1",
  country: "UK",
  taxId: "GB123",
  defaultCurrency: "GBP",
  defaultPaymentTerms: "30",
};

describe("CustomerDetail", () => {
  it("shows the saved details, an Edit link and its children", () => {
    render(
      <CustomerDetail id="abc" customer={customer}>
        <p>child</p>
      </CustomerDetail>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Acme Ltd");
    expect(screen.getByRole("link", { name: "Edit" }).getAttribute("href")).toBe("/customers/abc/edit");
    expect(screen.getByText("ap@acme.test")).toBeTruthy();
    expect(screen.getByText(/1 Main St/).textContent).toBe("1 Main St\nLeeds LS1\nUK");
    expect(screen.getByText("GB123")).toBeTruthy();
    expect(screen.getByText("GBP")).toBeTruthy();
    expect(screen.getByText("30 days")).toBeTruthy();
    expect(screen.getByText("child")).toBeTruthy();
  });

  it("omits the tax ID when none is saved", () => {
    render(<CustomerDetail id="abc" customer={{ ...customer, taxId: "" }} />);
    expect(screen.queryByText("Tax ID")).toBeNull();
  });
});

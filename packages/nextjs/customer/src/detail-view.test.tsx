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

const noop = async () => {};
const notChecked = { status: "not_checked", checkedAt: null } as const;
const base = { id: "abc", customer, taxIdCheck: notChecked, archived: false, archiveAction: noop, unarchiveAction: noop };

describe("CustomerDetail", () => {
  it("shows an upgrade prompt after an unarchive was refused by the plan limit", () => {
    const { rerender } = render(<CustomerDetail {...base} archived />);
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(<CustomerDetail {...base} archived limitReached />);
    expect(screen.getByRole("alert").textContent).toMatch(/active customer limit.*Upgrade your plan/s);
    expect(screen.getByRole("button", { name: "Unarchive customer" })).toBeTruthy();
  });

  it("shows the saved details, an Edit link and its children", () => {
    render(
      <CustomerDetail {...base}>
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

  it("shows the saved tax rate, language and reminder schedule", () => {
    render(
      <CustomerDetail
        {...base}
        customer={{
          ...customer,
          defaultTaxRate: "7.5",
          defaultLanguage: "en",
          defaultReminderSchedule: "after-7",
        }}
      />,
    );
    expect(screen.getByText("7.5%")).toBeTruthy();
    expect(screen.getByText("English")).toBeTruthy();
    expect(screen.getByText("7 days after due")).toBeTruthy();
  });

  it("omits the tax rate, language and reminder schedule when none are saved", () => {
    render(<CustomerDetail {...base} />);
    expect(screen.queryByText("Default tax rate")).toBeNull();
    expect(screen.queryByText("Default language")).toBeNull();
    expect(screen.queryByText("Default reminder schedule")).toBeNull();
  });

  it("shows the tax ID validation status and when it was last checked", () => {
    render(
      <CustomerDetail
        {...base}
        taxIdCheck={{ status: "invalid", checkedAt: new Date("2026-02-03T04:05:06Z") }}
      />,
    );
    expect(screen.getByText("Tax ID validation")).toBeTruthy();
    expect(screen.getByText("Invalid, last checked 2026-02-03 04:05 UTC")).toBeTruthy();
  });

  it("omits the tax ID when none is saved", () => {
    render(<CustomerDetail {...base} customer={{ ...customer, taxId: "" }} />);
    expect(screen.queryByText("Tax ID")).toBeNull();
    expect(screen.queryByText("Tax ID validation")).toBeNull();
  });

  it("shows Active with an Archive control and no delete when none is offered", () => {
    render(<CustomerDetail {...base} />);
    expect(screen.getByText("Status: Active")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Archive customer" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Unarchive customer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete customer" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows Archived with an Unarchive control and a delete control when offered", () => {
    render(<CustomerDetail {...base} archived deleteAction={noop} />);
    expect(screen.getByText("Status: Archived")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unarchive customer" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Archive customer" })).toBeNull();
    expect(screen.getByRole("button", { name: "Delete customer" })).toBeTruthy();
  });

  it("explains a refused delete", () => {
    render(<CustomerDetail {...base} deleteRefused />);
    expect(screen.getByRole("alert").textContent).toMatch(/has invoices.*Archive/);
  });
});

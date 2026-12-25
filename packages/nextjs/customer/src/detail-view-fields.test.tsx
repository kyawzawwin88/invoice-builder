import { render, screen } from "@testing-library/react";
import { CustomerDetail } from "./detail-view";
import { base, customer } from "./detail-view-test-support";
import { EN } from "./locale-test-support";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

describe("CustomerDetail saved fields", () => {
  it("shows the saved tax rate, language and reminder schedule", () => {
    render(
      <CustomerDetail locale={EN}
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
    render(<CustomerDetail locale={EN} {...base} />);
    expect(screen.queryByText("Default tax rate")).toBeNull();
    expect(screen.queryByText("Default language")).toBeNull();
    expect(screen.queryByText("Default reminder schedule")).toBeNull();
  });

  it("shows the tax ID validation status and when it was last checked", () => {
    render(
      <CustomerDetail locale={EN}
        {...base}
        taxIdCheck={{ status: "invalid", checkedAt: new Date("2026-02-03T04:05:06Z") }}
      />,
    );
    expect(screen.getByText("Tax ID validation")).toBeTruthy();
    expect(screen.getByText("Invalid, last checked 2026-02-03 04:05 UTC")).toBeTruthy();
  });

  it("omits the tax ID when none is saved", () => {
    render(<CustomerDetail locale={EN} {...base} customer={{ ...customer, taxId: "" }} />);
    expect(screen.queryByText("Tax ID")).toBeNull();
    expect(screen.queryByText("Tax ID validation")).toBeNull();
  });
});

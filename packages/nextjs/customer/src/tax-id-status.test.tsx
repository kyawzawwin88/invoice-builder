import { render, screen } from "@testing-library/react";
import { TaxIdCheckText } from "./tax-id-status-text";
import { EN } from "./locale-test-support";

describe("TaxIdCheckText", () => {
  it("shows the status and when it was last checked", () => {
    render(<TaxIdCheckText locale={EN} check={{ status: "valid", checkedAt: new Date("2026-02-03T04:05:06Z") }} />);
    expect(screen.getByText("Valid, last checked 2026-02-03 04:05 UTC")).toBeTruthy();
  });

  it("shows an unverified check as unavailable service", () => {
    render(<TaxIdCheckText locale={EN} check={{ status: "unverified", checkedAt: new Date("2026-02-03T04:05:06Z") }} />);
    expect(screen.getByText(/Unverified \(validation service unavailable\), last checked/)).toBeTruthy();
  });

  it("shows only the status when never checked", () => {
    render(<TaxIdCheckText locale={EN} check={{ status: "not_checked", checkedAt: null }} />);
    expect(screen.getByText("Not checked")).toBeTruthy();
  });
});

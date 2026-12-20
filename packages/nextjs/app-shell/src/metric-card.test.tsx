import { render, screen } from "@testing-library/react";
import { MetricCard } from "./metric-card";

describe("MetricCard", () => {
  it("is one link named by its label and count", () => {
    render(<MetricCard href="/customers" label="Customers" value={12} />);
    const link = screen.getByRole("link", { name: "Customers 12" });
    expect(link.getAttribute("href")).toBe("/customers");
    expect(link.className).toContain("ib-metric-card");
  });

  it("shows zero as 0", () => {
    render(<MetricCard href="/invoices/new" label="Invoices" value={0} />);
    expect(screen.getByRole("link", { name: "Invoices 0" })).toBeTruthy();
  });
});

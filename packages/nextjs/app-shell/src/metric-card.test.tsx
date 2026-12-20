import { render, screen, within } from "@testing-library/react";
import { MetricCard } from "./metric-card";

describe("MetricCard", () => {
  it("names its metric link by label and count", () => {
    render(<MetricCard href="/customers" label="Customers" value={12} />);
    const link = screen.getByRole("link", { name: "Customers 12" });
    expect(link.getAttribute("href")).toBe("/customers");
    expect(link.className).toContain("ib-metric-card__link");
  });

  it("shows zero as 0", () => {
    render(<MetricCard href="/invoices/new" label="Invoices" value={0} />);
    expect(screen.getByRole("link", { name: "Invoices 0" })).toBeTruthy();
  });

  it("renders no action when none is given", () => {
    render(<MetricCard href="/customers" label="Customers" value={1} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("renders the action as a glass Button link inside the card, beside the metric link", () => {
    const { container } = render(
      <MetricCard
        href="/customers"
        label="Customers"
        value={3}
        action={{ href: "/customers/new", label: "New customer" }}
      />,
    );
    const card = container.querySelector(".ib-metric-card") as HTMLElement;
    const action = within(card).getByRole("link", { name: "New customer" });
    expect(action.getAttribute("href")).toBe("/customers/new");
    expect(action.className).toContain("ib-glass-button__control");
    expect(action.closest(".ib-glass-button")).not.toBeNull();
    const metric = within(card).getByRole("link", { name: "Customers 3" });
    expect(metric.contains(action)).toBe(false);
  });

  it("nests no interactive element inside another", () => {
    const { container } = render(
      <MetricCard href="/c" label="Customers" value={3} action={{ href: "/c/new", label: "New customer" }} />,
    );
    for (const control of container.querySelectorAll("a, button")) {
      expect(control.querySelector("a, button")).toBeNull();
    }
  });
});

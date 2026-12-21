import { render, screen } from "@testing-library/react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Input } from "./input";
import { Toggle } from "./toggle";

// The rest of the copied components run through the glass-* component tests.
describe("copied liqui components", () => {
  it("sizes a solid button and lets a caller set its corner", () => {
    render(
      <>
        <Button variant="accent">Default</Button>
        <Button variant="accent" size={null} glass={{ radius: 20 }}>Round</Button>
        <Button size="sm">Small glass</Button>
      </>,
    );
    const corner = (name: string) => screen.getByRole("button", { name }).style.getPropertyValue("--lq-r");
    expect(corner("Default")).toBe("14px");
    expect(corner("Round")).toBe("20px");
    expect(screen.getByRole("button", { name: "Small glass" }).classList.contains("liqui-glass")).toBe(true);
  });

  it("draws a dash for a mixed checkbox and a tick for a checked one", () => {
    render(
      <>
        <Checkbox aria-label="Mixed" indeterminate />
        <Checkbox aria-label="On" defaultChecked />
      </>,
    );
    const mark = (name: string) => screen.getByRole("checkbox", { name }).querySelector("path")?.getAttribute("d");
    expect(mark("Mixed")).toBe("M2.5 6h7");
    expect(mark("On")).toContain("M2 6.4");
  });

  it("shows content before and after an input", () => {
    render(<Input aria-label="Amount" start="$" end="USD" />);
    expect(screen.getByLabelText("Amount").parentElement?.textContent).toBe("$USD");
  });

  it("gives a toggle its own surface outside a group", () => {
    render(<Toggle>Pin</Toggle>);
    expect(screen.getByRole("button", { name: "Pin" }).className).toContain("bg-[var(--lq-control)]");
  });
});

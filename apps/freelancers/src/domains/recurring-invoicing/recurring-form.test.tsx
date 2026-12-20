import { render, screen } from "@testing-library/react";
import { RecurringInvoiceForm } from "./recurring-form";

const values = { amount: "42.00", currency: "EUR", intervalMonths: "3", firstDue: "2026-03-15" };

describe("RecurringInvoiceForm", () => {
  it("shows an empty form with defaults", () => {
    render(<RecurringInvoiceForm action={async () => undefined} />);
    expect(screen.getByRole("heading", { name: "Recurring invoice" })).toBeTruthy();
    expect((screen.getByLabelText("Currency") as HTMLInputElement).value).toBe("USD");
    expect((screen.getByLabelText(/Repeats every/) as HTMLInputElement).value).toBe("1");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("confirms a saved schedule", async () => {
    render(<RecurringInvoiceForm action={async () => ({ saved: true as const, values })} />);
    screen.getByRole("button", { name: "Save recurring invoice" }).click();
    expect((await screen.findByRole("status")).textContent).toContain("saved");
  });

  it("shows the error and keeps what was typed", async () => {
    render(<RecurringInvoiceForm action={async () => ({ error: "Bad amount", values })} />);
    screen.getByRole("button", { name: "Save recurring invoice" }).click();
    expect((await screen.findByRole("alert")).textContent).toBe("Bad amount");
    expect((screen.getByLabelText(/Amount/) as HTMLInputElement).value).toBe("42.00");
    expect(screen.getByLabelText(/Amount/).getAttribute("aria-describedby")).toBe("recurring-error");
    expect((screen.getByLabelText("Currency") as HTMLInputElement).value).toBe("EUR");
  });
});

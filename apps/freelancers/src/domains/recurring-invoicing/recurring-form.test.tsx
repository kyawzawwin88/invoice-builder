import { render, screen } from "@testing-library/react";
import { refresh } from "@invoice-builder/nextjs-app-shell/vitest-navigation";
import { RecurringInvoiceForm } from "./recurring-form";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

const values = { amount: "42.00", currency: "EUR", intervalMonths: "3", firstDue: "2026-03-15" };

describe("RecurringInvoiceForm", () => {
  it("shows an empty form with defaults", () => {
    render(<RecurringInvoiceForm action={async () => undefined} schedules={[]} />);
    expect(screen.getByRole("heading", { name: "Recurring invoice" })).toBeTruthy();
    expect((screen.getByLabelText("Currency") as HTMLInputElement).value).toBe("USD");
    expect((screen.getByLabelText(/Repeats every/) as HTMLInputElement).value).toBe("1");
    expect(screen.getByText("No recurring invoices for this customer yet.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("confirms a saved schedule, refreshes the list and empties the form", async () => {
    render(<RecurringInvoiceForm action={async () => ({ saved: true as const, values })} schedules={[]} />);
    screen.getByRole("button", { name: "Save recurring invoice" }).click();
    expect((await screen.findByRole("status")).textContent).toContain("saved");
    expect(refresh).toHaveBeenCalledOnce();
    expect((screen.getByLabelText(/Amount/) as HTMLInputElement).value).toBe("");
  });

  it("shows the error and keeps what was typed", async () => {
    render(<RecurringInvoiceForm action={async () => ({ error: "Bad amount", values })} schedules={[]} />);
    screen.getByRole("button", { name: "Save recurring invoice" }).click();
    expect((await screen.findByRole("alert")).textContent).toBe("Bad amount");
    expect((screen.getByLabelText(/Amount/) as HTMLInputElement).value).toBe("42.00");
    expect(screen.getByLabelText(/Amount/).getAttribute("aria-describedby")).toBe("recurring-error");
    expect((screen.getByLabelText("Currency") as HTMLInputElement).value).toBe("EUR");
  });
});

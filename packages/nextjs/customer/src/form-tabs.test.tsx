import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { chooseOption } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { CustomerForm } from "./form";
import { EMPTY_VALUES, type FieldValues } from "./validation";

const initial: FieldValues = { ...EMPTY_VALUES, name: "Acme", defaultCurrency: "EUR" };
const sections = {
  notes: <p>notes body</p>,
  tags: <p>tags body</p>,
  payment: <p>payment body</p>,
  recurring: <p>recurring body</p>,
};
const noop = async () => undefined;
const selected = () => screen.getByRole("tab", { selected: true }).textContent;

describe("CustomerForm tabs", () => {
  it("shows the five tabs in order with Invoice selected first", () => {
    render(<CustomerForm action={noop} initial={initial} submitLabel="Save" sections={sections} />);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Invoice",
      "Recurring Invoice",
      "Notes",
      "Tags",
      "Payment behaviour",
    ]);
    expect(selected()).toBe("Invoice");
    expect(screen.getByRole("tabpanel", { name: "Invoice" })).toBeTruthy();
    expect(screen.queryByRole("tabpanel", { name: "Notes" })).toBeNull();
  });

  it("keeps the identity fields above the tabs and the invoice defaults in the Invoice tab", () => {
    render(<CustomerForm action={noop} initial={initial} submitLabel="Save" sections={sections} />);
    const form = document.querySelector("form") as HTMLFormElement;
    expect(within(form).getByLabelText("Name")).toBeTruthy();
    expect(form.contains(screen.getByRole("tablist"))).toBe(false);
    const invoice = screen.getByRole("tabpanel", { name: "Invoice" });
    expect(within(invoice).getByLabelText("Default currency")).toBeTruthy();
    expect(within(invoice).getByLabelText("Default language")).toBeTruthy();
  });

  it("puts the reminder schedule and payment sections under Payment behaviour", () => {
    render(<CustomerForm action={noop} initial={initial} submitLabel="Save" sections={sections} />);
    fireEvent.click(screen.getByRole("tab", { name: "Payment behaviour" }));
    const panel = screen.getByRole("tabpanel", { name: "Payment behaviour" });
    expect(within(panel).getByLabelText("Default reminder schedule")).toBeTruthy();
    expect(within(panel).getByText("payment body")).toBeTruthy();
  });

  it("shows the recurring, notes and tags sections, and an empty state without recurring content", () => {
    const { unmount } = render(
      <CustomerForm action={noop} initial={initial} submitLabel="Save" sections={sections} />,
    );
    for (const [tab, text] of [["Recurring Invoice", "recurring body"], ["Notes", "notes body"], ["Tags", "tags body"]]) {
      fireEvent.click(screen.getByRole("tab", { name: tab }));
      expect(within(screen.getByRole("tabpanel", { name: tab })).getByText(text)).toBeTruthy();
    }
    unmount();
    render(
      <CustomerForm action={noop} initial={initial} submitLabel="Save" sections={{ ...sections, recurring: undefined, payment: undefined }} />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Recurring Invoice" }));
    expect(screen.getByText("No recurring invoices for this customer yet.")).toBeTruthy();
  });

});

describe("CustomerForm tabs saving", () => {
  it("submits the fields of hidden tabs with the form", async () => {
    const action = vi.fn(async () => undefined);
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" sections={sections} />);
    fireEvent.click(screen.getByRole("tab", { name: "Payment behaviour" }));
    await chooseOption("Default reminder schedule", "On the due date");
    fireEvent.click(screen.getByRole("tab", { name: "Invoice" }));
    fireEvent.change(screen.getByLabelText("Default tax rate (%)"), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(action).toHaveBeenCalled());
    const data = (action.mock.calls[0] as unknown as [unknown, FormData])[1];
    expect(data.get("name")).toBe("Acme");
    expect(data.get("defaultReminderSchedule")).toBe("on-due");
    expect(data.get("defaultTaxRate")).toBe("7");
    expect(data.get("defaultCurrency")).toBe("EUR");
  });

  it.each([
    ["defaultTaxRate", "Invoice"],
    ["defaultReminderSchedule", "Payment behaviour"],
  ] as const)("opens the first tab with an error after a rejected save: %s", async (field, tab) => {
    const action = vi.fn(async () => ({ values: initial, errors: { [field]: "Fix this" } }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" sections={sections} />);
    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Fix this"));
    expect(selected()).toBe(tab);
    expect(screen.getByRole("tabpanel", { name: tab })).toBeTruthy();
  });

  it("reselects the error tab on every rejected save, even when the result repeats", async () => {
    const action = vi.fn(async () => ({ values: initial, errors: { defaultTaxRate: "Fix this" } }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" sections={sections} />);
    for (const round of [1, 2]) {
      fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(action).toHaveBeenCalledTimes(round));
      await waitFor(() => expect(selected()).toBe("Invoice"));
    }
  });

  it("stays on the first tab when only an identity field has an error", async () => {
    const action = vi.fn(async () => ({ values: initial, errors: { billingEmail: "Billing email is required" } }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" sections={sections} />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Billing email is required"));
    expect(selected()).toBe("Invoice");
  });

  it("offers Save anyway beside the save button after a duplicate warning", async () => {
    const action = vi.fn(async () => ({ values: initial, warnings: { name: "Looks like a duplicate" } }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" sections={sections} />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save anyway" })).toBeTruthy());
    expect(screen.getByText("Looks like a duplicate")).toBeTruthy();
  });
});

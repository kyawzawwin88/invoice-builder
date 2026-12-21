import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseOption, optionTexts, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { InvoiceEditor } from "./editor";
import { EMPTY_VALUES, type CustomerOption } from "./validation";

const acme: CustomerOption = {
  id: "c1",
  name: "Acme",
  currency: "EUR",
  paymentTerms: "14",
  billingAddress: "1 Main St\nBerlin",
  taxRate: "8",
  language: "en",
  reminderSchedule: "after-3",
};
const beta: CustomerOption = {
  id: "c2",
  name: "Beta",
  currency: "JPY",
  paymentTerms: "45",
  billingAddress: "2 Side St\nTokyo",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};
const gamma: CustomerOption = {
  id: "c3",
  name: "Gamma",
  currency: "GBP",
  paymentTerms: "7",
  billingAddress: "3 High St\nLondon",
  taxRate: "0",
  language: "en",
  reminderSchedule: "none",
};

function field<T extends HTMLElement>(label: string) {
  return screen.getByLabelText(label) as T;
}

function renderEditor(overrides: Partial<Parameters<typeof InvoiceEditor>[0]> = {}) {
  const added: { current: (customer: CustomerOption) => void } = { current: () => undefined };
  render(
    <InvoiceEditor
      action={async () => undefined}
      initial={EMPTY_VALUES}
      customers={[acme, beta]}
      submitLabel="Save"
      renderAddCustomer={(onAdded) => {
        added.current = onAdded;
        return <p>add-customer-form</p>;
      }}
      {...overrides}
    />,
  );
  return added;
}

describe("InvoiceEditor", () => {
  it("lists the customers in the picker", async () => {
    renderEditor();
    const options = await optionTexts("Customer");
    expect(options).toEqual(["Select a customer", "Acme", "Beta"]);
    expect(selectInput("Customer").value).toBe("");
  });

  it("labels an archived customer that the invoice still points at", async () => {
    renderEditor({ customers: [acme, { ...beta, archived: true }] });
    const options = await optionTexts("Customer");
    expect(options).toEqual(["Select a customer", "Acme", "Beta (archived)"]);
  });

  it("copies currency, payment terms and billing address from the picked customer", async () => {
    renderEditor();
    await chooseOption("Customer", "Acme");
    expect(selectInput("Currency").value).toBe("EUR");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("14");
    expect(field<HTMLTextAreaElement>("Billing address").value).toBe("1 Main St\nBerlin");

    await chooseOption("Customer", "Beta");
    expect(selectInput("Currency").value).toBe("JPY");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("45");
  });

  it("starts the tax rate, language and reminder schedule from the picked customer's defaults", async () => {
    renderEditor();
    await chooseOption("Customer", "Acme");
    expect(field<HTMLInputElement>("Tax rate (%)").value).toBe("8");
    expect(selectInput("Language").value).toBe("en");
    expect(selectInput("Reminder schedule").value).toBe("after-3");

    await chooseOption("Customer", "Beta");
    expect(field<HTMLInputElement>("Tax rate (%)").value).toBe("");
    expect(selectInput("Language").value).toBe("");
    expect(selectInput("Reminder schedule").value).toBe("");
  });

  it("lets each default be overridden on the invoice and keeps it when the pick is cleared", async () => {
    renderEditor();
    await chooseOption("Customer", "Acme");
    fireEvent.change(field("Tax rate (%)"), { target: { value: "20" } });
    await chooseOption("Language", "Not set");
    await chooseOption("Reminder schedule", "14 days after due");
    await chooseOption("Customer", "Select a customer");
    expect(field<HTMLInputElement>("Tax rate (%)").value).toBe("20");
    expect(selectInput("Language").value).toBe("");
    expect(selectInput("Reminder schedule").value).toBe("after-14");
  });
});

describe("InvoiceEditor copied values", () => {
  it("keeps the copied values editable and keeps them when the pick is cleared", async () => {
    renderEditor();
    await chooseOption("Customer", "Acme");
    await chooseOption("Currency", "USD");
    fireEvent.change(field("Payment terms (days net)"), { target: { value: "60" } });
    fireEvent.change(field("Billing address"), { target: { value: "Edited" } });
    await chooseOption("Customer", "Select a customer");
    expect(selectInput("Customer").value).toBe("");
    expect(selectInput("Currency").value).toBe("USD");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("60");
    expect(field<HTMLTextAreaElement>("Billing address").value).toBe("Edited");
  });
});

describe("InvoiceEditor add-customer drawer", () => {
  it("shows the add-customer form in a drawer only on request", () => {
    renderEditor();
    expect(screen.queryByText("add-customer-form")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add new customer" }));
    const dialog = screen.getByRole("dialog", { name: "New customer" });
    expect(dialog.contains(screen.getByText("add-customer-form"))).toBe(true);
    expect(dialog.closest("form")).toBeNull();
    expect(dialog.classList.contains("liqui-glass")).toBe(true);
  });

  it("discards the unsaved customer form on close and returns focus to the trigger", () => {
    renderEditor({ renderAddCustomer: () => <input aria-label="Draft name" /> });
    const trigger = screen.getByRole("button", { name: "Add new customer" });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.change(screen.getByLabelText("Draft name"), { target: { value: "Typed" } });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    expect((screen.getByLabelText("Draft name") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("puts the add-customer control under the customer field as text that does not submit the invoice", () => {
    const action = vi.fn();
    renderEditor({ action });
    const button = screen.getByRole("button", { name: "Add new customer" });
    expect(button.className).toBe("ib-text-button");
    expect(button.parentElement?.contains(field("Customer"))).toBe(true);
    fireEvent.click(button);
    expect(action).not.toHaveBeenCalled();
  });

  it("selects an added customer, applies its defaults and keeps the list in step", async () => {
    const added = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Add new customer" }));
    fireEvent.change(field("Payment terms (days net)"), { target: { value: "99" } });

    act(() => added.current(gamma));
    expect(selectInput("Customer").value).toBe("c3");
    expect(selectInput("Currency").value).toBe("GBP");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("7");
    expect(field<HTMLTextAreaElement>("Billing address").value).toBe("3 High St\nLondon");
        expect(screen.queryByText("add-customer-form")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => added.current(gamma));
    expect((await optionTexts("Customer")).filter((text) => text === "Gamma")).toHaveLength(1);
  });
});

describe("InvoiceEditor submission", () => {
  it("submits the current values and announces a saved draft", async () => {
    const action = vi.fn(async (_state: unknown, data: FormData) => ({
      values: { ...EMPTY_VALUES, customerId: String(data.get("customerId")) },
      saved: true,
    }));
    renderEditor({ action, initial: { ...EMPTY_VALUES, customerId: "c1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("status")).textContent).toBe("Invoice saved");
    expect(action.mock.calls[0]?.[1].get("customerId")).toBe("c1");
  });

  it("shows server errors beside fields and keeps the entered values", async () => {
    const action = vi.fn(async () => ({
      values: EMPTY_VALUES,
      errors: { customerId: "Choose a customer", billingAddress: "Billing address is required" },
    }));
    renderEditor({ action });
    fireEvent.change(field("Payment terms (days net)"), { target: { value: "21" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
    const picker = field("Customer");
    expect(picker.getAttribute("aria-invalid")).toBe("true");
    expect(picker.getAttribute("aria-describedby")).toBe("customerId-error");
    expect(screen.getByText("Choose a customer").id).toBe("customerId-error");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("21");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("renders every control on the default glass and the submit button in the neutral grey", () => {
    renderEditor();
    const controls = [...screen.getAllByRole("textbox"), ...screen.getAllByRole("combobox")];
    expect(controls.length).toBe(10);
    for (const control of controls) {
      expect(control.closest(".liqui-glass")).not.toBeNull();
    }
    expect(screen.getByRole("button", { name: "Save" }).className).toContain("bg-[var(--ib-neutral)]");
  });
});

describe("InvoiceEditor totals", () => {
  const totals = () => screen.getByLabelText("Invoice totals").textContent;

  it("shows zero amounts in the invoice currency without rows", () => {
    renderEditor({ initial: { ...EMPTY_VALUES, currency: "USD" } });
    expect(totals()).toBe("Subtotal$0.00Tax$0.00Total$0.00");
  });

  it("updates live from rows, tax rate and currency", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Add line item" }));
    fireEvent.change(field("Quantity 1"), { target: { value: "2" } });
    fireEvent.change(field("Unit price 1"), { target: { value: "10.05" } });
    fireEvent.change(field("Tax rate (%)"), { target: { value: "10" } });
    expect(totals()).toBe("Subtotal$20.10Tax$2.01Total$22.11");
  });

  it("shows the stored totals until something that affects them changes", () => {
    renderEditor({
      initial: { ...EMPTY_VALUES, taxRate: "10" },
      initialLineItems: [{ description: "A", quantity: "1", unitPrice: "5" }],
      initialTotals: { subtotal: 999, tax: 1, total: 1000 },
    });
    expect(totals()).toBe("Subtotal$9.99Tax$0.01Total$10.00");
    fireEvent.change(field("Quantity 1"), { target: { value: "2" } });
    expect(totals()).toBe("Subtotal$10.00Tax$1.00Total$11.00");
  });
});

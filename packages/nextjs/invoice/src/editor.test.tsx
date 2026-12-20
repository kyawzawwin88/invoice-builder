import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  it("lists the customers in the picker", () => {
    renderEditor();
    const options = [...field<HTMLSelectElement>("Customer").options].map((o) => o.text);
    expect(options).toEqual(["Select a customer", "Acme", "Beta"]);
    expect(field<HTMLSelectElement>("Customer").value).toBe("");
  });

  it("labels an archived customer that the invoice still points at", () => {
    renderEditor({ customers: [acme, { ...beta, archived: true }] });
    const options = [...field<HTMLSelectElement>("Customer").options].map((o) => o.text);
    expect(options).toEqual(["Select a customer", "Acme", "Beta (archived)"]);
  });

  it("copies currency, payment terms and billing address from the picked customer", () => {
    renderEditor();
    fireEvent.change(field("Customer"), { target: { value: "c1" } });
    expect(field<HTMLSelectElement>("Currency").value).toBe("EUR");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("14");
    expect(field<HTMLTextAreaElement>("Billing address").value).toBe("1 Main St\nBerlin");

    fireEvent.change(field("Customer"), { target: { value: "c2" } });
    expect(field<HTMLSelectElement>("Currency").value).toBe("JPY");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("45");
  });

  it("starts the tax rate, language and reminder schedule from the picked customer's defaults", () => {
    renderEditor();
    fireEvent.change(field("Customer"), { target: { value: "c1" } });
    expect(field<HTMLInputElement>("Tax rate (%)").value).toBe("8");
    expect(field<HTMLSelectElement>("Language").value).toBe("en");
    expect(field<HTMLSelectElement>("Reminder schedule").value).toBe("after-3");

    fireEvent.change(field("Customer"), { target: { value: "c2" } });
    expect(field<HTMLInputElement>("Tax rate (%)").value).toBe("");
    expect(field<HTMLSelectElement>("Language").value).toBe("");
    expect(field<HTMLSelectElement>("Reminder schedule").value).toBe("");
  });

  it("lets each default be overridden on the invoice and keeps it when the pick is cleared", () => {
    renderEditor();
    fireEvent.change(field("Customer"), { target: { value: "c1" } });
    fireEvent.change(field("Tax rate (%)"), { target: { value: "20" } });
    fireEvent.change(field("Language"), { target: { value: "" } });
    fireEvent.change(field("Reminder schedule"), { target: { value: "after-14" } });
    fireEvent.change(field("Customer"), { target: { value: "" } });
    expect(field<HTMLInputElement>("Tax rate (%)").value).toBe("20");
    expect(field<HTMLSelectElement>("Language").value).toBe("");
    expect(field<HTMLSelectElement>("Reminder schedule").value).toBe("after-14");
  });

  it("keeps the copied values editable and keeps them when the pick is cleared", () => {
    renderEditor();
    fireEvent.change(field("Customer"), { target: { value: "c1" } });
    fireEvent.change(field("Currency"), { target: { value: "USD" } });
    fireEvent.change(field("Payment terms (days net)"), { target: { value: "60" } });
    fireEvent.change(field("Billing address"), { target: { value: "Edited" } });
    fireEvent.change(field("Customer"), { target: { value: "" } });
    expect(field<HTMLSelectElement>("Customer").value).toBe("");
    expect(field<HTMLSelectElement>("Currency").value).toBe("USD");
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
    expect(dialog.closest(".liqui-glass.ib-drawer__panel")).not.toBeNull();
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

  it("renders the add-customer control as a glass button", () => {
    renderEditor();
    const button = screen.getByRole("button", { name: "Add new customer" });
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.closest(".ib-glass-button")).not.toBeNull();
    expect(button.closest("form")).toBeNull();
  });

  it("selects an added customer, applies its defaults and keeps the list in step", () => {
    const added = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Add new customer" }));
    fireEvent.change(field("Payment terms (days net)"), { target: { value: "99" } });

    act(() => added.current(gamma));
    expect(field<HTMLSelectElement>("Customer").value).toBe("c3");
    expect(field<HTMLSelectElement>("Currency").value).toBe("GBP");
    expect(field<HTMLInputElement>("Payment terms (days net)").value).toBe("7");
    expect(field<HTMLTextAreaElement>("Billing address").value).toBe("3 High St\nLondon");
    expect([...field<HTMLSelectElement>("Customer").options].map((o) => o.text)).toContain("Gamma");
    expect(screen.queryByText("add-customer-form")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => added.current(gamma));
    expect(
      [...field<HTMLSelectElement>("Customer").options].filter((o) => o.text === "Gamma"),
    ).toHaveLength(1);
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

  it("renders every control and the submit button on a liquid glass surface", () => {
    renderEditor();
    const controls = document.querySelectorAll("form input, form select, form textarea");
    expect(controls.length).toBe(7);
    for (const control of controls) {
      expect(control.className).toBe("ib-glass-field__control");
      expect(control.closest(".liqui-glass.ib-glass-field")).not.toBeNull();
    }
    expect(
      screen.getByRole("button", { name: "Save" }).closest(".liqui-glass.ib-glass-button"),
    ).not.toBeNull();
  });
});

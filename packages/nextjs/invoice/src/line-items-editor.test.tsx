import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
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

function field<T extends HTMLElement>(label: string) {
  return screen.getByLabelText(label) as T;
}

function renderEditor(overrides: Partial<Parameters<typeof InvoiceEditor>[0]> = {}) {
  render(
    <InvoiceEditor
      action={async () => undefined}
      initial={EMPTY_VALUES}
      customers={[acme]}
      submitLabel="Save"
      renderAddCustomer={() => <p>add-customer-form</p>}
      {...overrides}
    />,
  );
}

describe("InvoiceEditor line items", () => {
  it("starts with one blank row that cannot be removed", () => {
    renderEditor();
    const table = within(screen.getByRole("region", { name: "Line items" })).getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "Description",
      "Qty",
      "Unit price",
      "Amount",
      "Remove",
    ]);
    expect(field<HTMLInputElement>("Description 1").value).toBe("");
    expect(screen.queryByRole("button", { name: "Remove line item 1" })).toBeNull();
  });

  it("shows each row's amount and the currency before its price", () => {
    renderEditor({
      initial: { ...EMPTY_VALUES, currency: "EUR" },
      initialLineItems: [{ description: "A", quantity: "3", unitPrice: "9.50" }],
    });
    const row = field("Unit price 1").closest("tr");
    expect(row?.textContent).toBe("€€28.50");
  });

  it("submits the rows in one hidden field", () => {
    renderEditor({ initialLineItems: [{ description: "A", quantity: "1", unitPrice: "2" }] });
    const hidden = document.querySelector<HTMLInputElement>('input[name="lineItems"]');
    expect(JSON.parse(hidden?.value ?? "")).toEqual([{ description: "A", quantity: "1", unitPrice: "2" }]);
  });
});

describe("InvoiceEditor adding rows and moving between them", () => {
  it("adds a row and puts the cursor in it, from the button or with Enter on the last row", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Add line item" }));
    expect(document.activeElement).toBe(field("Description 2"));
    fireEvent.keyDown(field("Unit price 2"), { key: "Enter" });
    expect(document.activeElement).toBe(field("Description 3"));
  });

  it("moves down a column with Enter and never submits the invoice", () => {
    const action = vi.fn();
    renderEditor({ action });
    fireEvent.click(screen.getByRole("button", { name: "Add line item" }));
    expect(fireEvent.keyDown(field("Quantity 1"), { key: "Enter" })).toBe(false);
    expect(document.activeElement).toBe(field("Quantity 2"));
    expect(screen.queryByLabelText("Description 3")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it("leaves other keys, and Enter that ends text composition, to the browser", () => {
    renderEditor();
    expect(fireEvent.keyDown(field("Description 1"), { key: "a" })).toBe(true);
    expect(fireEvent.keyDown(field("Description 1"), { key: "Enter", isComposing: true })).toBe(true);
    expect(screen.queryByLabelText("Description 2")).toBeNull();
  });

  it("adds a row and edits only that row", () => {
    renderEditor();
    const add = screen.getByRole("button", { name: "Add line item" });
    fireEvent.click(add);
    fireEvent.change(field("Description 2"), { target: { value: "Design" } });
    fireEvent.change(field("Quantity 2"), { target: { value: "3" } });
    fireEvent.change(field("Unit price 2"), { target: { value: "9.5" } });
    expect(field<HTMLInputElement>("Description 1").value).toBe("");
    expect(field<HTMLInputElement>("Description 2").value).toBe("Design");
    expect(field<HTMLInputElement>("Quantity 2").value).toBe("3");
    expect(field<HTMLInputElement>("Unit price 2").value).toBe("9.5");
  });
});

describe("InvoiceEditor removing rows", () => {
  it("goes back to one blank row when the last one is removed", async () => {
    renderEditor({ initialLineItems: [{ description: "A", quantity: "1", unitPrice: "1" }] });
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 1" }));
    await findConfirmDialog();
    await pressInDialog("Remove");
    expect(field<HTMLInputElement>("Description 1").value).toBe("");
  });

  it("removes only the chosen row, after the user confirms", async () => {
    renderEditor({ initialLineItems: [
      { description: "A", quantity: "1", unitPrice: "1" },
      { description: "B", quantity: "2", unitPrice: "2" },
    ] });
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 1" }));
    expect((await findConfirmDialog()).textContent).toContain("Remove line item 1?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(field<HTMLInputElement>("Description 2").value).toBe("B");
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 1" }));
    await escapeDialog();
    expect(field<HTMLInputElement>("Description 2").value).toBe("B");
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 1" }));
    await pressInDialog("Remove");
    expect(screen.queryByLabelText("Description 2")).toBeNull();
    expect(field<HTMLInputElement>("Description 1").value).toBe("B");
  });

  it("names the row in the question, also when it has no description yet", async () => {
    renderEditor({ initialLineItems: [{ description: "  ", quantity: "1", unitPrice: "1" }] });
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 1" }));
    expect((await findConfirmDialog()).textContent).toContain("This row is removed from the invoice.");
    await escapeDialog();
  });
});

describe("InvoiceEditor line item errors", () => {
  it("shows each row's errors beside the failing input and leaves the other inputs clean", async () => {
    const action = vi.fn(async () => ({
      values: EMPTY_VALUES,
      lineItemErrors: { 1: { quantity: "Enter a quantity greater than 0 with at most 2 decimals" } },
    }));
    renderEditor({
      action,
      initialLineItems: [
        { description: "A", quantity: "1", unitPrice: "1" },
        { description: "B", quantity: "0", unitPrice: "1" },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(1));
    const quantity = field("Quantity 2");
    expect(quantity.getAttribute("aria-invalid")).toBe("true");
    expect(quantity.getAttribute("aria-describedby")).toBe("line-item-2-quantity-error");
    expect(screen.getByRole("alert").id).toBe("line-item-2-quantity-error");
    expect(field("Quantity 1").getAttribute("aria-invalid")).toBeNull();
    expect(field("Description 2").getAttribute("aria-invalid")).toBeNull();
    expect(field<HTMLInputElement>("Quantity 2").value).toBe("0");
  });
});

describe("InvoiceEditor converted line that was cleared", () => {
  it("treats a cleared converted row as blank", () => {
    renderEditor({ initialLineItems: [{ description: "", quantity: "", unitPrice: "", sourceId: "r1" }] });
    expect(screen.queryByRole("button", { name: "Remove line item 1" })).toBeNull();
  });
});

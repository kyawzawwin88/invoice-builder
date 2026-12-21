import { fireEvent, render, screen } from "@testing-library/react";
import { InvoiceEditor } from "./editor";
import { EMPTY_VALUES } from "./validation";

function renderEditor(overrides: Partial<Parameters<typeof InvoiceEditor>[0]> = {}) {
  render(
    <InvoiceEditor
      action={async () => undefined}
      initial={EMPTY_VALUES}
      customers={[]}
      submitLabel="Save"
      renderAddCustomer={() => <p>add-customer-form</p>}
      {...overrides}
    />,
  );
}

const field = (label: string) => screen.getByLabelText(label);
const totals = () => screen.getByLabelText("Invoice totals").textContent;

describe("InvoiceEditor totals", () => {
  it("shows zero amounts in the invoice currency without rows", () => {
    renderEditor();
    expect(totals()).toBe("Subtotal$0.00Tax$0.00Total$0.00");
  });

  it("updates live from rows and tax rate", () => {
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

import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

vi.mock("@invoice-builder/nextjs-customer/views", () => ({
  EMPTY_VALUES: { name: "" },
  CustomerForm: ({
    action,
    submitLabel,
    onCreated,
  }: {
    action: unknown;
    submitLabel: string;
    onCreated: (customer: unknown) => void;
  }) => (
    <button type="button" onClick={() => onCreated({ id: "new" })}>
      {String(action)} {submitLabel}
    </button>
  ),
}));
vi.mock("@invoice-builder/nextjs-invoice/views", () => ({
  InvoiceEditor: ({
    renderAddCustomer,
  }: {
    renderAddCustomer: (onAdded: (customer: unknown) => void) => ReactNode;
  }) => <div>{renderAddCustomer((customer) => document.body.setAttribute("data-added", JSON.stringify(customer)))}</div>,
}));

import { InvoiceEditorWithCustomers } from "./invoice-editor";

describe("InvoiceEditorWithCustomers", () => {
  it("plugs the inline customer form into the editor", () => {
    render(
      <InvoiceEditorWithCustomers
        action={async () => undefined}
        addCustomerAction={"add-action" as never}
        initial={{ sellerName: "", sellerBillingAddress: "", customerId: "", currency: "USD", paymentTerms: "30", taxRate: "", language: "", reminderSchedule: "", billingAddress: "" }}
        customers={[]}
        submitLabel="Go"
      />,
    );
    const button = screen.getByRole("button", { name: "add-action Add customer" });
    fireEvent.click(button);
    expect(document.body.getAttribute("data-added")).toBe('{"id":"new"}');
  });
});

"use client";

import { CustomerForm, EMPTY_VALUES } from "@invoice-builder/nextjs-customer/views";
import { InvoiceEditor } from "@invoice-builder/nextjs-invoice/views";
import type { ComponentProps } from "react";

type EditorProps = ComponentProps<typeof InvoiceEditor>;
type AddCustomerAction = ComponentProps<typeof CustomerForm>["action"];

/**
 * Composes the invoice and customer domains, which may not import each other: the editor
 * receives the customer form as a render prop and hears about each customer it creates.
 */
export function InvoiceEditorWithCustomers({
  addCustomerAction,
  ...props
}: Readonly<Omit<EditorProps, "renderAddCustomer"> & { addCustomerAction: AddCustomerAction }>) {
  return (
    <InvoiceEditor
      {...props}
      renderAddCustomer={(onAdded) => (
        <CustomerForm
          action={addCustomerAction}
          initial={EMPTY_VALUES}
          submitLabel="Add customer"
          onCreated={onAdded}
        />
      )}
    />
  );
}

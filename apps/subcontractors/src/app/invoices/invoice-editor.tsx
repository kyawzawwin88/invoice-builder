"use client";

import { addCustomerInline } from "../../domains/customer/actions";
import { CustomerForm } from "../../domains/customer/form";
import { EMPTY_VALUES } from "../../domains/customer/validation";
import { InvoiceEditor } from "../../domains/invoice/editor";

type EditorProps = Parameters<typeof InvoiceEditor>[0];

/**
 * Composes the invoice and customer domains, which may not import each other: the editor
 * receives the customer form as a render prop and hears about each customer it creates.
 */
export function InvoiceEditorWithCustomers(props: Readonly<Omit<EditorProps, "renderAddCustomer">>) {
  return (
    <InvoiceEditor
      {...props}
      renderAddCustomer={(onAdded) => (
        <CustomerForm
          action={addCustomerInline}
          initial={EMPTY_VALUES}
          submitLabel="Add customer"
          onCreated={onAdded}
        />
      )}
    />
  );
}

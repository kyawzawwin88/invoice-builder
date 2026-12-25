"use client";

import { CustomerForm, EMPTY_VALUES } from "@invoice-builder/nextjs-customer/views";
import { InvoiceEditor } from "@invoice-builder/nextjs-invoice/views";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { ComponentProps } from "react";
import { EDITOR_MESSAGES } from "./messages/editor";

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
  const t = useMessages(EDITOR_MESSAGES);
  return (
    <InvoiceEditor
      {...props}
      renderAddCustomer={(onAdded) => (
        <CustomerForm
          action={addCustomerAction}
          initial={EMPTY_VALUES}
          submitLabel={t("addCustomer")}
          onCreated={onAdded}
        />
      )}
    />
  );
}
